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
            />{" "}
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
                <Row
                  icon="/images/s-icon3n.png"
                  label="Version"
                  trailing={<span style={{ margin: "10px" }}>{settings?.appVersion || ""}</span>}
                />
                <Row href="/CoinSwitch.apk" icon="/images/s-icon4n.png" label="Install the official version" />
              </div>

              <button className="button-style logout" onClick={handleLogout}>
                Logout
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
