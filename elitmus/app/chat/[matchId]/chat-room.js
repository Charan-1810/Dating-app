"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { SendIcon } from "@/components/icons";
import { useChatTheme } from "@/components/chat-theme";

// Add a message unless it's already in the list (it can arrive twice: from our insert AND from Realtime)
function appendUnique(list, msg) {
  return list.some((m) => m.id === msg.id) ? list : [...list, msg];
}

// Format as India time, e.g. "2:01 PM". Done by hand (not toLocaleTimeString)
// so the server and the browser always produce exactly the same text.
function formatTime(iso) {
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000; // India is UTC + 5:30
  const ist = new Date(new Date(iso).getTime() + IST_OFFSET_MS);

  const hours24 = ist.getUTCHours();
  const minutes = String(ist.getUTCMinutes()).padStart(2, "0");
  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;

  return `${hours12}:${minutes} ${period}`;
}

export default function ChatRoom({ matchId, userId, initialMessages, otherName, children }) {
  const [supabase] = useState(() => createClient());
  const [messages, setMessages] = useState(initialMessages);
  const [text, setText] = useState("");
  const [error, setError] = useState(null);
  const bottomRef = useRef(null);
  const { theme } = useChatTheme();
  const channelRef = useRef(null);
  const [otherTyping, setOtherTyping] = useState(false);
  const [seenAt, setSeenAt] = useState(null); // they've seen my messages up to this time

  // Tell the other person "I've seen everything up to the newest message I have".
  // Broadcast only: live between the two open chats, nothing stored in the database.
  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  function sendSeen() {
    const latest = messagesRef.current.at(-1)?.created_at;
    if (latest && document.visibilityState === "visible") {
      channelRef.current?.send({ type: "broadcast", event: "seen", payload: { at: latest } });
    }
  }

  // Live: new messages (database), plus typing / seen (broadcast) and who's here (presence)
  useEffect(() => {
    let typingTimer;
    const channel = supabase
      .channel(`chat:${matchId}`, { config: { presence: { key: userId } } })
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `match_id=eq.${matchId}` },
        (payload) => {
          setMessages((prev) => appendUnique(prev, payload.new));
          if (payload.new.sender_id !== userId) {
            setOtherTyping(false);
            // I'm looking at the chat, so their new message is seen right away
            setTimeout(sendSeen, 50);
          }
        }
      )
      .on("broadcast", { event: "typing" }, () => {
        setOtherTyping(true);
        clearTimeout(typingTimer);
        typingTimer = setTimeout(() => setOtherTyping(false), 3500);
      })
      .on("broadcast", { event: "seen" }, ({ payload }) => {
        setSeenAt((prev) => (!prev || payload.at > prev ? payload.at : prev));
      })
      // When the other person opens the chat, tell them what I've seen (and vice versa)
      .on("presence", { event: "join" }, ({ key }) => {
        if (key !== userId) sendSeen();
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ online_at: new Date().toISOString() });
          sendSeen();
        }
      });
    channelRef.current = channel;

    return () => {
      clearTimeout(typingTimer);
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [supabase, matchId, userId]);

  // "typing…" goes out at most every 1.5 s while you type
  const lastTypingRef = useRef(0);
  function onType(value) {
    setText(value);
    if (value.trim() && Date.now() - lastTypingRef.current > 1500) {
      lastTypingRef.current = Date.now();
      channelRef.current?.send({ type: "broadcast", event: "typing", payload: {} });
    }
  }

  // Scroll to the newest message whenever the list (or the typing bubble) changes
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, otherTyping]);

  // My newest message, for the "Seen" tick
  const lastMine = messages.findLast((m) => m.sender_id === userId);
  const lastMineSeen = lastMine && seenAt && lastMine.created_at <= seenAt;

  async function send(e) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;

    setText("");
    setError(null);

    const { data, error } = await supabase
      .from("messages")
      .insert({ match_id: matchId, body })
      .select("id, sender_id, body, created_at")
      .single();

    if (error) {
      setError("Couldn't send. Try again.");
      setText(body); // give the text back so nothing is lost
      return;
    }
    setMessages((prev) => appendUnique(prev, data));
  }

  return (
    // The theme colours go in as CSS variables / inline styles, so switching is instant
    <div
      className="flex min-h-0 flex-1 flex-col transition-[background] duration-300"
      style={{ background: theme.bg, "--chat-muted": theme.muted }}
    >
      <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto px-4 py-6">
        <div className="mb-6 flex flex-col gap-3">{children}</div>

        {messages.length === 0 && (
          <p className="py-4 text-center text-sm" style={{ color: theme.muted }}>
            Say hello to {otherName}. Pick up from what they liked, it&apos;s the easiest opener there is.
          </p>
        )}

        {messages.map((m, i) => {
          const mine = m.sender_id === userId;
          // Group consecutive messages from the same person: less spacing, one time stamp style
          const firstOfGroup = messages[i - 1]?.sender_id !== m.sender_id;
          return (
            <div
              key={m.id}
              className={`max-w-[78%] rounded-3xl px-4 py-2.5 text-[15px] leading-relaxed shadow-sm ${firstOfGroup ? "mt-2" : ""} ${
                mine ? "animate-bubble-mine self-end rounded-br-lg" : "animate-bubble-theirs self-start rounded-bl-lg border"
              }`}
              style={
                mine
                  ? { background: theme.mine, color: theme.mineText }
                  : { background: theme.theirs, color: theme.theirsText, borderColor: theme.theirsBorder }
              }
            >
              <p className="whitespace-pre-line">{m.body}</p>
              <p className="mt-0.5 text-right text-[10px] opacity-60">
                {formatTime(m.created_at)}
              </p>
            </div>
          );
        })}

        {lastMineSeen && (
          <p className="-mt-0.5 animate-pop self-end pr-1 text-[11px] font-medium" style={{ color: theme.muted }}>
            ✓✓ Seen
          </p>
        )}

        {/* The other person is typing: three bouncing dots in one of their bubbles */}
        {otherTyping && (
          <div
            aria-label={`${otherName} is typing`}
            className="mt-2 flex animate-bubble-theirs gap-1 self-start rounded-3xl rounded-bl-lg border px-4 py-3.5"
            style={{ background: theme.theirs, borderColor: theme.theirsBorder }}
          >
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="size-2 animate-typing rounded-full"
                style={{ background: theme.muted, animationDelay: `${i * 0.15}s` }}
              />
            ))}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {error && <p className="px-4 pb-2 text-sm text-red-500">{error}</p>}

      <form
        onSubmit={send}
        className="flex items-center gap-2 border-t border-black/5 px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:px-4"
        style={{ background: theme.bar }}
      >
        <input
          value={text}
          onChange={(e) => onType(e.target.value)}
          placeholder={`Message ${otherName}…`}
          maxLength={2000}
          className="field rounded-full py-3"
        />
        <button
          aria-label="Send"
          disabled={!text.trim()}
          className="grid size-12 shrink-0 place-items-center rounded-full text-white transition hover:brightness-95 active:scale-95 disabled:opacity-40"
          style={{ background: theme.mine }}
        >
          <SendIcon className="size-5" />
        </button>
      </form>
    </div>
  );
}
