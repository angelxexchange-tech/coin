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

            {/* 3 Balance Cards */}
            <section className="home-v2-stats-row">
              <Link href="/statements" className="home-v2-stat-card">
                <div className="home-v2-stat-top">
                  <span className="home-v2-stat-icon home-v2-stat-icon-wallet">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M19 7H5C3.89543 7 3 7.89543 3 9V18C3 19.1046 3.89543 20 5 20H19C20.1046 20 21 19.1046 21 18V9C21 7.89543 20.1046 7 19 7Z" fill="#00874e" />
                      <path d="M16 4H6C4.89543 4 4 4.89543 4 6V7H18V6C18 4.89543 17.1046 4 16 4Z" fill="#00d07d" />
                      <rect x="15.5" y="11.5" width="5.5" height="4" rx="2" fill="#dff9ee" />
                      <circle cx="17.5" cy="13.5" r="1" fill="#00874e" />
                    </svg>
                  </span>
                  <span className="home-v2-stat-label">
                    Available<br />Balance
                  </span>
                  <span className="home-v2-stat-chevron">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </span>
                </div>
                <div className="home-v2-stat-val">
                  ${(user?.wallet?.available || 0).toFixed(2)}
                </div>
              </Link>

              <Link href="/history" className="home-v2-stat-card">
                <div className="home-v2-stat-top">
                  <span className="home-v2-stat-icon home-v2-stat-icon-circle">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#00874e" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="9" />
                      <polyline points="12 7 12 12 15.5 14" />
                    </svg>
                  </span>
                  <span className="home-v2-stat-label">
                    Sell<br />Pending
                  </span>
                  <span className="home-v2-stat-chevron">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </span>
                </div>
                <div className="home-v2-stat-val">
                  ${(user?.wallet?.sellPending || 0).toFixed(2)}
                </div>
              </Link>

              <Link href="/deposit-history" className="home-v2-stat-card">
                <div className="home-v2-stat-top">
                  <span className="home-v2-stat-icon home-v2-stat-icon-circle">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#00874e" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 4v11" />
                      <polyline points="7.5 10.5 12 15 16.5 10.5" />
                      <path d="M5 19h14" />
                    </svg>
                  </span>
                  <span className="home-v2-stat-label">
                    Deposit<br />Pending
                  </span>
                  <span className="home-v2-stat-chevron">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </span>
                </div>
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
                        <span>Withdraw</span>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="5" y1="12" x2="19" y2="12" />
                          <polyline points="12 5 19 12 12 19" />
                        </svg>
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
                <div className="home-v2-action-art">
                  <svg width="56" height="58" viewBox="0 0 56 58" fill="none">
                    <defs>
                      <linearGradient id="exBar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#00d07d" />
                        <stop offset="100%" stopColor="#00874e" />
                      </linearGradient>
                    </defs>
                    <path d="M10 34L22 22L30 26L46 10" stroke="#00874e" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M38 10H46V18" stroke="#00874e" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                    <rect x="8" y="42" width="7" height="12" rx="2" fill="url(#exBar)" />
                    <rect x="19" y="36" width="7" height="18" rx="2" fill="url(#exBar)" />
                    <rect x="30" y="30" width="7" height="24" rx="2" fill="url(#exBar)" />
                    <rect x="41" y="21" width="7" height="33" rx="2" fill="url(#exBar)" />
                  </svg>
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
                  <img src="/image/home-gift-box.png" alt="Reward" />
                </div>
                <div className="home-v2-action-body">
                  <span className="home-v2-action-title">Rewards</span>
                  <div className="home-v2-action-value">
                    ${referralEarnings.toFixed(2)}
                  </div>
                  <Link href="/rewards" className="home-v2-pill-btn">
                    <span>Claim Reward</span>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </Link>
                </div>
              </div>
            </section>

            <section className="home-quick-actions">
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "7px",
                  marginBottom: "10px",
                  paddingLeft: "2px",
                }}
              >
                <span
                  style={{
                    width: "22px",
                    height: "22px",
                    borderRadius: "7px",
                    background: "#dff9ee",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#00874e" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="7" height="7" rx="1.5" />
                    <rect x="14" y="3" width="7" height="7" rx="1.5" />
                    <rect x="3" y="14" width="7" height="7" rx="1.5" />
                    <rect x="14" y="14" width="7" height="7" rx="1.5" />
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
                    <svg width="25" height="25" viewBox="0 0 36 36" fill="none">
                      <rect x="7" y="7" width="22" height="24" rx="4.5" fill="#00874e" />
                      <rect x="13" y="4" width="10" height="5" rx="2.5" fill="#00d07d" />
                      <rect x="12" y="15" width="12" height="2.4" rx="1.2" fill="#ffffff" />
                      <rect x="12" y="20.5" width="9" height="2.4" rx="1.2" fill="#ffffff" />
                    </svg>
                  </div>
                  <span className="quick-action-label">Statement</span>
                </Link>

                {/* 2. Deposit History */}
                <Link href="/deposit-history" className="quick-action-card">
                  <div className="quick-action-icon">
                    <svg width="25" height="25" viewBox="0 0 36 36" fill="none">
                      <rect x="6" y="5" width="19" height="24" rx="4" fill="#00874e" />
                      <rect x="10.5" y="10.5" width="10" height="2.2" rx="1.1" fill="#ffffff" />
                      <rect x="10.5" y="15.5" width="6.5" height="2.2" rx="1.1" fill="#ffffff" />
                      <circle cx="24" cy="24" r="7.5" fill="#00d07d" stroke="#ffffff" strokeWidth="1.8" />
                      <path d="M24 20.5V24.2L26.5 25.8" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                  <span className="quick-action-label">Deposit History</span>
                </Link>

                {/* 3. Exchange History */}
                <Link href="/history" className="quick-action-card">
                  <div className="quick-action-icon">
                    <svg width="25" height="25" viewBox="0 0 36 36" fill="none">
                      <rect x="6" y="5" width="19" height="24" rx="4" fill="#00874e" />
                      <rect x="10.5" y="10.5" width="10" height="2.2" rx="1.1" fill="#ffffff" />
                      <rect x="10.5" y="15.5" width="6.5" height="2.2" rx="1.1" fill="#ffffff" />
                      <circle cx="24" cy="24" r="7.5" fill="#00d07d" stroke="#ffffff" strokeWidth="1.8" />
                      <path d="M24 20.5V24.2L26.5 25.8" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                  <span className="quick-action-label">Exchange History</span>
                </Link>

                {/* 4. Bank Account */}
                <Link href="/bank" className="quick-action-card">
                  <div className="quick-action-icon">
                    <svg width="25" height="25" viewBox="0 0 36 36" fill="none">
                      <rect x="4" y="8" width="28" height="20" rx="4.5" fill="#00874e" />
                      <path d="M4 12.5C4 10.0147 6.01472 8 8.5 8H27.5C29.9853 8 32 10.0147 32 12.5V14.5H4V12.5Z" fill="#00d07d" />
                      <rect x="8.5" y="20" width="7" height="3" rx="1.5" fill="#ffffff" />
                    </svg>
                  </div>
                  <span className="quick-action-label">Bank Account</span>
                </Link>

                {/* 5. Rewards */}
                <Link href="/rewards" className="quick-action-card">
                  <div className="quick-action-icon">
                    <svg width="25" height="25" viewBox="0 0 36 36" fill="none">
                      <circle cx="22.5" cy="13" r="4.5" fill="#00d07d" />
                      <path d="M16 26.5C16 22.8 18.9 20 22.5 20C26.1 20 29 22.8 29 26.5V27.5H16V26.5Z" fill="#00d07d" />
                      <circle cx="14.5" cy="13" r="5" fill="#00874e" stroke="#ffffff" strokeWidth="1.5" />
                      <path d="M6.5 27.5C6.5 23.2 10.1 19.8 14.5 19.8C18.9 19.8 22.5 23.2 22.5 27.5V28.5H6.5V27.5Z" fill="#00874e" stroke="#ffffff" strokeWidth="1.5" />
                    </svg>
                  </div>
                  <span className="quick-action-label">Rewards</span>
                </Link>

                {/* 6. Invited Friends */}
                <Link href="/invite" className="quick-action-card">
                  <div className="quick-action-icon">
                    <svg width="25" height="25" viewBox="0 0 36 36" fill="none">
                      <rect x="9" y="5" width="18" height="16" rx="3" fill="#00d07d" />
                      <path d="M18 15.8C18 15.8 14 13.3 14 10.8C14 9.5 15 8.6 16.2 8.6C17 8.6 17.7 9.1 18 9.7C18.3 9.1 19 8.6 19.8 8.6C21 8.6 22 9.5 22 10.8C22 13.3 18 15.8 18 15.8Z" fill="#ffffff" />
                      <path d="M6 15.5L18 22.5L30 15.5V27.5C30 29.1569 28.6569 30.5 27 30.5H9C7.34315 30.5 6 29.1569 6 27.5V15.5Z" fill="#00874e" />
                    </svg>
                  </div>
                  <span className="quick-action-label">Invited Friends</span>
                </Link>

                {/* 7. Bonus & Commission */}
                <Link href="/bonus-commission" className="quick-action-card">
                  <div className="quick-action-icon">
                    <svg width="25" height="25" viewBox="0 0 36 36" fill="none">
                      <rect x="13" y="5" width="10" height="5" rx="2" fill="#00d07d" />
                      <rect x="7" y="10" width="22" height="19" rx="4.5" fill="#00874e" />
                      <circle cx="18" cy="19.5" r="5.5" fill="#00d07d" />
                      <path d="M18 16.5L18.9 18.6L21 19.5L18.9 20.4L18 22.5L17.1 20.4L15 19.5L17.1 18.6L18 16.5Z" fill="#ffffff" />
                    </svg>
                  </div>
                  <span className="quick-action-label">Bonus & Commission</span>
                </Link>

                {/* 8. Q&A */}
                <Link href="/qa" className="quick-action-card">
                  <div className="quick-action-icon">
                    <svg width="25" height="25" viewBox="0 0 36 36" fill="none">
                      <path d="M6 10C6 7.79086 7.79086 6 10 6H24C26.2091 6 28 7.79086 28 10V20C28 22.2091 26.2091 24 24 24H14L8 29V24H10C7.79086 24 6 22.2091 6 20V10Z" fill="#00874e" />
                      <rect x="10.5" y="11" width="12" height="2.2" rx="1.1" fill="#ffffff" />
                      <rect x="10.5" y="15.5" width="8" height="2.2" rx="1.1" fill="#ffffff" />
                      <circle cx="24.5" cy="23.5" r="7" fill="#00d07d" stroke="#ffffff" strokeWidth="1.8" />
                      <text x="24.5" y="27" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="800" fontFamily="sans-serif">?</text>
                    </svg>
                  </div>
                  <span className="quick-action-label">Q&A</span>
                </Link>

                {/* 9. 24*7 Support */}
                <div
                  onClick={() => setSupportModalOpen(true)}
                  className="quick-action-card"
                  style={{ cursor: "pointer" }}
                >
                  <div className="quick-action-icon">
                    <svg width="25" height="25" viewBox="0 0 36 36" fill="none">
                      <path d="M9 17C9 11.4772 13.0294 7 18 7C22.9706 7 27 11.4772 27 17" stroke="#00d07d" strokeWidth="2.8" strokeLinecap="round" />
                      <rect x="6.5" y="15" width="4" height="7" rx="2" fill="#00d07d" />
                      <rect x="25.5" y="15" width="4" height="7" rx="2" fill="#00d07d" />
                      <circle cx="18" cy="17" r="5" fill="#00874e" />
                      <path d="M9.5 29.5C9.5 25.5 13.3 22.5 18 22.5C22.7 22.5 26.5 25.5 26.5 29.5H9.5Z" fill="#00874e" />
                      <circle cx="26" cy="26.5" r="5.5" fill="#00d07d" stroke="#ffffff" strokeWidth="1.6" />
                      <path d="M24.2 26.5C24.2 27.6 25.1 28.3 26.2 28.3C27 28.3 27.6 27.9 27.8 27.2" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                  </div>
                  <span className="quick-action-label">24*7 Support</span>
                </div>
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



