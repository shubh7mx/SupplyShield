"use client";

import { useEffect, useState } from "react";

export function CountUp({
  value,
  suffix = "",
  decimals = 0,
  duration = 900,
  className,
}: {
  value: number;
  suffix?: string;
  decimals?: number;
  duration?: number;
  className?: string;
}) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(value * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    const delay = window.setTimeout(() => {
      frame = requestAnimationFrame(tick);
    }, 80);
    return () => {
      window.clearTimeout(delay);
      cancelAnimationFrame(frame);
    };
  }, [duration, value]);

  return <span className={className}>{display.toFixed(decimals)}{suffix}</span>;
}
