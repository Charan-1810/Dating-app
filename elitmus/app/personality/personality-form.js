"use client";

import { useActionState, useState } from "react";
import { savePersonality } from "./actions";

// `questions` come from the server already picked and shuffled, without scores
export default function PersonalityForm({ questions }) {
  const [state, formAction, pending] = useActionState(savePersonality, null);
  const [answered, setAnswered] = useState(0);

  // Any radio change bubbles up to the form: recount from the form's current values,
  // then glide to the next unanswered question so the quiz flows like a conversation.
  function handleChange(e) {
    const form = e.currentTarget;
    const data = new FormData(form);
    setAnswered(questions.filter((q) => data.get(q.id)).length);

    const current = questions.findIndex((q) => q.id === e.target.name);
    const next = questions.findIndex((q, i) => i > current && !data.get(q.id));
    if (current >= 0 && next >= 0) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setTimeout(() => {
        form.querySelector(`[data-question="${questions[next].id}"]`)?.scrollIntoView({
          behavior: reduce ? "auto" : "smooth",
          block: "center",
        });
      }, 280); // a beat to see your choice land first
    }
  }

  const total = questions.length;

  return (
    <form action={formAction} onChange={handleChange} className="flex flex-col gap-4">
      {/* Tells the server which questions this quiz had */}
      <input type="hidden" name="quiz" value={questions.map((q) => q.id).join(",")} />

      {questions.map((q, i) => (
        <fieldset
          key={q.id}
          data-question={q.id}
          style={{ "--i": Math.min(i, 3) }}
          className="group/q card relative animate-rise scroll-mt-24 p-5 transition-[border-color,box-shadow] duration-300 has-[:checked]:border-accent/30 sm:p-6"
        >
          <legend className="sr-only">{q.text}</legend>
          {/* Answered: a check pops in (pure CSS, driven by the checked radio) */}
          <span
            aria-hidden
            className="absolute top-4 right-4 grid size-7 scale-0 place-items-center rounded-full bg-accent text-white opacity-0 transition duration-500 ease-(--ease-spring) group-has-[:checked]/q:scale-100 group-has-[:checked]/q:opacity-100"
          >
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
              <path d="m5 12 5 5 9-10" />
            </svg>
          </span>
          <p className="eyebrow">
            Question {i + 1} of {total}
          </p>
          <p aria-hidden="true" className="mt-2 mb-4 font-display text-xl leading-snug sm:text-2xl">
            {q.text}
          </p>
          <div className="flex flex-col gap-2">
            {q.options.map((o) => (
              <label
                key={o.id}
                className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-line px-4 py-3.5 text-[15px] transition hover:border-ink/25 has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-accent/15"
              >
                <input type="radio" name={q.id} value={o.id} required className="sr-only" />
                {/* Custom radio circle: the dot appears when the hidden input is checked */}
                <span className="grid size-5 shrink-0 place-items-center rounded-full border-2 border-line bg-surface transition group-has-[:checked]:border-accent">
                  <span className="size-2.5 scale-0 rounded-full bg-accent transition group-has-[:checked]:scale-100" />
                </span>
                {o.text}
              </label>
            ))}
          </div>
        </fieldset>
      ))}

      {state?.error && (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {state.error}
        </p>
      )}

      {/* Sticky footer: progress + submit, always in reach while scrolling */}
      <div className="sticky bottom-20 z-30 md:bottom-4">
        <div className="card flex items-center gap-4 p-3 pl-4 shadow-lift">
          <ProgressRing value={answered} total={total} />
          <p className="flex-1 text-sm">
            <span className="font-medium">{answered}</span>
            <span className="text-ink-soft"> of {total} answered</span>
          </p>
          <button disabled={pending} className="btn btn-primary py-3">
            {pending ? "Saving…" : "See my traits"}
          </button>
        </div>
      </div>
    </form>
  );
}

// Circular progress: the red arc grows as you answer (stroke-dashoffset transition)
function ProgressRing({ value, total }) {
  const R = 18;
  const C = 2 * Math.PI * R;
  const done = value === total;
  return (
    <span className="relative grid size-12 shrink-0 place-items-center">
      <svg viewBox="0 0 44 44" className="absolute inset-0 size-12 -rotate-90">
        <circle cx="22" cy="22" r={R} fill="none" stroke="var(--color-sand)" strokeWidth="4" />
        <circle
          cx="22"
          cy="22"
          r={R}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - value / total)}
          className="transition-[stroke-dashoffset] duration-700 ease-(--ease-spring)"
        />
      </svg>
      <span key={value} className={`animate-pop text-xs font-semibold ${done ? "text-accent" : ""}`}>
        {done ? "✓" : value}
      </span>
    </span>
  );
}

