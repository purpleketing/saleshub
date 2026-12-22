"use client";

import { useEffect, useRef, useState } from "react";
import { formatUsd } from "@/lib/deck/resolve";

/** True once the element has entered the viewport. Never flips back. */
export function useInView<T extends Element>(threshold = 0.25): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T | null>(null);
  // Starts false on both sides so the server and the first client render agree.
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Without the observer (old browser, print) everything counts as visible.
    if (typeof IntersectionObserver === "undefined") {
      const timer = window.setTimeout(() => setInView(true), 0);
      return () => window.clearTimeout(timer);
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setInView(true);
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);

  return [ref, inView];
}

/**
 * Counts up to the number. Mount it with a key that flips when `run` turns
 * true, so the count starts from its first frame. With `run` false it renders
 * the final value, which is what the PDF and a still screenshot need.
 */
export function CountUp({ value, run, duration = 900, delay = 120 }: { value: number; run: boolean; duration?: number; delay?: number }) {
  const [shown, setShown] = useState(() => (run ? 0 : value));

  useEffect(() => {
    if (!run) return;
    let frame = 0;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => {
      const start = performance.now();
      const tick = (now: number) => {
        const p = still ? 1 : Math.min(1, (now - start) / duration);
        setShown(Math.round(value * (1 - Math.pow(1 - p, 3))));
        if (p < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, delay);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [run, value, duration, delay]);

  return <>{formatUsd(shown)}</>;
}

/** Stagger helper: sets the reveal delay for a `.rv` element. */
export function d(ms: number): React.CSSProperties {
  return { "--d": `${ms}ms` } as React.CSSProperties;
}
