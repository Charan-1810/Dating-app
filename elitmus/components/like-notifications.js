"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { describeTarget } from "@/lib/prompts";
import { HeartIcon, MessageIcon, SparklesIcon, XIcon } from "./icons";

// A custom hook: all the live-notification logic in one reusable function.
// The nav bar calls it and gets back { userId, unseen, toast, dismissToast }.
export function useLiveNotifications(pathname) {
  const [supabase] = useState(() => createClient());
  const [userId, setUserId] = useState(null);
  const [unseen, setUnseen] = useState(0);
  const [toast, setToast] = useState(null);

  // Always holds the CURRENT page, so the live listener (created once) can read it
  const pathnameRef = useRef(pathname);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  // 1. Who's logged in? Read from the session cookie: a local read, no network call.
  //    Re-read on every page change, because login and logout happen in server
  //    actions, which the browser client isn't told about.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null));
  }, [supabase, pathname]);

  // Record activity for auto-pause, at most once every 5 minutes from this tab
  // (the database also ignores calls within 5 minutes).
  const lastTouchRef = useRef(0);
  useEffect(() => {
    if (!userId || Date.now() - lastTouchRef.current < 5 * 60 * 1000) return;
    lastTouchRef.current = Date.now();
    // .then() is needed: Supabase queries don't run until you await or .then() them.
    supabase.rpc("touch_last_active").then(() => {});
  }, [supabase, userId, pathname]);

  // 2. Count likes received since I last opened /likes.
  //    Only re-counted on login and when entering/leaving /likes (where the badge resets);
  //    new likes in between arrive through the live listener below.
  const onLikes = pathname === "/likes";
  useEffect(() => {
    if (!userId) return;
    async function loadCount() {
      const { data: me } = await supabase
        .from("profiles")
        .select("likes_seen_at")
        .eq("id", userId)
        .maybeSingle();
      if (!me) return;
      const { count } = await supabase
        .from("likes")
        .select("id", { count: "exact", head: true })
        .eq("to_user", userId)
        .gt("created_at", me.likes_seen_at);
      setUnseen(count ?? 0);
    }
    loadCount();
  }, [supabase, userId, onLikes]);

  // 3. Live: listen for new likes sent to me, and new messages in my chats
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`notify:${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "likes", filter: `to_user=eq.${userId}` },
        async (payload) => {
          const fromId = payload.new.from_user;
          const [{ data: sender }, { data: myLike }] = await Promise.all([
            supabase.from("profiles").select("name").eq("id", fromId).single(),
            supabase.from("likes").select("id").eq("from_user", userId).eq("to_user", fromId).maybeSingle(),
          ]);
          setToast(
            myLike
              ? { kind: "match", title: `It's a match with ${sender?.name}!`, text: "Say hello while it's fresh.", href: `/profile/${fromId}` }
              : { kind: "like", title: `${sender?.name} liked ${describeTarget(payload.new.target)}`, text: payload.new.comment, href: `/profile/${fromId}` }
          );
          if (!myLike) setUnseen((n) => n + 1);
        }
      )
      .on(
        "postgres_changes",
        // No filter needed: RLS only delivers messages from chats I'm part of
        { event: "INSERT", schema: "public", table: "messages" },
        async (payload) => {
          const msg = payload.new;
          if (msg.sender_id === userId) return; // my own message
          if (pathnameRef.current === `/chat/${msg.match_id}`) return; // already looking at this chat

          const { data: sender } = await supabase
            .from("profiles")
            .select("name")
            .eq("id", msg.sender_id)
            .single();

          setToast({ kind: "message", title: sender?.name, text: msg.body, href: `/chat/${msg.match_id}` });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, userId]);

  // 4. Hide the toast after 6 seconds
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  return { userId, unseen, toast, dismissToast: () => setToast(null) };
}

const TOAST_ICONS = { like: HeartIcon, match: SparklesIcon, message: MessageIcon };

export function NotificationToast({ toast, onDismiss }) {
  const Icon = TOAST_ICONS[toast.kind];
  const drag = useRef(null); // { startX, dx } while a finger/mouse is dragging the toast
  const swiped = useRef(false); // a real drag happened: don't treat it as a tap

  // Swipe sideways to dismiss: the toast follows your finger, then flies off if you
  // dragged far enough, or springs back if not. Styles are set directly: no re-renders.
  function onPointerDown(e) {
    drag.current = { startX: e.clientX, dx: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.style.transition = "none";
  }
  function onPointerMove(e) {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.startX;
    drag.current.dx = dx;
    e.currentTarget.style.transform = `translateX(${dx}px) rotate(${dx / 25}deg)`;
    e.currentTarget.style.opacity = String(1 - Math.min(Math.abs(dx) / 220, 0.8));
  }
  function onPointerUp(e) {
    if (!drag.current) return;
    const { dx } = drag.current;
    drag.current = null;
    swiped.current = Math.abs(dx) > 8;
    const el = e.currentTarget;
    el.style.transition = "transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.35s";
    if (Math.abs(dx) > 90) {
      el.style.transform = `translateX(${Math.sign(dx) * 480}px) rotate(${Math.sign(dx) * 12}deg)`;
      el.style.opacity = "0";
      setTimeout(onDismiss, 250);
    } else {
      el.style.transform = "";
      el.style.opacity = "";
    }
  }

  return (
    <div className="fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 md:bottom-6">
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={(e) => {
          if (swiped.current) {
            e.preventDefault();
            e.stopPropagation();
            swiped.current = false;
          }
        }}
        className="card flex w-full max-w-sm animate-toast touch-pan-y items-center gap-3 p-3 pr-2 shadow-lift select-none"
      >
        <span
          className={`grid size-10 shrink-0 place-items-center rounded-full ${
            toast.kind === "match" ? "bg-accent text-white" : "bg-accent-soft text-accent"
          }`}
        >
          <Icon className="size-5 animate-heartbeat [animation-iteration-count:2]" />
        </span>
        <Link href={toast.href} onClick={onDismiss} draggable={false} className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{toast.title}</p>
          {toast.text && <p className="truncate text-sm text-ink-soft">{toast.text}</p>}
        </Link>
        <button onClick={onDismiss} aria-label="Dismiss" className="btn btn-ghost size-9 p-0">
          <XIcon className="size-4" />
        </button>
      </div>
    </div>
  );
}
