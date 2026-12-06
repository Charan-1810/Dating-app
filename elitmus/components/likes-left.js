"use client";

import { useState } from "react";
import { HeartIcon } from "./icons";

// "●●●○○ 3 left today": makes the daily limit feel deliberate, not punishing.
// When the count drops (you just sent a like), the heart you used drains away.
// It stays mounted through the page refresh after a like, so it can compare
// the new count with the one it showed before.
export default function LikesLeft({ left }) {
  // React's "adjust state when a prop changes" pattern: no effect, no flicker
  const [prevLeft, setPrevLeft] = useState(left);
  const [drained, setDrained] = useState(-1); // index of the heart just used
  if (left !== prevLeft) {
    setPrevLeft(left);
    setDrained(left < prevLeft ? left : -1);
  }

  return (
    <div className="flex items-center gap-3 rounded-2xl bg-sand/70 px-4 py-3 text-sm text-ink-soft">
      <span className="flex gap-1">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="relative size-4">
            {/* Empty outline underneath; the filled heart sits on top while it's still available */}
            <HeartIcon className="absolute inset-0 size-4 text-line" strokeWidth={2} />
            {(i < left || i === drained) && (
              <HeartIcon
                style={{ "--i": i }}
                className={`absolute inset-0 size-4 fill-accent text-accent ${i === drained ? "animate-drain" : "animate-pop"}`}
                strokeWidth={2}
              />
            )}
          </span>
        ))}
      </span>
      {left > 0 ? (
        <span>
          <span className="font-medium text-ink">{left} left today.</span> Tap a heart on what you like and say why.
        </span>
      ) : (
        <span>You&apos;ve used all 5 likes today. Come back tomorrow.</span>
      )}
    </div>
  );
}
