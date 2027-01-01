"use client";

import { useMemo } from "react";

interface Flake {
  id: number;
  left: string;
  size: number;
  opacity: number;
  duration: string;
  delay: string;
  drift: string;
}

export function Snowfall({ count = 34 }: { count?: number }) {
  const flakes = useMemo<Flake[]>(() => {
    // Deterministic pseudo-random values so SSR & client never mismatch
    let seed = 821225;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    return Array.from({ length: count }, (_, id) => ({
      id,
      left: `${(rand() * 100).toFixed(2)}%`,
      size: 2 + rand() * 4,
      opacity: 0.18 + rand() * 0.42,
      duration: `${(10 + rand() * 14).toFixed(1)}s`,
      delay: `${(-rand() * 20).toFixed(1)}s`,
      drift: `${(-24 + rand() * 48).toFixed(0)}px`,
    }));
  }, [count]);

  return (
    <div
      className="snowfall-layer pointer-events-none fixed inset-0 z-30 overflow-hidden"
      aria-hidden="true"
    >
      {flakes.map((f) => (
        <span
          key={f.id}
          className="snowflake"
          style={
            {
              left: f.left,
              width: `${f.size}px`,
              height: `${f.size}px`,
              opacity: f.opacity,
              animationDuration: f.duration,
              animationDelay: f.delay,
              "--snow-drift": f.drift,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
