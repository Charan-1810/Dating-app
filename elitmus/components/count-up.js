"use client";

import { useEffect, useRef, useState } from "react";

// A number that counts to its new value (e.g. "8 people" → "3 people" after filtering).
// requestAnimationFrame updates only this one <span>, about 30 times, then stops.
export default function CountUp({ value, duration = 600 }) {
  const [shown, setShown] = useState(value);
  const fromRef = useRef(0); // first appearance counts up from 0

  useEffect(() => {
    const from = fromRef.current;
    fromRef.current = value;
    if (from === value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      requestAnimationFrame(() => setShown(value));
      return;
    }
    const start = performance.now();
    let frame;
    const tick = (now) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3); // ease-out
      setShown(Math.round(from + (value - from) * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);

  return <span className="tabular-nums">{shown}</span>;
}
