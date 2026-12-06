"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/app/login/actions";
import { useLiveNotifications, NotificationToast } from "./like-notifications";
import { CompassIcon, HeartIcon, LogOutIcon, SlidersIcon, SparklesIcon, UserIcon } from "./icons";
import { Wordmark } from "./ui";

const LINKS = [
  { href: "/browse", label: "Browse", Icon: CompassIcon },
  { href: "/likes", label: "Likes", Icon: HeartIcon },
  { href: "/", label: "Profile", Icon: UserIcon, alsoFor: ["/photos", "/personality", "/prompts"] },
  { href: "/settings", label: "Settings", Icon: SlidersIcon },
];

// Pages where the nav would get in the way (still signing up)
const HIDDEN_ON = ["/login", "/onboarding"];

export default function NavBar() {
  const pathname = usePathname();
  const { userId, unseen, toast, dismissToast } = useLiveNotifications(pathname);
  const inChat = pathname.startsWith("/chat/");

  // "/" must match exactly; other links also match their sub-pages
  const isCurrent = ({ href, alsoFor = [] }) =>
    href === "/"
      ? pathname === "/" || alsoFor.some((p) => pathname.startsWith(p))
      : pathname.startsWith(href) || (href === "/likes" && inChat);
  const activeIndex = LINKS.findIndex(isCurrent);

  // Optimistic: the moment you click, the indicator slides to that tab, without waiting
  // for the page to load. It's tied to the page you clicked from, so once the URL
  // changes the real active tab takes over (no effect needed to reset it).
  const [pending, setPending] = useState(null); // { index, from }
  const shown = pending && pending.from === pathname ? pending.index : activeIndex;

  // Desktop: measure each link once (and on resize), so the red pill and the hover
  // "window" can slide between them with plain CSS transforms (cheap, GPU-friendly).
  const navRef = useRef(null);
  const [rects, setRects] = useState([]);
  const [hover, setHover] = useState({ index: 0, on: false });
  const hidden = HIDDEN_ON.some((p) => pathname.startsWith(p));
  useLayoutEffect(() => {
    function measure() {
      const links = navRef.current?.querySelectorAll("[data-nav-link]") ?? [];
      setRects([...links].map((el) => ({ x: el.offsetLeft, w: el.offsetWidth })));
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [userId, hidden, unseen]);

  if (!userId) return null;

  const slide = (r) => (r ? { width: r.w, transform: `translateX(${r.x}px)` } : { width: 0 });

  return (
    <>
      {!hidden && (
        <>
          {/* Top bar: logo + links on desktop, logo only on phones */}
          <header className="dark-zone sticky top-0 z-40 border-b border-line/70 bg-night">
            <div className="mx-auto flex h-14 max-w-5xl items-center gap-8 px-4 sm:px-6">
              <Link href="/browse" aria-label="Home">
                <Wordmark />
              </Link>
              <nav
                ref={navRef}
                onMouseLeave={() => setHover((h) => ({ ...h, on: false }))}
                className="relative isolate hidden items-center gap-1 md:flex"
              >
                {/* Hover window: follows the mouse across the tabs, fades out when you leave */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute top-0 left-0 -z-20 h-full rounded-full bg-white/10 ring-1 ring-white/10 transition-[transform,width,opacity] duration-300 ease-(--ease-spring)"
                  style={{ ...slide(rects[hover.index]), opacity: hover.on && hover.index !== shown ? 1 : 0 }}
                />
                {/* Active pill: slides to the tab you picked */}
                {shown >= 0 && rects[shown] && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute top-0 left-0 -z-10 h-full rounded-full bg-accent shadow-[0_6px_18px_-6px_rgb(224_59_47/0.8)] transition-[transform,width] duration-500 ease-(--ease-spring)"
                    style={slide(rects[shown])}
                  />
                )}
                {LINKS.map((link, i) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    data-nav-link
                    aria-current={i === activeIndex ? "page" : undefined}
                    onMouseEnter={() => setHover({ index: i, on: true })}
                    onClick={() => setPending({ index: i, from: pathname })}
                    className={`relative flex items-center gap-2 rounded-full px-4 py-2 text-sm transition-[color,transform] duration-300 active:scale-95 ${
                      i === shown ? "text-white" : hover.on && hover.index === i ? "text-ink" : "text-ink-soft"
                    }`}
                  >
                    {link.label}
                    {link.href === "/likes" && unseen > 0 && <CountBadge count={unseen} />}
                  </Link>
                ))}
              </nav>
              <Link
                href="/premium"
                className={`ml-auto flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition ${
                  pathname.startsWith("/premium")
                    ? "bg-accent text-white"
                    : "bg-accent-soft text-accent-dark hover:bg-accent hover:text-white"
                }`}
              >
                <SparklesIcon className="size-4" />
                Premium
              </Link>
              <form action={logout}>
                <button className="btn btn-ghost px-3" title="Log out">
                  <LogOutIcon className="size-4" />
                  <span className="hidden sm:inline">Log out</span>
                </button>
              </form>
            </div>
          </header>

          {/* Bottom tab bar on phones (hidden in chat, which needs the space for typing) */}
          {!inChat && (
            <nav className="dark-zone fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-night pb-[env(safe-area-inset-bottom)] md:hidden">
              <div className="relative grid grid-cols-4">
                {/* Sliding window behind the active tab (plus a red line on top).
                    One quarter wide, moved by whole quarters. */}
                {shown >= 0 && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-y-0 left-0 w-1/4 transition-transform duration-500 ease-(--ease-spring)"
                    style={{ transform: `translateX(${shown * 100}%)` }}
                  >
                    <span className="absolute inset-x-3 top-1.5 bottom-1.5 rounded-2xl bg-accent/15" />
                    <span className="absolute top-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-accent" />
                  </span>
                )}
                {LINKS.map((link, i) => {
                  const active = i === shown;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      aria-current={i === activeIndex ? "page" : undefined}
                      onClick={() => setPending({ index: i, from: pathname })}
                      className={`relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-[color,transform] duration-300 active:scale-90 ${
                        active ? "text-accent" : "text-muted"
                      }`}
                    >
                      <span className="relative">
                        <link.Icon className="size-6" strokeWidth={active ? 2.2 : 1.8} />
                        {link.href === "/likes" && unseen > 0 && (
                          <span className="absolute -top-1.5 -right-2.5">
                            <CountBadge count={unseen} />
                          </span>
                        )}
                      </span>
                      {link.label}
                    </Link>
                  );
                })}
              </div>
            </nav>
          )}
        </>
      )}

      {toast && <NotificationToast toast={toast} onDismiss={dismissToast} />}
    </>
  );
}

function CountBadge({ count }) {
  return (
    // key={count}: a new element each time the number changes, so the bounce replays
    <span
      key={count}
      className="grid h-[18px] min-w-[18px] animate-badge place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white ring-2 ring-paper"
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}
