"use client";

import { useActionState, useRef, useState } from "react";
import { sendLike } from "@/app/likes/actions";
import { flyHeart } from "@/lib/fly-heart";
import { celebrateMatch } from "@/lib/celebrate";
import { HeartIcon, SendIcon } from "./icons";

// Wraps the server action: remember where the like came from, send it, and only once
// the server says OK, launch the flying heart. (The animation draws on <body>, so it
// keeps going even though this button disappears when the page refreshes.)
function useLikeAction(elementRef, onSuccess) {
  return useActionState(async (prev, formData) => {
    const from = elementRef.current?.getBoundingClientRect();
    const result = await sendLike(prev, formData);
    if (result?.ok) {
      flyHeart(from);
      onSuccess?.();
    }
    return result;
  }, null);
}

export default function LikeButton({ toUserId, target }) {
  const [open, setOpen] = useState(false);
  const formRef = useRef(null);
  const [state, formAction, pending] = useLikeAction(formRef);

  // Closed: a round heart floating in the corner of the block above it
  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        aria-label={`Like: ${target}`}
        className="group absolute right-4 bottom-4 grid size-12 place-items-center rounded-full bg-surface text-accent shadow-lift ring-1 ring-line transition hover:scale-110 hover:bg-accent hover:text-white active:scale-95"
      >
        <HeartIcon className="size-5 group-hover:animate-heartbeat" strokeWidth={2.2} />
      </button>
    );
  }

  // Open: a note is required. That's the whole point of the 5-likes rule.
  return (
    <form ref={formRef} action={formAction} className="card flex animate-pop flex-col gap-3 border-accent/30 p-4">
      <input type="hidden" name="to_user" value={toUserId} />
      <input type="hidden" name="target" value={target} />
      <p className="flex items-center gap-2 text-sm font-medium">
        <HeartIcon className="size-4 text-accent" strokeWidth={2.2} />
        <span className="truncate">Liking: {target}</span>
      </p>
      <textarea
        name="comment"
        required
        maxLength={500}
        rows={3}
        autoFocus
        placeholder="Say why. A specific note gets a reply far more often than “hey”."
        className="field resize-none"
      />
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost">
          Cancel
        </button>
        <button disabled={pending} className="btn btn-accent">
          <SendIcon className="size-4" />
          {pending ? "Sending…" : "Send like"}
        </button>
      </div>
    </form>
  );
}

export function LikeBackButton({ toUserId }) {
  const formRef = useRef(null);
  // Liking back makes a match: flag it so the profile page plays the big match moment
  const [state, formAction, pending] = useLikeAction(formRef, () => {
    celebrateMatch(toUserId);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) navigator.vibrate?.([30, 60, 90]);
  });

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="to_user" value={toUserId} />
      <button disabled={pending} className="btn btn-accent w-full py-3">
        <HeartIcon className="size-4" strokeWidth={2.2} />
        {pending ? "Matching…" : "Like back & match"}
      </button>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
    </form>
  );
}
