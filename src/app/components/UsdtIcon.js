"use client";

import React, { useId } from "react";

/** Shared Tether (USDT) gradient coin SVG icon. */
export default function UsdtIcon({ size = 24, className = "", style = {} }) {
  const rawId = useId();
  const gradId = `usdtThemeGrad-${rawId.replace(/:/g, "")}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className || undefined}
      style={{ flexShrink: 0, ...style }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00d07d" />
          <stop offset="55%" stopColor="#00a863" />
          <stop offset="100%" stopColor="#00874e" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="11" fill={`url(#${gradId})`} />
      <path
        d="M13.3 10.6V9.2H16.8V6.8H7.2V9.2H10.7V10.6C7.9 10.75 5.8 11.35 5.8 12.1C5.8 12.85 7.9 13.45 10.7 13.6V18.2H13.3V13.6C16.1 13.45 18.2 12.85 18.2 12.1C18.2 11.35 16.1 10.75 13.3 10.6ZM12 13.1C9.2 13.1 7.1 12.65 7.1 12.1C7.1 11.6 9.05 11.18 11.65 11.12V12.55C11.77 12.56 11.88 12.56 12 12.56C12.12 12.56 12.23 12.56 12.35 12.55V11.12C14.95 11.18 16.9 11.6 16.9 12.1C16.9 12.65 14.8 13.1 12 13.1Z"
        fill="#ffffff"
      />
    </svg>
  );
}
