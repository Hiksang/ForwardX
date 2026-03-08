"use client";

import { useMemo } from "react";

interface PayoffDiagramProps {
  floor: number;
  cap: number;
  notional: number;
  currentSpot: number;
  symbol?: string;
}

export function PayoffDiagram({
  floor,
  cap,
  notional,
  currentSpot,
  symbol = "",
}: PayoffDiagramProps) {
  const diagram = useMemo(() => {
    if (floor <= 0 || cap <= 0 || cap <= floor || notional <= 0) return null;

    const W = 480;
    const H = 240;
    const pad = { top: 20, right: 30, bottom: 40, left: 60 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    // X range: floor * 0.85 to cap * 1.15
    const xMin = floor * 0.85;
    const xMax = cap * 1.15;

    // Calculate PnL at key points
    const calcPnL = (rate: number) => {
      if (rate <= 0) return 0;
      const longPnL = (notional * (rate - floor)) / rate;
      const shortPnL = -(notional * (rate - cap)) / rate;
      return longPnL + shortPnL;
    };

    const pnlAtMin = calcPnL(xMin);
    const pnlAtMax = calcPnL(xMax);
    const pnlAtFloor = calcPnL(floor);
    const pnlAtCap = calcPnL(cap);

    const allPnL = [pnlAtMin, pnlAtMax, pnlAtFloor, pnlAtCap, 0];
    const yMin = Math.min(...allPnL) * 1.2;
    const yMax = Math.max(...allPnL) * 1.2;
    const yRange = yMax - yMin || 1;

    const toX = (rate: number) =>
      pad.left + ((rate - xMin) / (xMax - xMin)) * plotW;
    const toY = (pnl: number) =>
      pad.top + (1 - (pnl - yMin) / yRange) * plotH;

    // Generate line path with many sample points
    const points: string[] = [];
    const steps = 100;
    for (let i = 0; i <= steps; i++) {
      const rate = xMin + (i / steps) * (xMax - xMin);
      const pnl = calcPnL(rate);
      const cmd = i === 0 ? "M" : "L";
      points.push(`${cmd}${toX(rate).toFixed(1)},${toY(pnl).toFixed(1)}`);
    }
    const linePath = points.join(" ");

    // Fill areas: loss (below zero) and profit (above zero)
    // Area below floor (loss region)
    const floorX = toX(floor);
    const capX = toX(cap);
    const zeroY = toY(0);
    const spotX = toX(currentSpot);

    // Loss region: xMin to floor
    const lossPoints: string[] = [];
    for (let i = 0; i <= 30; i++) {
      const rate = xMin + (i / 30) * (floor - xMin);
      lossPoints.push(
        `${toX(rate).toFixed(1)},${toY(calcPnL(rate)).toFixed(1)}`
      );
    }
    lossPoints.push(`${floorX.toFixed(1)},${zeroY.toFixed(1)}`);
    lossPoints.push(`${toX(xMin).toFixed(1)},${zeroY.toFixed(1)}`);
    const lossPath = `M${lossPoints.join(" L")} Z`;

    // Profit region: cap to xMax
    const profitPoints: string[] = [];
    profitPoints.push(`${capX.toFixed(1)},${zeroY.toFixed(1)}`);
    for (let i = 0; i <= 30; i++) {
      const rate = cap + (i / 30) * (xMax - cap);
      profitPoints.push(
        `${toX(rate).toFixed(1)},${toY(calcPnL(rate)).toFixed(1)}`
      );
    }
    profitPoints.push(`${toX(xMax).toFixed(1)},${zeroY.toFixed(1)}`);
    const profitPath = `M${profitPoints.join(" L")} Z`;

    // Y-axis labels
    const yTicks = 5;
    const yLabels = [];
    for (let i = 0; i <= yTicks; i++) {
      const val = yMin + (i / yTicks) * yRange;
      yLabels.push({ y: toY(val), label: val.toFixed(0) });
    }

    return {
      W,
      H,
      pad,
      linePath,
      lossPath,
      profitPath,
      floorX,
      capX,
      zeroY,
      spotX,
      yLabels,
      xMin,
      xMax,
      floor,
      cap,
      currentSpot,
      maxProfit: pnlAtMax,
      maxLoss: pnlAtMin,
      toX,
    };
  }, [floor, cap, notional, currentSpot]);

  if (!diagram) {
    return (
      <div className="h-60 flex items-center justify-center text-gray-400 text-sm">
        Set valid floor and cap rates to see payoff diagram
      </div>
    );
  }

  const { W, H, pad, linePath, lossPath, profitPath, floorX, capX, zeroY, spotX, yLabels } =
    diagram;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" preserveAspectRatio="xMidYMid meet">
      {/* Loss region fill */}
      <path d={lossPath} fill="rgba(239,68,68,0.1)" />
      {/* Profit region fill */}
      <path d={profitPath} fill="rgba(34,197,94,0.1)" />

      {/* Zero line */}
      <line
        x1={pad.left}
        y1={zeroY}
        x2={W - pad.right}
        y2={zeroY}
        stroke="#d1d5db"
        strokeWidth="1"
        strokeDasharray="4,4"
      />

      {/* Floor & Cap vertical lines */}
      <line x1={floorX} y1={pad.top} x2={floorX} y2={H - pad.bottom} stroke="#ef4444" strokeWidth="1" strokeDasharray="3,3" />
      <line x1={capX} y1={pad.top} x2={capX} y2={H - pad.bottom} stroke="#22c55e" strokeWidth="1" strokeDasharray="3,3" />

      {/* Current spot vertical line */}
      <line x1={spotX} y1={pad.top} x2={spotX} y2={H - pad.bottom} stroke="#3b82f6" strokeWidth="1.5" />

      {/* Payoff line */}
      <path d={linePath} fill="none" stroke="#1e40af" strokeWidth="2" />

      {/* Y-axis labels */}
      {yLabels.map(({ y, label }, i) => (
        <text key={i} x={pad.left - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#6b7280">
          {label}
        </text>
      ))}

      {/* X-axis labels */}
      <text x={floorX} y={H - pad.bottom + 16} textAnchor="middle" fontSize="10" fill="#ef4444">
        Floor {symbol}{floor.toFixed(0)}
      </text>
      <text x={capX} y={H - pad.bottom + 16} textAnchor="middle" fontSize="10" fill="#22c55e">
        Cap {symbol}{cap.toFixed(0)}
      </text>
      <text x={spotX} y={H - pad.bottom + 30} textAnchor="middle" fontSize="10" fill="#3b82f6">
        Spot {symbol}{currentSpot.toFixed(2)}
      </text>

      {/* Axis labels */}
      <text x={W / 2} y={H - 2} textAnchor="middle" fontSize="11" fill="#9ca3af">
        Settlement Rate
      </text>
      <text x={14} y={H / 2} textAnchor="middle" fontSize="11" fill="#9ca3af" transform={`rotate(-90, 14, ${H / 2})`}>
        PnL (USDC)
      </text>
    </svg>
  );
}
