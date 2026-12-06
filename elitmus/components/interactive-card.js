"use client";

import Link from "next/link";

// Wraps a Browse card with two effects:
//  • Tilt + glare (mouse only): the card leans toward the pointer and a soft light
//    follows it. Done by writing CSS variables straight to the element: no React
//    re-renders on every mouse move.
//  • Photo opens into the profile: on click, a copy of the photo grows from the card
//    toward where the profile's photo will be, then fades as the profile appears.
//    It runs alongside navigation, so it never delays the page.
export default function InteractiveCard({ href, index = 0, className = "", children }) {
  function onPointerMove(e) {
    if (e.pointerType !== "mouse") return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width; // 0 → 1 across the card
    const py = (e.clientY - r.top) / r.height;
    el.style.setProperty("--rx", `${(0.5 - py) * 9}deg`);
    el.style.setProperty("--ry", `${(px - 0.5) * 11}deg`);
    el.style.setProperty("--gx", `${px * 100}%`);
    el.style.setProperty("--gy", `${py * 100}%`);
    el.dataset.tilting = "";
  }

  function onPointerLeave(e) {
    const el = e.currentTarget;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    delete el.dataset.tilting;
  }

  function onClick(e) {
    // Let new-tab / modified clicks behave normally
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const img = e.currentTarget.querySelector("img");
    if (img) expandPhoto(img);
  }

  return (
    // The outer div does the entrance animation; the link inside does the tilt.
    // (Both use `transform`, so they can't share one element.)
    <div className="animate-rise" style={{ "--i": index }}>
      <Link
        href={href}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        onClick={onClick}
        className={`tilt-card ${className}`}
      >
        {children}
      </Link>
    </div>
  );
}

function expandPhoto(img) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const from = img.getBoundingClientRect();

  // Where the first photo sits on a profile page: a centred column (max-w-lg, px-6)
  const width = Math.min(window.innerWidth - 32, 464);
  const to = { left: (window.innerWidth - width) / 2, top: 150, width, height: width * 1.25 };

  const ghost = document.createElement("div");
  ghost.setAttribute("aria-hidden", "true");
  ghost.style.cssText = `position:fixed;left:0;top:0;width:${from.width}px;height:${from.height}px;z-index:80;pointer-events:none;border-radius:24px;background:url("${img.currentSrc || img.src}") center/cover;box-shadow:0 30px 60px -20px rgb(0 0 0 / .45);transform-origin:0 0;will-change:transform,opacity;`;
  document.body.appendChild(ghost);

  const sx = to.width / from.width;
  const sy = to.height / from.height;
  ghost.animate(
    [
      { transform: `translate(${from.left}px, ${from.top}px) scale(1, 1)`, opacity: 1 },
      { transform: `translate(${to.left}px, ${to.top}px) scale(${sx}, ${sy})`, opacity: 1, offset: 0.65 },
      { transform: `translate(${to.left}px, ${to.top}px) scale(${sx}, ${sy})`, opacity: 0 },
    ],
    { duration: 700, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
  ).onfinish = () => ghost.remove();
}
