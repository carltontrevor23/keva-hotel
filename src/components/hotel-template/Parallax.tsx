"use client";

import { useEffect, useRef, useState } from "react";

// Coverage-safe scroll parallax. Translates within a BOUNDED range (±range/2 px)
// based on the element's progress through the viewport, so a parallaxed image
// never travels further than its buffer and never reveals empty space.
// Positive range: element drifts up as you scroll down. Negative: the opposite
// (pair an image and its text with opposite-sign ranges for the "latch" effect).

export default function Parallax({
  range = 80,
  className = "",
  children,
}: {
  range?: number;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [y, setY] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    const update = () => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const total = vh + rect.height;
      const traveled = vh - rect.top; // 0 when entering bottom → total when leaving top
      const progress = Math.min(1, Math.max(0, traveled / total));
      setY((0.5 - progress) * range); // ±range/2, 0 at viewport center
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [range]);

  return (
    <div
      ref={ref}
      className={className}
      style={{ transform: `translate3d(0, ${y}px, 0)`, willChange: "transform" }}
    >
      {children}
    </div>
  );
}
