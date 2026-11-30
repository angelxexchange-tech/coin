import React from 'react';
import Link from 'next/link';

function PillButtonInner({ label, loading }) {
  if (loading) {
    return (
      <div className="gradient-pill-btn-center" style={{ marginLeft: 0 }}>
        <span className="spinner-loader" />
      </div>
    );
  }

  return (
    <>
      <div className="gradient-pill-btn-center">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
          <path d="M4 17V19C4 20.1 4.9 21 6 21H18C19.1 21 20 20.1 20 19V17" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 3V15" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M7 8L12 3L17 8" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="gradient-pill-btn-text">{label}</span>
      </div>
      <div className="gradient-pill-btn-badge">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path d="M5 12H19" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 5L19 12L12 19" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </>
  );
}

/**
 * Shared green gradient pill button with centered icon+label and right arrow badge.
 */
export default function GradientPillButton({
  href,
  label = 'Login',
  className = '',
  loading = false,
  disabled = false,
  onClick,
  type = 'button',
}) {
  const classes = `gradient-pill-btn ${className}`.trim();

  if (href) {
    return (
      <Link href={href} className={classes} onClick={onClick}>
        <PillButtonInner label={label} loading={loading} />
      </Link>
    );
  }

  return (
    <button
      type={type}
      className={classes}
      onClick={onClick}
      disabled={disabled || loading}
    >
      <PillButtonInner label={label} loading={loading} />
    </button>
  );
}
