// "Like sent" animation: a burst of small hearts where you liked, then one heart arcs
// up to the Likes tab, which pulses when it lands.
//
// It draws on <body> with the Web Animations API instead of React state, because the
// like button unmounts right after a like (the page refreshes), and this has to outlive it.
// Only transform and opacity are animated, so it stays smooth on phones.

const HEART_PATH =
  "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z";

function heartEl(size, color) {
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  el.style.cssText = `position:fixed;left:0;top:0;width:${size}px;height:${size}px;pointer-events:none;z-index:100;will-change:transform,opacity;`;
  el.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="${color}"><path d="${HEART_PATH}"/></svg>`;
  document.body.appendChild(el);
  return el;
}

// The Likes tab that's actually on screen (top bar on desktop, bottom bar on phones)
function likesTab() {
  return [...document.querySelectorAll('a[href="/likes"]')].find((a) => {
    const r = a.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
}

export function flyHeart(fromRect) {
  if (typeof window === "undefined" || !fromRect) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const RED = "#e03b2f";
  const x0 = fromRect.left + fromRect.width / 2;
  const y0 = fromRect.top + fromRect.height / 2;

  // 1. Burst: 9 small hearts spray outwards and fade
  for (let i = 0; i < 9; i++) {
    const size = 10 + Math.random() * 8;
    const el = heartEl(size, i % 3 === 0 ? "#f08a5d" : RED);
    const angle = (i / 9) * Math.PI * 2 + Math.random() * 0.5;
    const dist = 40 + Math.random() * 45;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - 20; // drift a little upwards
    const start = `translate(${x0 - size / 2}px, ${y0 - size / 2}px)`;
    el.animate(
      [
        { transform: `${start} scale(0.3)`, opacity: 1 },
        { transform: `${start} translate(${dx}px, ${dy}px) scale(1) rotate(${dx / 3}deg)`, opacity: 0 },
      ],
      { duration: 650 + Math.random() * 250, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
    ).onfinish = () => el.remove();
  }

  // 2. Fly: one big heart arcs to the Likes tab (or just floats up if the tab isn't visible)
  const tab = likesTab();
  const to = tab?.getBoundingClientRect();
  const x1 = to ? to.left + to.width / 2 : x0;
  const y1 = to ? to.top + to.height / 2 : y0 - 160;
  const SIZE = 34;
  const at = (x, y, s, r = 0) => `translate(${x - SIZE / 2}px, ${y - SIZE / 2}px) scale(${s}) rotate(${r}deg)`;
  // The arc's peak: above both points, so it reads as "thrown" rather than slid
  const peakX = (x0 + x1) / 2;
  const peakY = Math.min(y0, y1) - 90;

  const heart = heartEl(SIZE, RED);
  heart.style.filter = "drop-shadow(0 6px 12px rgb(224 59 47 / 0.45))";
  const flight = heart.animate(
    [
      { transform: at(x0, y0, 0.4), opacity: 0, offset: 0 },
      { transform: at(x0, y0 - 10, 1.35, -8), opacity: 1, offset: 0.18 },
      { transform: at(peakX, peakY, 1.1, 10), opacity: 1, offset: 0.55 },
      { transform: at(x1, y1, 0.45, 0), opacity: 0.9, offset: 1 },
    ],
    { duration: 950, easing: "cubic-bezier(0.45, 0, 0.25, 1)" }
  );
  flight.onfinish = () => {
    heart.remove();
    // 3. Land: the Likes tab does a quick heartbeat
    tab?.animate(
      [{ transform: "scale(1)" }, { transform: "scale(1.22)" }, { transform: "scale(0.94)" }, { transform: "scale(1)" }],
      { duration: 450, easing: "ease-out" }
    );
  };
}
