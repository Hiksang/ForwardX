"use client";

import { useState, useEffect } from "react";

export function useCountdown(targetTimestamp: bigint) {
  const [secondsLeft, setSecondsLeft] = useState(() => {
    const now = Math.floor(Date.now() / 1000);
    return Math.max(0, Number(targetTimestamp) - now);
  });

  useEffect(() => {
    const timer = setInterval(() => {
      const now = Math.floor(Date.now() / 1000);
      const remaining = Math.max(0, Number(targetTimestamp) - now);
      setSecondsLeft(remaining);
      if (remaining <= 0) clearInterval(timer);
    }, 1000);

    return () => clearInterval(timer);
  }, [targetTimestamp]);

  return secondsLeft;
}
