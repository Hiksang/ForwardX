"use client";

import { useEffect, useRef, useState } from "react";
import type { IChartApi } from "lightweight-charts";

interface ChartPoint {
  time: string;
  value: number;
}

interface FXChartProps {
  symbol: "KRW" | "JPY" | "EUR" | "SAMSUNG" | "GOOGLE";
  forwardRate: number;
}

export function FXChart({ symbol, forwardRate }: FXChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartApi = useRef<IChartApi | null>(null);
  const [points, setPoints] = useState<ChartPoint[]>([]);
  const [range, setRange] = useState<"1M" | "3M" | "6M">("3M");
  const [loading, setLoading] = useState(true);
  const [currentRate, setCurrentRate] = useState<number | null>(null);

  const days = range === "1M" ? 30 : range === "3M" ? 90 : 180;

  // Fetch data
  useEffect(() => {
    setLoading(true);
    fetch(`/api/fx-history?symbol=${symbol}&days=${days}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.points && data.points.length > 0) {
          setPoints(data.points);
          setCurrentRate(data.points[data.points.length - 1].value);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [symbol, days]);

  // Render chart
  useEffect(() => {
    if (!chartRef.current || points.length === 0) return;

    let cancelled = false;
    let resizeHandler: (() => void) | null = null;

    (async () => {
      const { createChart, ColorType, AreaSeries } = await import("lightweight-charts");
      if (cancelled || !chartRef.current) return;

      // Cleanup previous chart
      if (chartApi.current) {
        chartApi.current.remove();
        chartApi.current = null;
      }

      const chart = createChart(chartRef.current, {
        layout: {
          background: { type: ColorType.Solid, color: "transparent" },
          textColor: "#9ca3af",
          fontFamily: "var(--font-geist-mono), monospace",
          fontSize: 11,
        },
        grid: {
          vertLines: { color: "rgba(156,163,175,0.1)" },
          horzLines: { color: "rgba(156,163,175,0.1)" },
        },
        width: chartRef.current.clientWidth,
        height: 320,
        rightPriceScale: {
          borderColor: "rgba(156,163,175,0.2)",
        },
        timeScale: {
          borderColor: "rgba(156,163,175,0.2)",
          timeVisible: false,
        },
        crosshair: {
          horzLine: { color: "rgba(59,130,246,0.3)" },
          vertLine: { color: "rgba(59,130,246,0.3)" },
        },
      });

      const series = chart.addSeries(AreaSeries, {
        lineColor: "#3b82f6",
        topColor: "rgba(59,130,246,0.3)",
        bottomColor: "rgba(59,130,246,0.02)",
        lineWidth: 2,
      });

      series.setData(points as any);

      series.createPriceLine({
        price: forwardRate,
        color: "#f59e0b",
        lineWidth: 1,
        lineStyle: 2,
        axisLabelVisible: true,
        title: `F₀ ${forwardRate}`,
      });

      chart.timeScale().fitContent();
      chartApi.current = chart;

      resizeHandler = () => {
        if (chartRef.current) {
          chart.applyOptions({ width: chartRef.current.clientWidth });
        }
      };
      window.addEventListener("resize", resizeHandler);
    })();

    return () => {
      cancelled = true;
      if (resizeHandler) window.removeEventListener("resize", resizeHandler);
      if (chartApi.current) {
        chartApi.current.remove();
        chartApi.current = null;
      }
    };
  }, [points, forwardRate]);

  const spotChange =
    points.length >= 2
      ? ((points[points.length - 1].value - points[0].value) / points[0].value) * 100
      : 0;

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="flex items-baseline gap-3">
            <span className="text-2xl font-bold font-mono text-gray-900">
              {currentRate ? currentRate.toFixed(2) : "—"}
            </span>
            <span
              className={`text-sm font-medium ${spotChange >= 0 ? "text-red-500" : "text-emerald-500"}`}
            >
              {spotChange >= 0 ? "+" : ""}
              {spotChange.toFixed(2)}%
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-0.5">
            USD/{symbol} Spot Rate
          </p>
        </div>

        {/* Range Selector */}
        <div className="flex gap-1 bg-gray-100 rounded-lg p-0.5">
          {(["1M", "3M", "6M"] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                range === r
                  ? "bg-white shadow-sm text-gray-900"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Chart */}
      <div className="relative">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/50 z-10">
            <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        )}
        <div ref={chartRef} className="w-full" />
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 mt-3 text-xs text-gray-500">
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-blue-500 inline-block" />
          Spot Rate
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-amber-500 inline-block" style={{ borderTop: "1px dashed #f59e0b" }} />
          Forward Rate (F₀ = {forwardRate})
        </div>
      </div>
    </div>
  );
}
