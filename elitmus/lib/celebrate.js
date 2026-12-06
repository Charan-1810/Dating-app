// A tiny in-memory store: "play the match celebration for this person".
// The like-back button adds to it the moment the match is made; the match banner
// (which only appears after the page refreshes) reads it with useSyncExternalStore.
const pending = new Set();
const listeners = new Set();

export function celebrateMatch(userId) {
  pending.add(userId);
  listeners.forEach((l) => l());
}

export function doneCelebrating(userId) {
  pending.delete(userId);
  listeners.forEach((l) => l());
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const shouldCelebrate = (userId) => pending.has(userId);
