"use client";

interface Step {
  label: string;
  status: "pending" | "active" | "done" | "error";
}

export function TxStepper({ steps }: { steps: Step[] }) {
  return (
    <div className="flex items-center gap-1 mb-4">
      {steps.map((step, i) => (
        <div key={i} className="flex items-center gap-1 flex-1">
          {/* Circle */}
          <div
            className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
              step.status === "done"
                ? "bg-emerald-600 text-white"
                : step.status === "active"
                  ? "bg-blue-600 text-white animate-pulse"
                  : step.status === "error"
                    ? "bg-red-600 text-white"
                    : "bg-gray-200 text-gray-600"
            }`}
          >
            {step.status === "done" ? "+" : i + 1}
          </div>
          {/* Label */}
          <span
            className={`text-xs truncate ${
              step.status === "active"
                ? "text-blue-600"
                : step.status === "done"
                  ? "text-emerald-700"
                  : "text-gray-500"
            }`}
          >
            {step.label}
          </span>
          {/* Connector */}
          {i < steps.length - 1 && (
            <div
              className={`flex-1 h-px mx-1 ${
                step.status === "done" ? "bg-emerald-600" : "bg-gray-200"
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );
}
