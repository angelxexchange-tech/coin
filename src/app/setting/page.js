"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import useSettings from "../components/useSettings";
import { handleBack } from "../lib/navigation";
import { clearSession } from "../lib/session";

export default function SettingPage() {
  const router = useRouter();
  const settings = useSettings();
  const [contactModalOpen, setContactModalOpen] = useState(false);

  const handleLogout = () => {
    clearSession();
    router.push("/login");
  };

  // Every destination here is outside the app. An unset URL used to render href="" , which a
  // browser resolves to the current page, so the row silently reloaded Settings; without href
  // the row simply does nothing. The CSS targets `.bx a` by element, so the layout is unchanged.
  const Row = ({ href, icon, label, trailing }) => (
    <div className="bx">
      <a
        {...(href ? { href, target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        <div className="image">
          <h3 style={{ display: "flex", alignItems: "center" }}>
            {typeof icon === "string" ? (
              <img
                src={icon}
                alt=""
                style={{
                  width: "24px",
                  height: "24px",
                  objectFit: "contain",
                  flexShrink: 0,
                  marginRight: "8px",
                  display: "inline-block",
                }}
              />
            ) : (
              icon
            )}{" "}
            {label}
          </h3>
        </div>
        <div className="arw">
          {trailing}
          <img src="/images/right-arw.png" alt="" />
        </div>
      </a>
    </div>
  );

  return (
    <div>
      <main>
        <div className="page-wrappers page-wrapper-ex home-wrapperss setting-wrapper full-height">
          <header className="header">
            <div className="brdc">
              <div
                className="back-btn"
                onClick={() => handleBack(router, "/home")}
                style={{ cursor: "pointer", display: "flex", alignItems: "center" }}
              >
                <img src="/images/back-btn.png" alt="back" style={{ width: "20px", height: "auto", display: "block" }} />
              </div>
              <h3>Setting</h3>
            </div>
          </header>


          <div className="page-wrapper page-wrapper-ex">
            <section className="section-2 reffer">
              <div className="rw">
                {/* Hidden: Business cooperation
                <div className="bx">
                  <div
                    onClick={() => setContactModalOpen(true)}
                    style={{
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      width: "100%",
                    }}
                  >
                    <div className="image">
                      <h3 style={{ display: "flex", alignItems: "center" }}>
                        <img
                          src="/images/s-icon2n.png"
                          alt="Business cooperation"
                          style={{
                            width: "24px",
                            height: "24px",
                            objectFit: "contain",
                            flexShrink: 0,
                            marginRight: "8px",
                            display: "inline-block",
                          }}
                        />{" "}
                        Business cooperation
                      </h3>
                    </div>
                    <div className="arw">
                      <img src="/images/right-arw.png" alt="Arrow" />
                    </div>
                  </div>
                </div>
                */}
                <Row
                  icon={
                    <svg
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      aria-hidden="true"
                      style={{
                        width: "24px",
                        height: "24px",
                        flexShrink: 0,
                        marginRight: "8px",
                        display: "inline-block",
                      }}
                    >
                      <defs>
                        <linearGradient id="versionDepositTheme" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stopColor="#00d07d" />
                          <stop offset="50%" stopColor="#00a863" />
                          <stop offset="100%" stopColor="#00874e" />
                        </linearGradient>
                        <clipPath id="versionGlobeClip">
                          <circle cx="12" cy="12" r="10.5" />
                        </clipPath>
                      </defs>
                      <g clipPath="url(#versionGlobeClip)">
                        <circle cx="12" cy="12" r="10.5" fill="url(#versionDepositTheme)" />
                        <path d="M1 12H23" stroke="#ffffff" strokeWidth="1.4" />
                        <path d="M2 7.2Q12 9.4 22 7.2" stroke="#ffffff" strokeWidth="1.4" fill="none" />
                        <path d="M2 16.8Q12 14.6 22 16.8" stroke="#ffffff" strokeWidth="1.4" fill="none" />
                        <path d="M12 1.2C7.2 5.2 7.2 18.8 12 22.8" stroke="#ffffff" strokeWidth="1.4" fill="none" />
                        <path d="M12 1.2C16.8 5.2 16.8 18.8 12 22.8" stroke="#ffffff" strokeWidth="1.4" fill="none" />
                      </g>
                    </svg>
                  }
                  label="Version"
                  trailing={<span style={{ margin: "10px" }}>{settings?.appVersion || ""}</span>}
                />
                <Row
                  href="/CoinSwitch.apk"
                  icon={
                    <svg
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      aria-hidden="true"
                      style={{
                        width: "24px",
                        height: "24px",
                        flexShrink: 0,
                        marginRight: "8px",
                        display: "inline-block",
                      }}
                    >
                      <defs>
                        <linearGradient id="installDepositTheme" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stopColor="#00d07d" />
                          <stop offset="50%" stopColor="#00a863" />
                          <stop offset="100%" stopColor="#00874e" />
                        </linearGradient>
                      </defs>
                      <circle cx="12" cy="12" r="10.5" fill="url(#installDepositTheme)" />
                      <path
                        d="M12 6V14.5"
                        stroke="#ffffff"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                      <path
                        d="M8.5 11L12 14.5L15.5 11"
                        stroke="#ffffff"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M6.5 14V16C6.5 17.38 7.62 18.5 9 18.5H15C16.38 18.5 17.5 17.38 17.5 16V14"
                        stroke="#ffffff"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  }
                  label="Install the official version"
                />
              </div>

              <button className="button-style logout" onClick={handleLogout}>
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                <span>Logout</span>
              </button>

            </section>
          </div>
        </div>

        {/* Contact Us / Telegram Channel Bottom Sheet Popup */}
        {contactModalOpen && (
          <div style={{ position: "fixed", inset: 0, zIndex: 9999 }}>
            {/* Backdrop */}
            <div
              onClick={() => setContactModalOpen(false)}
              style={{
                position: "fixed",
                inset: 0,
                backgroundColor: "rgba(0, 0, 0, 0.55)",
                backdropFilter: "blur(2px)",
                transition: "opacity 0.25s ease",
              }}
            />

            {/* Bottom Sheet Modal */}
            <div
              style={{
                position: "fixed",
                bottom: 0,
                left: "50%",
                transform: "translateX(-50%)",
                width: "100%",
                maxWidth: "480px",
                backgroundColor: "#ffffff",
                borderTopLeftRadius: "24px",
                borderTopRightRadius: "24px",
                boxShadow: "0 -8px 30px rgba(0, 0, 0, 0.2)",
                boxSizing: "border-box",
                overflow: "hidden",
                animation: "slideUpSupport 0.28s cubic-bezier(0.16, 1, 0.3, 1)",
              }}
            >
              {/* Header */}
              <div
                style={{
                  position: "relative",
                  padding: "20px 24px",
                  borderBottom: "1px solid #f1f5f9",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <h3
                  style={{
                    margin: 0,
                    fontSize: "17px",
                    fontWeight: "700",
                    color: "#0f172a",
                    textAlign: "center",
                    letterSpacing: "-0.2px",
                  }}
                >
                  Contact Us
                </h3>
                <button
                  type="button"
                  onClick={() => setContactModalOpen(false)}
                  aria-label="Close"
                  style={{
                    position: "absolute",
                    right: "16px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    padding: "6px",
                    color: "#475569",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    lineHeight: 1,
                  }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                  </svg>
                </button>
              </div>

              {/* Options */}
              <div style={{ padding: "16px 24px 32px 24px" }}>
                <a
                  href={settings?.businessUrl || "https://t.me/Coinswitch"}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setContactModalOpen(false)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "14px",
                    padding: "12px 14px",
                    borderRadius: "14px",
                    backgroundColor: "#f8fafc",
                    border: "1px solid #f1f5f9",
                    textDecoration: "none",
                    color: "#0f172a",
                    transition: "background-color 0.15s ease",
                  }}
                >
                  <svg width="40" height="40" viewBox="0 0 240 240" fill="none" style={{ flexShrink: 0 }}>
                    <circle cx="120" cy="120" r="120" fill="#2AABEE" />
                    <path
                      d="M54 117.5L174 68c5.6-2.5 10.5 1 8.7 9.4l-20.4 96.2c-1.5 6.9-5.7 8.5-11.4 5.3l-31.4-23.2-15.1 14.6c-1.7 1.7-3.1 3.1-6.4 3.1l2.3-32.1 58.4-52.7c2.5-2.3-.6-3.5-3.8-1.4l-72.2 45.4-31.1-9.7c-6.8-2.1-6.9-6.8 1.4-10z"
                      fill="#FFFFFF"
                    />
                  </svg>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: "16px", fontWeight: "600", color: "#0f172a" }}>Telegram</div>
                    <div style={{ fontSize: "12px", color: "#64748b" }}>Official Telegram Channel</div>
                  </div>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 18 15 12 9 6"></polyline>
                  </svg>
                </a>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
