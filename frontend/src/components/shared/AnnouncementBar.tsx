"use client";

import { useState } from "react";

export function AnnouncementBar() {
    const [isVisible, setIsVisible] = useState(true);

    if (!isVisible) return null;

    return (
        <div className="relative flex items-center justify-center gap-x-6 bg-amber-900/30 px-6 py-2.5 sm:px-3.5 border-b border-amber-900/50 backdrop-blur-sm z-50">
            <p className="text-sm/6 text-amber-500 font-medium">
                Forward Exchange is live on Base Sepolia ✦
            </p>
            <div className="absolute right-2 flex flex-1 justify-end">
                <button
                    type="button"
                    onClick={() => setIsVisible(false)}
                    className="-m-3 p-3 focus-visible:outline-offset-[-4px]"
                >
                    <span className="sr-only">Dismiss</span>
                    <svg
                        className="h-5 w-5 text-amber-500 hover:text-amber-400 transition-colors"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                        aria-hidden="true"
                    >
                        <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                    </svg>
                </button>
            </div>
        </div>
    );
}
