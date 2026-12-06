"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { photoUrl } from "@/lib/photos";
import { doneCelebrating, shouldCelebrate, subscribe } from "@/lib/celebrate";
import { HeartIcon, MessageIcon, SparklesIcon } from "./icons";

// "It's a match!" banner on a profile. Right after you like someone back (the like
// button flags it in lib/celebrate.js), it first plays a full-screen moment:
// both photos slide in from either side and overlap, a ring of hearts bursts, and
// phones get a short buzz. Shown once per match.
export default function MatchBanner({ matchId, otherId, name, myPhoto, theirPhoto }) {
  const celebrate = useSyncExternalStore(
    subscribe,
    () => shouldCelebrate(otherId),
    () => false // nothing to celebrate during server rendering
  );

  return (
    <>
      <div className="shine animate-pop rounded-3xl bg-linear-to-br from-accent to-[#f0905f] p-6 text-white shadow-lift">
        <SparklesIcon className="absolute -top-2 -right-2 size-24 opacity-15" />
        <p className="font-display text-3xl font-medium">It&apos;s a match!</p>
        <p className="mt-1 text-white/85">You and {name} liked each other.</p>
        <Link href={`/chat/${matchId}`} className="btn mt-4 bg-white text-accent hover:bg-white/90">
          <MessageIcon className="size-4" />
          Send a message
        </Link>
      </div>

      {celebrate && (
        <div
          role="dialog"
          aria-label={`It's a match with ${name}`}
          className="fixed inset-0 z-[90] grid animate-fade-in place-items-center bg-night/85 p-6 backdrop-blur-sm"
        >
          <div className="flex flex-col items-center gap-8 text-center text-cream">
            {/* The two photos fly in and overlap; hearts burst from where they meet */}
            <div className="relative flex h-44 items-center">
              <MatchPhoto path={myPhoto} label="You" className="animate-match-left" />
              <MatchPhoto path={theirPhoto} label={name} className="-ml-8 animate-match-right" />
              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
                {Array.from({ length: 10 }, (_, i) => (
                  <HeartIcon
                    key={i}
                    className="absolute -top-2.5 -left-2.5 size-5 animate-match-burst fill-accent text-accent"
                    style={{ "--a": `${i * 36}deg` }}
                  />
                ))}
                <span className="relative grid size-14 animate-[pop_0.5s_0.45s_var(--ease-spring)_both] place-items-center rounded-full bg-accent shadow-[0_0_40px_rgb(224_59_47/0.7)]">
                  <HeartIcon className="size-7 fill-white text-white" />
                </span>
              </span>
            </div>
            <div className="flex animate-[rise_0.6s_0.55s_var(--ease-spring)_both] flex-col gap-2">
              <p className="font-display text-5xl font-medium tracking-tight">It&apos;s a match!</p>
              <p className="text-cream/70">You and {name} liked each other. Say something real.</p>
            </div>
            <div className="flex animate-[rise_0.6s_0.7s_var(--ease-spring)_both] flex-col gap-2 sm:flex-row">
              <Link href={`/chat/${matchId}`} onClick={() => doneCelebrating(otherId)} className="btn btn-accent px-6 py-3">
                <MessageIcon className="size-4" />
                Send a message
              </Link>
              <button onClick={() => doneCelebrating(otherId)} className="btn px-6 py-3 text-cream/80 hover:bg-white/10">
                Keep browsing
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function MatchPhoto({ path, label, className }) {
  return (
    <span className={`relative block size-36 overflow-hidden rounded-[2rem] bg-white/10 shadow-2xl ring-4 ring-night sm:size-40 ${className}`}>
      {path ? (
        <Image src={photoUrl(path)} alt={label} fill sizes="160px" className="object-cover" />
      ) : (
        <span className="grid size-full place-items-center font-display text-5xl text-cream/60">{label[0]}</span>
      )}
    </span>
  );
}
