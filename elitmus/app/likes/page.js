import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { getAge } from "@/lib/options";
import { mainPhoto } from "@/lib/photos";
import { describeTarget } from "@/lib/prompts";
import { Avatar, EmptyState, PageHeader, Spinner } from "@/components/ui";
import { ChevronRightIcon, CompassIcon, HeartIcon, VerifiedIcon } from "@/components/icons";

const CARD_FIELDS =
  "id, name, birthdate, city, is_verified, personality, last_active_at, photos(path, position)";

export default function LikesPage() {
  return (
    <main className="page">
      <PageHeader eyebrow="Likes" title="Who's into you" subtitle="Every like here came with a note. Like someone back to match, then keep the conversation going." />
      <Suspense fallback={<Spinner label="Loading likes" />}>
        <LikesContent />
      </Suspense>
    </main>
  );
}

async function LikesContent() {
  await connection();
  const supabase = await createClient();
  const user = await getCurrentUser();

  const [{ data: received }, { data: matches }] = await Promise.all([
    supabase
      .from("likes")
      .select(`target, comment, created_at, sender:profiles!likes_from_user_fkey(${CARD_FIELDS})`)
      .eq("to_user", user.id)
      .order("created_at", { ascending: false }),
    supabase.from("matches").select("id, user_a, user_b").order("created_at", { ascending: false }),
  ]);

  const otherIdFor = (m) => (m.user_a === user.id ? m.user_b : m.user_a);
  const matchedIds = matches.map(otherIdFor);
  const waiting = received.filter((like) => !matchedIds.includes(like.sender.id));

  const [{ data: matchedProfiles }, , { data: recentMessages }] = await Promise.all([
    supabase.from("profiles").select(CARD_FIELDS).in("id", matchedIds),
    // Opening this page counts as "seen": reset the unread badge (runs alongside the reads)
    supabase.from("profiles").update({ likes_seen_at: new Date().toISOString() }).eq("id", user.id),
    // Newest first, so the first one we see per match is its latest message
    supabase
      .from("messages")
      .select("match_id, sender_id, body, created_at")
      .in("match_id", matches.map((m) => m.id))
      .order("created_at", { ascending: false })
      .limit(500),
  ]);

  const lastMessageFor = {};
  for (const msg of recentMessages ?? []) lastMessageFor[msg.match_id] ??= msg;
  const profileFor = Object.fromEntries(matchedProfiles.map((p) => [p.id, p]));

  // Each match with its person and latest message (a blocked/deleted person drops out)
  const threads = matches
    .map((m) => ({ id: m.id, person: profileFor[otherIdFor(m)], last: lastMessageFor[m.id] }))
    .filter((t) => t.person);
  const newMatches = threads.filter((t) => !t.last); // already newest match first
  const conversations = threads
    .filter((t) => t.last)
    .sort((a, b) => b.last.created_at.localeCompare(a.last.created_at));

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-4">
        <h2 className="flex items-center gap-2 font-display text-2xl">
          New matches
          <span className="chip bg-sand px-2.5 py-0.5 font-sans text-xs text-ink-soft">{newMatches.length}</span>
        </h2>
        {newMatches.length === 0 ? (
          <p className="text-sm text-ink-soft">
            {threads.length === 0
              ? "No matches yet. When you and someone like each other, they'll appear here."
              : "You've said hello to all your matches."}
          </p>
        ) : (
          <div className="-mx-4 flex gap-5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
            {newMatches.map(({ id, person }, i) => (
              <Link key={id} href={`/chat/${id}`} style={{ "--i": i }} className="group flex w-20 shrink-0 animate-pop flex-col items-center gap-2">
                <span className="rounded-full bg-linear-to-br from-accent to-[#f2a65a] p-[3px] transition group-hover:scale-105">
                  <span className="block rounded-full bg-paper p-[2px]">
                    <Avatar path={mainPhoto(person.photos)?.path} name={person.name} className="size-[68px] text-2xl" />
                  </span>
                </span>
                <span className="w-full truncate text-center text-sm font-medium">{person.name}</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {conversations.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="flex items-center gap-2 font-display text-2xl">
            Conversations
            <span className="chip bg-sand px-2.5 py-0.5 font-sans text-xs text-ink-soft">{conversations.length}</span>
          </h2>
          <ul className="card divide-y divide-line overflow-hidden">
            {conversations.map(({ id, person, last }, i) => {
              const yourTurn = last.sender_id !== user.id;
              return (
                <li key={id} style={{ "--i": i }} className="animate-rise">
                  <Link href={`/chat/${id}`} className="group flex items-center gap-4 px-4 py-3.5 transition hover:bg-paper">
                    <Avatar path={mainPhoto(person.photos)?.path} name={person.name} className="size-14 text-xl" />
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <p className="flex items-center gap-1.5">
                        <span className="truncate font-display text-lg">{person.name}</span>
                        {person.is_verified && <VerifiedIcon className="size-4 shrink-0" />}
                        <span className="ml-auto shrink-0 text-xs text-muted">{shortTime(last.created_at)}</span>
                      </p>
                      <p className="flex items-center gap-2">
                        <span className={`truncate text-sm ${yourTurn ? "font-medium text-ink" : "text-ink-soft"}`}>
                          {yourTurn ? "" : "You: "}
                          {last.body}
                        </span>
                        {yourTurn && (
                          <span className="chip ml-auto shrink-0 bg-accent-soft px-2 py-0.5 text-[11px] text-accent-dark">
                            Your turn
                          </span>
                        )}
                      </p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-4">
        <h2 className="flex items-center gap-2 font-display text-2xl">
          Liked you
          <span className="chip bg-accent-soft px-2.5 py-0.5 font-sans text-xs text-accent-dark">{waiting.length}</span>
        </h2>
        {waiting.length === 0 ? (
          <EmptyState icon={HeartIcon} title="No new likes yet" text="Thoughtful profiles get thoughtful likes. Add detail to your prompts, or go find someone worth liking.">
            <Link href="/browse" className="btn btn-primary mt-2">
              <CompassIcon className="size-4" />
              Browse people
            </Link>
          </EmptyState>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {waiting.map((like, i) => (
              <Link
                key={like.sender.id}
                style={{ "--i": i }}
                href={`/profile/${like.sender.id}`}
                className="card group flex min-w-0 animate-rise gap-4 p-4 transition hover:-translate-y-0.5 hover:shadow-lift"
              >
                <Avatar path={mainPhoto(like.sender.photos)?.path} name={like.sender.name} className="size-16 rounded-2xl! text-2xl" />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="flex items-center gap-1.5">
                    <span className="font-display text-xl">{like.sender.name}</span>
                    <span className="text-ink-soft">{getAge(like.sender.birthdate)}</span>
                    {like.sender.is_verified && <VerifiedIcon className="size-4" />}
                    <ChevronRightIcon className="ml-auto size-4 text-muted transition group-hover:translate-x-0.5" />
                  </p>
                  <p className="truncate text-xs text-muted">Liked {describeTarget(like.target)}</p>
                  <p className="mt-1.5 rounded-2xl rounded-tl-md bg-accent-soft px-3.5 py-2.5 font-display text-[15px] leading-snug">
                    &ldquo;{like.comment}&rdquo;
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// "2:01 PM" for today, "3 Dec" for older messages. Always India time.
function shortTime(iso) {
  const IST = "Asia/Kolkata";
  const day = (d) => d.toLocaleDateString("en-IN", { timeZone: IST });
  const date = new Date(iso);
  return day(date) === day(new Date())
    ? date.toLocaleTimeString("en-IN", { timeZone: IST, hour: "numeric", minute: "2-digit" })
    : date.toLocaleDateString("en-IN", { timeZone: IST, day: "numeric", month: "short" });
}
