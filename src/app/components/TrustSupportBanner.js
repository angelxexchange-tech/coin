import { ChevronRight } from "lucide-react";

const TRUST_SUPPORT_CSS = `
  .trust-support-banner {
    background: #ffffff;
    border: 1px solid #eef2f6;
    border-radius: 9999px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.03);
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 14px;
    overflow: hidden;
    padding: 8px 14px;
    width: 100%;
  }

  .trust-support-banner__item {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    gap: 5px;
  }

  .trust-support-banner__title {
    color: #0f172a;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: -0.2px;
    line-height: 1.15;
    white-space: nowrap;
  }

  .trust-support-banner__subtext {
    color: #64748b;
    font-size: 8.5px;
    font-weight: 400;
    letter-spacing: -0.15px;
    line-height: 1.1;
    white-space: nowrap;
  }

  .trust-support-banner__divider {
    background: #e2e8f0;
    flex-shrink: 0;
    height: 18px;
    margin: 0 4px;
    width: 1px;
  }

  .trust-support-banner__support-wrap {
    display: flex;
    justify-content: center;
    margin: 10px 0;
  }

  .trust-support-banner__support-link {
    align-items: center;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 9999px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.03);
    color: inherit;
    cursor: pointer;
    display: flex;
    font-size: 12px;
    font-weight: 600;
    gap: 8px;
    justify-content: center;
    padding: 4px 14px;
    text-decoration: none;
    transition: all 0.15s ease;
  }

  .trust-support-banner__support-link:hover {
    border-color: #00c076;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.06);
    transform: translateY(-1px);
  }

  @media (max-width: 360px) {
    .trust-support-banner {
      padding: 6px 8px;
    }

    .trust-support-banner__title {
      font-size: 9px;
    }

    .trust-support-banner__subtext {
      font-size: 8px;
    }

    .trust-support-banner__divider {
      margin: 0 2px;
    }
  }
`;

function SupportHeadsetIcon({ size = 14 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="#00c076"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
      <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
      <path d="M8 21h3" />
      <circle cx="12" cy="21" r="1" fill="#00c076" stroke="none" />
    </svg>
  );
}

export default function TrustSupportBanner({ supportUrl }) {
  return (
    <>
      <style>{TRUST_SUPPORT_CSS}</style>
      <div className="trust-support-banner">
        <div className="trust-support-banner__item">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="#00c076" aria-hidden="true" style={{ flexShrink: 0 }}>
            <path d="M13 2L3 14H12L11 22L21 10H12L13 2Z" />
          </svg>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span className="trust-support-banner__title">Fast Processing</span>
            <span className="trust-support-banner__subtext">(Usually 40 -60 min)</span>
          </div>
        </div>
        <div className="trust-support-banner__divider" />
        <div className="trust-support-banner__item">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
            <path d="M12 2L4 5.5V11.5C4 16.5 7.5 21 12 22C16.5 21 20 16.5 20 11.5V5.5L12 2Z" fill="#00c076" />
            <path d="M8.5 12L11 14.5L15.5 9.5" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="trust-support-banner__title">Secure &amp; Reliable</span>
        </div>
        <div className="trust-support-banner__divider" />
        <div className="trust-support-banner__item">
          <SupportHeadsetIcon />
          <span className="trust-support-banner__title">24/7 Support</span>
        </div>
      </div>
      <div className="trust-support-banner__support-wrap">
        <a
          href={supportUrl || "#"}
          target={supportUrl ? "_blank" : undefined}
          rel={supportUrl ? "noopener noreferrer" : undefined}
          className="trust-support-banner__support-link"
          onClick={(event) => {
            if (!supportUrl) {
              event.preventDefault();
              alert("Chat support is currently offline or link is being configured.");
            }
          }}
        >
          <SupportHeadsetIcon size={18} />
          <span style={{ fontSize: "10.5px", fontWeight: 600, color: "#0f172a" }}>
            Need Assistance ? We're Here to Help
          </span>
          <ChevronRight size={16} strokeWidth={2.8} style={{ color: "#94a3b8", marginLeft: "1px", flexShrink: 0 }} />
        </a>
      </div>
    </>
  );
}
