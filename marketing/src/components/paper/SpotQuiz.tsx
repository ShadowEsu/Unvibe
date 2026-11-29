"use client";

import { useEffect, useState, type ReactNode } from "react";
import { OPTION_LETTERS } from "@/lib/spotTheProblem";

/**
 * The question and its four answers on a /spot-the-problem page. Picking one marks it right or wrong and opens the
 * answer below; nothing is sent. `children` is the answer, rendered on the server inside a <details>, so with no
 * JavaScript "Show the answer" still opens it. Until the component mounts the answers are plain text, not buttons,
 * so without JavaScript nothing looks pressable that does nothing (Design S-1 on #392).
 */
export function SpotQuiz({ question, options, answer, children }: { question: string; options: readonly string[]; answer: number; children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => setMounted(true), []);

  function pick(index: number) {
    if (picked !== null) return;
    setPicked(index);
    setOpen(true);
  }

  return (
    <section className="explain-card spot-quiz" aria-labelledby="spot-question">
      <h2 id="spot-question">{question}</h2>
      <ol className="spot-options">
        {options.map((option, index) => {
          const state = picked === null ? "" : index === answer ? " is-right" : index === picked ? " is-wrong" : " is-out";
          return (
            <li key={option}>
              {mounted ? (
                <button type="button" className={`spot-option${state}`} aria-pressed={picked === index} aria-disabled={picked !== null} onClick={() => pick(index)}>
                  <span className="spot-option__letter" aria-hidden="true">{OPTION_LETTERS[index]}</span>
                  <span className="spot-option__text">{option}</span>
                  {picked !== null && index === answer && <span className="spot-option__mark">Right answer</span>}
                  {picked === index && index !== answer && <span className="spot-option__mark">Your pick</span>}
                </button>
              ) : (
                <div className="spot-option">
                  <span className="spot-option__letter" aria-hidden="true">{OPTION_LETTERS[index]}</span>
                  <span className="spot-option__text">{option}</span>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <p className="spot-result" role="status">
        {picked === null ? "" : picked === answer ? "You spotted it." : `Not this time: the answer is ${OPTION_LETTERS[answer]}.`}
      </p>
      <details className="spot-answer" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary>
          <span className="when-closed">Show the answer</span>
          <span className="when-open">Hide the answer</span>
        </summary>
        {children}
      </details>
    </section>
  );
}
