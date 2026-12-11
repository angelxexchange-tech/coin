"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import useSettings from "../components/useSettings";
import { HomeSkeleton } from "../components/Skeletons";
import { getJson } from "@/lib/apiMessages";
import { clearSession } from "@/lib/session";

const maskMobile = (mobile) => {
  if (!mobile) return "**********";
  const digits = String(mobile).replace(/\D/g, "").slice(-10);
  if (digits.length >= 5) {
    return `${digits.slice(0, 3)}****${digits.slice(-3)}`;
  }
  return mobile;
};

export default function HomePage() {
  const router = useRouter();
  const settings = useSettings();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [today, setToday] = useState("");
  const [referralEarnings, setReferralEarnings] = useState(0);
  const [supportModalOpen, setSupportModalOpen] = useState(false);

  useEffect(() => {
    const now = new Date();
    const options = { day: "numeric", month: "long" };
    setToday(now.toLocaleDateString("en-GB", options));
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      setLoading(false);
      return;
    }

    const fetchUser = async () => {
      const me = await getJson("/api/auth/me", { token });
      // Only a rejection ends the session: a timeout leaves the token valid
      if (me.status === 401) {
        clearSession();
        setLoading(false);
        return;
      }
      if (me.ok) setUser(me.data.user);

      // "Reward" shows the user's total referral commission
      const ref = await getJson("/api/referral/my-code", { token });
      if (ref.ok) setReferralEarnings(ref.data.totalEarnings || 0);

      setLoading(false)
    };

    fetchUser();
  }, [router]);

  if (loading) {
    return <HomeSkeleton />;
  }

  return (
    <div>
      <main>
        <div className="page-wrappers page-wrapper-ex home-wrappers fullheight">
          <header className="header" style={{ position: "relative" }}>
            <div className="left"></div>
            <div className="right">
              <Link className='setting' href="/setting">
                <Image
                  src="/image/settings.png"
                  alt="setting"
                  width={24}
                  height={24}
                  priority
                />
              </Link>
            </div>
          </header>
          <div className="page-wrapper page-wrapper-ex">
            <section className="section-1">
              <div className="userpro">
                <div className="pic">
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: "3px",
                      borderRadius: "50%",
                      background: "#ffffff",
                      border: "3px solid #00a863",
                      boxShadow: "0 4px 14px rgba(0, 168, 99, 0.25)",
                    }}
                  >
                    <img
                      src="/image/user-pic1.png"
                      alt="User Avatar"
                      style={{ borderRadius: "50%", display: "block" }}
                    />
                  </div>
                </div>
                <h3 style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                  <span>+91 {user?.mobile ? maskMobile(user.mobile) : "**********"}</span>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-label="Verified">
                    <path
                      d="M12 1.8L14.6 3.5L17.7 3.2L18.9 6.1L21.6 7.6L21.1 10.7L22.6 13.4L20.5 15.7L20.3 18.8L17.3 19.6L15.4 22.1L12.4 21.1L9.4 22.1L7.5 19.6L4.5 18.8L4.3 15.7L2.2 13.4L3.7 10.7L3.2 7.6L5.9 6.1L7.1 3.2L10.2 3.5L12 1.8Z"
                      fill="#00a863"
                    />
                    <polyline
                      points="8.5 12.2 11 14.7 16 9.5"
                      stroke="#ffffff"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </h3>
              </div>
            </section>

            {/* 3 Balance Cards (Unified Card) */}
            <section className="home-v2-stats-row">
              <Link href="/statements" className="home-v2-stat-card">
                <span className="home-v2-stat-icon">
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <defs>
                      <linearGradient id="statWalletGrad" x1="3" y1="6" x2="20" y2="21" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#22e584" />
                        <stop offset="55%" stopColor="#00a859" />
                        <stop offset="100%" stopColor="#006b38" />
                      </linearGradient>
                    </defs>
                    {/* Hollow tilted bill flap on top */}
                    <path
                      d="M5.5 7.5L15.8 3.7C16.7 3.35 17.7 4 17.7 4.95V7.5"
                      stroke="#00b35c"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path d="M9.5 7.5L16.2 5.2" stroke="#22e584" strokeWidth="1.3" strokeLinecap="round" />
                    {/* Glossy wallet body */}
                    <rect x="3" y="7.5" width="16.8" height="13" rx="3" fill="url(#statWalletGrad)" />
                    {/* Subtle top gloss */}
                    <path d="M4.5 9.2H18" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="1.2" strokeLinecap="round" />
                    {/* Clasp tab */}
                    <rect x="14.2" y="11.8" width="6.8" height="4.4" rx="2.2" fill="#008c47" stroke="#ffffff" strokeWidth="1.1" />
                    <circle cx="16.4" cy="14" r="1.05" fill="#ffffff" />
                  </svg>
                </span>
                <span className="home-v2-stat-label">
                  Available<br />Balance
                </span>
                <div className="home-v2-stat-val">
                  ${(user?.wallet?.available || 0).toFixed(2)}
                </div>
              </Link>

              <Link href="/history" className="home-v2-stat-card">
                <span className="home-v2-stat-icon">
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <defs>
                      <linearGradient id="statPendingClockGrad" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#22e584" />
                        <stop offset="55%" stopColor="#00a859" />
                        <stop offset="100%" stopColor="#006b38" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M11.5 20C6.8 20 3 16.2 3 11.5C3 6.8 6.8 3 11.5 3C16.2 3 20 6.8 20 11.5C20 12.6 19.78 13.65 19.38 14.6"
                      stroke="url(#statPendingClockGrad)"
                      strokeWidth="2.1"
                      strokeLinecap="round"
                    />
                    <path d="M11.5 3V4.6M3 11.5H4.6M18.4 11.5H20" stroke="url(#statPendingClockGrad)" strokeWidth="1.9" strokeLinecap="round" />
                    <path d="M11.5 7.2V11.5H8.2" stroke="url(#statPendingClockGrad)" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="17" cy="17.2" r="4.6" fill="url(#statPendingClockGrad)" />
                    <path d="M17 15V17.4" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
                    <circle cx="17" cy="19.3" r="0.9" fill="#ffffff" />
                  </svg>
                </span>
                <span className="home-v2-stat-label">
                  Sell<br />Pending
                </span>
                <div className="home-v2-stat-val">
                 ${(user?.wallet?.sellPending || 0).toFixed(2)}
                </div>
              </Link>

              <Link href="/deposit-history" className="home-v2-stat-card">
                <span className="home-v2-stat-icon">
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <defs>
                      <linearGradient id="statDepGrad" x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#22e584" />
                        <stop offset="55%" stopColor="#00a859" />
                        <stop offset="100%" stopColor="#006b38" />
                      </linearGradient>
                    </defs>
                    <path d="M12 3.5V14.2" stroke="url(#statDepGrad)" strokeWidth="2.9" strokeLinecap="round" />
                    <path d="M7.6 10.2L12 14.7L16.4 10.2" stroke="url(#statDepGrad)" strokeWidth="2.9" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M4.8 14.8C4.8 18.3 7.8 20.5 12 20.5C16.2 20.5 19.2 18.3 19.2 14.8" stroke="url(#statDepGrad)" strokeWidth="2.9" strokeLinecap="round" />
                  </svg>
                </span>
                <span className="home-v2-stat-label">
                  Deposit<br />Pending
                </span>
                <div className="home-v2-stat-val">
                 ${(user?.wallet?.depositPending || 0).toFixed(2)}
                </div>
              </Link>
            </section>

            <section className="section-2a" style={{ marginBottom: "10px" }}>
              <div className="inside">
                <div className="top">
                  <div className="lefts">
                    <div className="lf">
                      <img src="/images/payx.jpg" alt="PAYX" />
                    </div>
                    <div className="rf">
                      <p className="ttl">
                        <b>{(user?.wallet?.available || 0).toFixed(2)} PAYX</b>
                      </p>
                      <p>
                        <span>1 PAYX = 0.0010750 USDT </span><img src="/images/ques.png" className="inq" alt="ques" />
                      </p>
                    </div>
                  </div>
                  <Link href="/withdraw">
                    <div className="rights">
                      <button className="btn" style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 3v12" />
                          <polyline points="7 10 12 15 17 10" />
                          <path d="M4 20h16" />
                        </svg>
                        <span>Withdraw</span>
                      </button>
                    </div>
                  </Link>
                </div>
                <div className="btm">
                  {user ? null : (
                    <Link href="/login">
                      <button className="btn">Sign Up / Login</button>
                    </Link>
                  )}
                </div>
              </div>
            </section>

            {/* Exchange & Reward Cards */}
            <section className="home-v2-bottom-grid">
              <div className="home-v2-action-card">
                <div className="home-v2-action-art home-v2-exchange-art">
                  <img src="/image/exact_icons/exchange_chart_art.png" alt="Exchange" />
                </div>
                <div className="home-v2-action-body">
                  <span className="home-v2-action-title">Exchange</span>
                  <div className="home-v2-action-value">
                    ${(user?.wallet?.withdrawn || 0).toFixed(2)}
                  </div>
                  <Link href="/exchange" className="home-v2-pill-btn">
                    <span>Exchange
                      Now</span>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </Link>
                </div>
              </div>

              <div className="home-v2-action-card">
                <div className="home-v2-action-art home-v2-gift-art">
                  <img src="/image/exact_icons/invite_gift_art.png" alt="Reward" />
                </div>
                <div className="home-v2-action-body">
                  <span className="home-v2-action-title">Rewards</span>
                  <div className="home-v2-action-value">
                    ${referralEarnings.toFixed(2)}
                  </div>
                  <Link href="/rewards" className="home-v2-pill-btn">
                    <span>Claim Rewards</span>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </Link>
                </div>
              </div>
            </section>

            <section className="home-quick-actions">
              <div className="home-quick-title">
                <span className="home-quick-title-icon" aria-hidden="true">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="9" y1="3" x2="7" y2="21" />
                    <line x1="17" y1="3" x2="15" y2="21" />
                    <line x1="4" y1="9" x2="20" y2="9" />
                    <line x1="3" y1="15" x2="19" y2="15" />
                  </svg>
                </span>
                <h4
                  style={{
                    margin: 0,
                    fontSize: "14px",
                    fontWeight: "600",
                    color: "#0f172a",
                    letterSpacing: "-0.2px",
                  }}
                >
                  Quick Access
                </h4>
              </div>
              <div className="home-quick-grid">
                {/* 1. Statement */}
                <Link href="/statements" className="quick-action-card">
                  <div className="quick-action-icon">
                    <img src="/images/quick-access/statement.png" alt="" aria-hidden="true" />
                  </div>
                  <span className="quick-action-label">Statement</span>
                </Link>

                {/* 2. Deposit History */}
                <Link href="/deposit-history" className="quick-action-card">
                  <div className="quick-action-icon">
                    <img src="/images/quick-access/deposit-history.png" alt="" aria-hidden="true" />
                  </div>
                  <span className="quick-action-label">Deposit History</span>
                </Link>

                {/* 3. Exchange History */}
                <Link href="/history" className="quick-action-card">
                  <div className="quick-action-icon">
                    <img src="/images/quick-access/exchange-history.png" alt="" aria-hidden="true" />
                  </div>
                  <span className="quick-action-label">Exchange History</span>
                </Link>

                {/* 4. Bank Account */}
                <Link href="/bank" className="quick-action-card">
                  <div className="quick-action-icon">
                    <img src="/images/quick-access/bank-account.png" alt="" aria-hidden="true" />
                  </div>
                  <span className="quick-action-label">Bank Account</span>
                </Link>

                {/* 5. Rewards */}
                <Link href="/rewards" className="quick-action-card">
                  <div className="quick-action-icon">
                    <img src="/images/quick-access/rewards.png" alt="" aria-hidden="true" />
                  </div>
                  <span className="quick-action-label">Rewards</span>
                </Link>

                {/* 6. Invited Friends */}
                <Link href="/invite" className="quick-action-card">
                  <div className="quick-action-icon">
                    <img src="/images/quick-access/invited-friends.png" alt="" aria-hidden="true" />
                  </div>
                  <span className="quick-action-label">Invited Friends</span>
                </Link>

                {/* 7. Bonus & Commission */}
                <Link href="/bonus-commission" className="quick-action-card">
                  <div className="quick-action-icon">
                    <img src="/images/quick-access/bonus-commission.png" alt="" aria-hidden="true" />
                  </div>
                  <span className="quick-action-label">Bonus & Commission</span>
                </Link>

                {/* 8. Q&A */}
                <Link href="/qa" className="quick-action-card">
                  <div className="quick-action-icon">
                    <img src="/images/quick-access/qa.png" alt="" aria-hidden="true" />
                  </div>
                  <span className="quick-action-label">Q&A</span>
                </Link>

                {/* 9. 24*7 Support */}
                <button
                  type="button"
                  onClick={() => setSupportModalOpen(true)}
                  className="quick-action-card"
                >
                  <div className="quick-action-icon">
                    <img src="/images/quick-access/support.png" alt="" aria-hidden="true" />
                  </div>
                  <span className="quick-action-label">24*7 Support</span>
                </button>
              </div>
            </section>
          </div>
        </div>

        {/* 24*7 Support Bottom Sheet Popup */}
        {supportModalOpen && (
          <div style={{ position: "fixed", inset: 0, zIndex: 9999 }}>
            {/* Backdrop */}
            <div
              onClick={() => setSupportModalOpen(false)}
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
                  24*7 Support
                </h3>
                <button
                  type="button"
                  onClick={(e) => {
                    if (!settings?.supportUrl) {
                      e.preventDefault();
                      alert("Chat support is currently offline or link is being configured.");
                    } else {
                      setSupportModalOpen(false);
                    }
                  }}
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
                  href={settings?.supportUrl || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (!settings?.supportUrl) {
                      e.preventDefault();
                      alert("Chat support is currently offline or link is being configured.");
                    } else {
                      setSupportModalOpen(false);
                    }
                  }}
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
                  <div
                    style={{
                      width: "40px",
                      height: "40px",
                      borderRadius: "50%",
                      backgroundColor: "#10a992",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                    </svg>
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: "16px", fontWeight: "600", color: "#0f172a" }}>Live Chat</div>
                    <div style={{ fontSize: "12px", color: "#64748b" }}>24/7 Customer Support Chat</div>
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
