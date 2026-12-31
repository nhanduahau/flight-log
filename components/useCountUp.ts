"use client";
// Numbers count up in 800 ms when the page loads, unless reduced motion is on (§4.9.4).
import { useEffect, useRef, useState } from "react";

function reduced(): boolean {
  return typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function useCountUp(target: number, duration = 800): number {
  const [value, setValue] = useState(target);
  const from = useRef(0);
  useEffect(() => {
    if (reduced() || !Number.isFinite(target)) {
      from.current = target;
      const id = requestAnimationFrame(() => setValue(target));
      return () => cancelAnimationFrame(id);
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - k, 3);
      setValue(k >= 1 ? target : a + (target - a) * eased);
      if (k < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}
