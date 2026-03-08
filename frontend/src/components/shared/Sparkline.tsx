"use client";

import { useEffect, useState } from "react";

interface SparklineProps {
  pair: "KRW" | "JPY";
  width?: number;
  height?: number;
}

export function Sparkline({ pair, width = 120, height = 40 }: SparklineProps) {
  const [points, setPoints] = useState<number[]>([]);

  useEffect(() => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 30);
    const from = start.toISOString().split("T")[0];
    const to = end.toISOString().split("T")[0];

    fetch(
      `https://api.frankfurter.dev/v1/${from}..${to}?base=USD&symbols=${pair}`
    )
      .then((r) => r.json())
      .then((data) => {
        if (data.rates) {
          const values = Object.values(data.rates).map(
            (r: unknown) => (r as Record<string, number>)[pair]
          );
          setPoints(values);
        }
      })
      .catch(() => {});
  }, [pair]);

  if (points.length < 2) return null;

  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;

  const pathPoints = points.map((v, i) => {
    const x = (i / (points.length - 1)) * width;
    const y = height - ((v - min) / range) * (height - 4) - 2;
    return `${x},${y}`;
  });

  const isUp = points[points.length - 1] >= points[0];

  return (
    <svg width={width} height={height} className="inline-block">
      <polyline
        points={pathPoints.join(" ")}
        fill="none"
        stroke={isUp ? "#22c55e" : "#ef4444"}
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
