"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { MarketKey } from "@/lib/constants";

interface CurvePoint {
  tenor: string;
  days: number;
  rate: number;
}

interface ForwardCurveChartProps {
  curves: Record<MarketKey, CurvePoint[]> | null;
  spot: Record<MarketKey, number> | null;
}

export function ForwardCurveChart({ curves, spot }: ForwardCurveChartProps) {
  const [market, setMarket] = useState<MarketKey>("USD/KRW");

  const chart = useMemo(() => {
    if (!curves || !spot) return null;

    const data = curves[market];
    const spotRate = spot[market];
    if (!data || data.length === 0) return null;

    const W = 480;
    const H = 260;
    const pad = { top: 30, right: 30, bottom: 50, left: 70 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    const allRates = [spotRate, ...data.map((d) => d.rate)];
    const rateMin = Math.min(...allRates);
    const rateMax = Math.max(...allRates);
    const rateRange = rateMax - rateMin || 1;
    const yMin = rateMin - rateRange * 0.15;
    const yMax = rateMax + rateRange * 0.15;
    const yRange = yMax - yMin;

    // X positions: spot at 0, then 1..5 for tenors
    const totalX = data.length + 1; // spot + tenors
    const toX = (i: number) => pad.left + (i / (totalX - 1)) * plotW;
    const toY = (rate: number) =>
      pad.top + (1 - (rate - yMin) / yRange) * plotH;

    // Spot point
    const spotPoint = { x: toX(0), y: toY(spotRate), rate: spotRate };

    // Curve points
    const curvePoints = data.map((d, i) => ({
      x: toX(i + 1),
      y: toY(d.rate),
      ...d,
    }));

    // Line path
    const allPoints = [spotPoint, ...curvePoints];
    const pathD = allPoints
      .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(" ");

    // Y grid lines
    const yTicks = 5;
    const yGridLines = [];
    for (let i = 0; i <= yTicks; i++) {
      const val = yMin + (i / yTicks) * yRange;
      yGridLines.push({ y: toY(val), label: val.toFixed(2) });
    }

    return { W, H, pad, spotPoint, curvePoints, pathD, yGridLines, plotW, spotRate, data };
  }, [curves, spot, market]);

  if (!chart) {
    return (
      <div className="h-64 flex items-center justify-center text-gray-400 text-sm">
        Loading forward curve...
      </div>
    );
  }

  const { W, H, pad, spotPoint, curvePoints, pathD, yGridLines, data } = chart;
  const symbol = market === "USD/KRW" ? "₩" : market === "USD/JPY" ? "¥" : "€";

  return (
    <div>
      {/* Market toggle */}
      <div className="flex gap-1 mb-4">
        {(["USD/KRW", "USD/JPY", "EUR/USD"] as MarketKey[]).map((m) => (
          <button
            key={m}
            onClick={() => setMarket(m)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              market === m
                ? "bg-gray-900 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" preserveAspectRatio="xMidYMid meet">
        {/* Y grid lines */}
        {yGridLines.map(({ y, label }, i) => (
          <g key={i}>
            <line
              x1={pad.left}
              y1={y}
              x2={W - pad.right}
              y2={y}
              stroke="#f3f4f6"
              strokeWidth="1"
            />
            <text x={pad.left - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#9ca3af">
              {label}
            </text>
          </g>
        ))}

        {/* Curve line */}
        <path d={pathD} fill="none" stroke="#2563eb" strokeWidth="2" />

        {/* Spot point */}
        <circle cx={spotPoint.x} cy={spotPoint.y} r="4" fill="#3b82f6" />
        <text
          x={spotPoint.x}
          y={spotPoint.y - 10}
          textAnchor="middle"
          fontSize="10"
          fill="#3b82f6"
          fontWeight="600"
        >
          {symbol}{spotPoint.rate.toFixed(2)}
        </text>
        <text
          x={spotPoint.x}
          y={H - pad.bottom + 16}
          textAnchor="middle"
          fontSize="10"
          fill="#6b7280"
        >
          Spot
        </text>

        {/* Tenor points */}
        {curvePoints.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r="4" fill="#1e40af" />
            <text
              x={p.x}
              y={p.y - 10}
              textAnchor="middle"
              fontSize="10"
              fill="#1e40af"
              fontWeight="500"
            >
              {symbol}{p.rate.toFixed(2)}
            </text>
            <text
              x={p.x}
              y={H - pad.bottom + 16}
              textAnchor="middle"
              fontSize="10"
              fill="#6b7280"
            >
              {p.tenor}
            </text>
          </g>
        ))}

        {/* Axis labels */}
        <text x={W / 2} y={H - 4} textAnchor="middle" fontSize="11" fill="#9ca3af">
          Maturity
        </text>
      </svg>

      {/* Trade buttons */}
      <div className="flex gap-2 mt-3 flex-wrap">
        {data.map((d) => (
          <Link
            key={d.tenor}
            href={`/trade?market=${market}&maturity=${d.days}&rate=${d.rate.toFixed(4)}`}
            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors"
          >
            Trade {d.tenor}
          </Link>
        ))}
      </div>
    </div>
  );
}
