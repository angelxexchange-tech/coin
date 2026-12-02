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
                  {(user?.wallet?.available || 0).toFixed(2)}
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
                  {(user?.wallet?.sellPending || 0).toFixed(2)}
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
                  {(user?.wallet?.depositPending || 0).toFixed(2)}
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
                    <svg width="26" height="26" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                      {/* Back page */}
                      <rect x="4" y="2.5" width="19" height="26.5" rx="2.2" fill="#00d07d" />
                      {/* Front page body */}
                      <path
                        d="M9 6.5C9 5.67 9.67 5 10.5 5H26.5V9.2C26.5 10.2 27.3 11 28.3 11H32V31.5C32 32.33 31.33 33 30.5 33H10.5C9.67 33 9 32.33 9 31.5V6.5Z"
                        fill="#00874e"
                        stroke="#ffffff"
                        strokeWidth="1.4"
                      />
                      {/* Folded top-right corner */}
                      <path d="M27.8 5.2L32 9.4H28.3C28 9.4 27.8 9.2 27.8 8.9V5.2Z" fill="#00d07d" />
                      {/* Dollar sign */}
                      <path
                        d="M14.2 8.2V14.2M15.8 9.5C15.8 8.8 15.1 8.4 14.2 8.4C13.3 8.4 12.6 8.8 12.6 9.5C12.6 10.2 13.3 10.6 14.2 10.9C15.1 11.2 15.8 11.6 15.8 12.3C15.8 13 15.1 13.4 14.2 13.4C13.3 13.4 12.6 13 12.6 12.3"
                        stroke="#ffffff"
                        strokeWidth="1.3"
                        strokeLinecap="round"
                      />
                      {/* Text lines */}
                      <rect x="18.2" y="11.5" width="10" height="1.4" rx="0.7" fill="#ffffff" />
                      <rect x="12" y="15.2" width="10.5" height="1.4" rx="0.7" fill="#ffffff" />
                      <rect x="24.2" y="15.2" width="4" height="1.4" rx="0.7" fill="#ffffff" />
                      <rect x="12" y="18.2" width="5.5" height="1.4" rx="0.7" fill="#ffffff" />
                      <rect x="19.2" y="18.2" width="9" height="1.4" rx="0.7" fill="#ffffff" />
                      {/* Table grid */}
                      <rect x="12" y="21.5" width="16.2" height="8.8" rx="1.4" stroke="#ffffff" strokeWidth="1.3" />
                      <line x1="17.4" y1="21.5" x2="17.4" y2="30.3" stroke="#ffffff" strokeWidth="1.1" />
                      <line x1="22.8" y1="21.5" x2="22.8" y2="30.3" stroke="#ffffff" strokeWidth="1.1" />
                      <line x1="12" y1="24.4" x2="28.2" y2="24.4" stroke="#ffffff" strokeWidth="1.1" />
                      <line x1="12" y1="27.3" x2="28.2" y2="27.3" stroke="#ffffff" strokeWidth="1.1" />
                    </svg>
                  </div>
                  <span className="quick-action-label">Statement</span>
                </Link>

                {/* 2. Deposit History */}
                <Link href="/deposit-history" className="quick-action-card">
                  <div className="quick-action-icon">
                    <svg width="26" height="26" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                      {/* Folded top-left corner */}
                      <path d="M4.5 13H12.2C13.2 13 14 12.2 14 11.2V3.5L4.5 13Z" fill="#00d07d" />
                      {/* Document body */}
                      <path
                        d="M15.6 3.5H24C25.66 3.5 27 4.84 27 6.5V29.5C27 31.16 25.66 32.5 24 32.5H7.5C5.84 32.5 4.5 31.16 4.5 29.5V14.6H12.8C14.35 14.6 15.6 13.35 15.6 11.8V3.5Z"
                        fill="#00874e"
                      />
                      {/* Document text lines */}
                      <rect x="7.5" y="17.5" width="9" height="1.7" rx="0.85" fill="#ffffff" />
                      <rect x="7.5" y="20.6" width="9" height="1.7" rx="0.85" fill="#ffffff" />
                      <rect x="7.5" y="23.7" width="16" height="1.7" rx="0.85" fill="#ffffff" />
                      <rect x="7.5" y="26.8" width="16" height="1.7" rx="0.85" fill="#ffffff" />
                      <rect x="7.5" y="29.7" width="12.5" height="1.7" rx="0.85" fill="#ffffff" />
                      <circle cx="22.8" cy="30.55" r="0.9" fill="#ffffff" />
                      {/* Overlapping middle-right clock badge */}
                      <circle cx="26.5" cy="14.5" r="7" fill="#00d07d" stroke="#ffffff" strokeWidth="2.2" />
                      <path d="M26.5 10.8V14.7L29 16.8" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                  <span className="quick-action-label">Deposit History</span>
                </Link>

                {/* 3. Exchange History */}
                <Link href="/history" className="quick-action-card">
                  <div className="quick-action-icon">
                    <svg width="26" height="26" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                      {/* Tilted back banknote */}
                      <path d="M4.5 11.5L26 5.2L28.5 13L7 19.2L4.5 11.5Z" fill="#00d07d" />
                      {/* Front banknote */}
                      <rect x="6.5" y="10" width="24" height="14" rx="1.6" fill="#00874e" stroke="#ffffff" strokeWidth="1.2" />
                      <rect x="9.5" y="12.5" width="18" height="9" rx="2.5" stroke="#ffffff" strokeWidth="1.1" />
                      <circle cx="18.5" cy="17" r="2.6" stroke="#ffffff" strokeWidth="1.2" />
                      {/* Dollar coin & stack (bottom-left) */}
                      <circle cx="10.2" cy="22.8" r="5.6" fill="#00874e" stroke="#ffffff" strokeWidth="1.3" />
                      <path
                        d="M10.2 19.6V26M11.7 21C11.7 20.3 11 19.9 10.2 19.9C9.4 19.9 8.7 20.3 8.7 21C8.7 21.7 9.4 22 10.2 22.3C11 22.6 11.7 22.9 11.7 23.6C11.7 24.3 11 24.7 10.2 24.7C9.4 24.7 8.7 24.3 8.7 23.6"
                        stroke="#ffffff"
                        strokeWidth="1.3"
                        strokeLinecap="round"
                      />
                      <rect x="5" y="29.4" width="10.4" height="1.7" rx="0.85" fill="#00d07d" />
                      <rect x="5" y="32" width="10.4" height="1.7" rx="0.85" fill="#00874e" />
                      {/* Up & down exchange arrows (bottom-right) */}
                      <path
                        d="M22.2 31.8V21.5M22.2 21.5L19 24.7M22.2 21.5L25.4 24.7"
                        stroke="#ffffff"
                        strokeWidth="4.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M22.2 31.8V21.5M22.2 21.5L19 24.7M22.2 21.5L25.4 24.7"
                        stroke="#00d07d"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M29.8 21.5V31.8M29.8 31.8L26.6 28.6M29.8 31.8L33 28.6"
                        stroke="#ffffff"
                        strokeWidth="4.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M29.8 21.5V31.8M29.8 31.8L26.6 28.6M29.8 31.8L33 28.6"
                        stroke="#00874e"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                  <span className="quick-action-label">Exchange History</span>
                </Link>

                {/* 4. Bank Account */}
                <Link href="/bank" className="quick-action-card">
                  <div className="quick-action-icon">
                    <svg width="26" height="26" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                      <path d="M18 4L4.5 11.2V13.2H31.5V11.2L18 4Z" fill="#00874e" />
                      <circle cx="18" cy="9.2" r="1.9" fill="#ffffff" />
                      <rect x="6" y="14.2" width="24" height="2" rx="0.6" fill="#00d07d" />
                      <rect x="7.8" y="17.2" width="3.4" height="10" rx="0.5" fill="#00874e" />
                      <rect x="13.4" y="17.2" width="3.4" height="10" rx="0.5" fill="#00874e" />
                      <rect x="19.2" y="17.2" width="3.4" height="10" rx="0.5" fill="#00874e" />
                      <rect x="24.8" y="17.2" width="3.4" height="10" rx="0.5" fill="#00874e" />
                      <rect x="6" y="28.2" width="24" height="1.8" rx="0.5" fill="#00d07d" />
                      <rect x="4.5" y="30.8" width="27" height="2.4" rx="0.6" fill="#00874e" />
                    </svg>
                  </div>
                  <span className="quick-action-label">Bank Account</span>
                </Link>

                {/* 5. Rewards */}
                <Link href="/rewards" className="quick-action-card">
                  <div className="quick-action-icon">
                    <svg width="26" height="26" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                      {/* Bow loops */}
                      <path
                        d="M18 11.5C14.5 11.5 11.5 9.8 11.5 7.5C11.5 5.6 13.1 4.5 14.8 4.8C16.6 5.1 17.5 7.7 18 11.5Z"
                        stroke="#00d07d"
                        strokeWidth="2.4"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M18 11.5C21.5 11.5 24.5 9.8 24.5 7.5C24.5 5.6 22.9 4.5 21.2 4.8C19.4 5.1 18.5 7.7 18 11.5Z"
                        stroke="#00d07d"
                        strokeWidth="2.4"
                        strokeLinejoin="round"
                      />
                      {/* Lid left & right */}
                      <path d="M6 15.8C6 14.25 7.25 13 8.8 13H14.5V19H8.8C7.25 19 6 17.75 6 16.2V15.8Z" fill="#00874e" />
                      <path d="M21.5 13H27.2C28.75 13 30 14.25 30 15.8V16.2C30 17.75 28.75 19 27.2 19H21.5V13Z" fill="#00874e" />
                      {/* Lid center ribbon */}
                      <rect x="16" y="13" width="4" height="6" fill="#00d07d" />
                      {/* Box bottom left & right */}
                      <path d="M7.5 20.8H14.5V31.5H11.5C9.29 31.5 7.5 29.71 7.5 27.5V20.8Z" fill="#00874e" />
                      <path d="M21.5 20.8H28.5V27.5C28.5 29.71 26.71 31.5 24.5 31.5H21.5V20.8Z" fill="#00874e" />
                      {/* Box bottom center ribbon */}
                      <rect x="16" y="20.8" width="4" height="10.7" fill="#00d07d" />
                    </svg>
                  </div>
                  <span className="quick-action-label">Rewards</span>
                </Link>

                {/* 6. Invited Friends */}
                <Link href="/invite" className="quick-action-card">
                  <div className="quick-action-icon">
                    <svg width="26" height="26" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                      {/* Second friend (background right) */}
                      <path
                        d="M18.5 11.5L20 13.5L21 12L22.5 13.5H26C27.9 13.5 29.5 15.1 29.5 17V18.5C29.5 21.3 27.2 23.5 24.4 23.5C21.6 23.5 19.3 21.3 19.3 18.5V16.2L18.5 11.5Z"
                        fill="#00d07d"
                      />
                      <path
                        d="M17.5 30.5C17.5 26.8 20.4 24.2 24.4 24.2C28.4 24.2 31.2 26.8 31.2 30.5H17.5Z"
                        fill="#00d07d"
                      />
                      {/* Primary friend (foreground left) */}
                      <path
                        d="M6.5 6.8L8.8 9L10 7.2L11.8 9H15.8C18 9 19.8 10.8 19.8 13V15.2C19.8 18.7 17 21.5 13.5 21.5C10 21.5 7.2 18.7 7.2 15.2V12L6.5 6.8Z"
                        fill="#00874e"
                        stroke="#ffffff"
                        strokeWidth="1.2"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M4.2 31.5C4.2 26.5 8.1 22.8 13.5 22.8C18.9 22.8 22.8 26.5 22.8 31.5H4.2Z"
                        fill="#00874e"
                        stroke="#ffffff"
                        strokeWidth="1.2"
                        strokeLinejoin="round"
                      />
                      {/* Left-pointing arrow */}
                      <circle cx="29.5" cy="20.5" r="5" fill="#ffffff" />
                      <path
                        d="M33.2 20.5H26.4M26.4 20.5L29.2 17.7M26.4 20.5L29.2 23.3"
                        stroke="#00874e"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                  <span className="quick-action-label">Invited Friends</span>
                </Link>

                {/* 7. Bonus & Commission */}
                <Link href="/bonus-commission" className="quick-action-card">
                  <div className="quick-action-icon">
                    <svg width="26" height="26" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                      {/* Star coin (top-left) */}
                      <circle cx="14.5" cy="9.5" r="6.2" fill="#00d07d" stroke="#ffffff" strokeWidth="1.2" />
                      <path
                        d="M14.5 5.8L15.6 8.1L18.1 8.4L16.3 10.2L16.7 12.7L14.5 11.5L12.3 12.7L12.7 10.2L10.9 8.4L13.4 8.1L14.5 5.8Z"
                        stroke="#ffffff"
                        strokeWidth="1.3"
                        strokeLinejoin="round"
                      />
                      {/* Dollar coin (top-right) */}
                      <circle cx="25" cy="11.2" r="4.6" fill="#00874e" stroke="#ffffff" strokeWidth="1.2" />
                      <path
                        d="M25 8.6V13.8M26.2 9.7C26.2 9.1 25.65 8.8 25 8.8C24.35 8.8 23.8 9.1 23.8 9.7C23.8 10.3 24.35 10.6 25 10.8C25.65 11 26.2 11.3 26.2 11.9C26.2 12.5 25.65 12.8 25 12.8C24.35 12.8 23.8 12.5 23.8 11.9"
                        stroke="#ffffff"
                        strokeWidth="1.2"
                        strokeLinecap="round"
                      />
                      {/* Wallet body */}
                      <rect x="8.5" y="16.2" width="18" height="10.2" rx="2.2" fill="#00874e" />
                      <rect x="20" y="19.5" width="7.2" height="3.6" rx="1.8" fill="#00d07d" stroke="#ffffff" strokeWidth="1.1" />
                      {/* Hand holding wallet */}
                      <path
                        d="M7 27.6C7 26.4 8.2 25.7 9.4 26.2L15.2 28.6H26.5C28.2 28.6 29.5 29.7 29.5 31.1V32H14.2C12.8 32 11.4 31.5 10.3 30.6L7.5 28.5C7.18 28.25 7 27.93 7 27.6Z"
                        fill="#00d07d"
                        stroke="#ffffff"
                        strokeWidth="1.1"
                      />
                    </svg>
                  </div>
                  <span className="quick-action-label">Bonus & Commission</span>
                </Link>

                {/* 8. Q&A */}
                <Link href="/qa" className="quick-action-card">
                  <div className="quick-action-icon">
                    <svg width="26" height="26" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                      <path
                        d="M5 9.5C5 6.46243 7.46243 4 10.5 4H21.5C24.5376 4 27 6.46243 27 9.5V20.5C27 23.5376 24.5376 26 21.5 26H16.8C16.2 28.4 13.8 29.8 11.4 28.8C10.5 28.4 9.8 27.6 9.5 26.6V26H10.5C7.46243 26 5 23.5376 5 20.5V9.5Z"
                        fill="#00874e"
                      />
                      <path
                        d="M12.8 11.4C12.8 9.6 14.2 8.4 16.1 8.4C18 8.4 19.4 9.5 19.4 11.2C19.4 12.6 18.4 13.3 17.2 14C16.5 14.4 16.1 14.9 16.1 15.8V16.4"
                        stroke="#ffffff"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                      />
                      <circle cx="16.1" cy="20.2" r="1.4" fill="#ffffff" />
                      <path
                        d="M18.5 19.5C18.5 17.2909 20.2909 15.5 22.5 15.5H28.5C30.7091 15.5 32.5 17.2909 32.5 19.5V24.5C32.5 26.7091 30.7091 28.5 28.5 28.5H27.8C27.5 30.2 26 31.3 24.4 30.8C23.5 30.5 22.9 29.8 22.6 28.8V28.5H22.5C20.2909 28.5 18.5 26.7091 18.5 24.5V19.5Z"
                        fill="#00d07d"
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                      <rect x="22" y="19.6" width="7" height="2.2" rx="1.1" fill="#ffffff" />
                      <rect x="22" y="23.4" width="7" height="2.2" rx="1.1" fill="#ffffff" />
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
                    <svg width="26" height="26" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                      {/* Left background agent */}
                      <path d="M4.2 17.5C4.2 14.5 6.3 12.2 8.8 12.2C11.3 12.2 13.4 14.5 13.4 17.5" stroke="#00d07d" strokeWidth="1.7" strokeLinecap="round" />
                      <rect x="3" y="16.5" width="2.2" height="3.8" rx="1" fill="#00d07d" />
                      <circle cx="8.8" cy="18.2" r="3.4" fill="#00d07d" />
                      <path d="M2.5 29C2.5 25.6 5.2 23.6 8.8 23.6C10.8 23.6 12.5 24.2 13.7 25.3V29H2.5Z" fill="#00d07d" />
                      {/* Right background agent */}
                      <path d="M22.6 17.5C22.6 14.5 24.7 12.2 27.2 12.2C29.7 12.2 31.8 14.5 31.8 17.5" stroke="#00d07d" strokeWidth="1.7" strokeLinecap="round" />
                      <rect x="30.8" y="16.5" width="2.2" height="3.8" rx="1" fill="#00d07d" />
                      <circle cx="27.2" cy="18.2" r="3.4" fill="#00d07d" />
                      <path d="M22.3 25.3C23.5 24.2 25.2 23.6 27.2 23.6C30.8 23.6 33.5 25.6 33.5 29H22.3V25.3Z" fill="#00d07d" />
                      {/* Center foreground agent */}
                      <path d="M12.2 13.8C12.2 9.4 14.8 6.2 18 6.2C21.2 6.2 23.8 9.4 23.8 13.8" stroke="#00874e" strokeWidth="2.2" strokeLinecap="round" />
                      <rect x="10.4" y="12.2" width="3" height="5.2" rx="1.4" fill="#00874e" />
                      <rect x="22.6" y="12.2" width="3" height="5.2" rx="1.4" fill="#00874e" />
                      <circle cx="18" cy="14.5" r="5" fill="#00874e" stroke="#ffffff" strokeWidth="1.3" />
                      <path d="M18 19.2C20.2 19.2 22 18 22.8 16.4" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
                      <circle cx="18" cy="19.2" r="1.1" fill="#ffffff" />
                      <path
                        d="M8.5 31.5C8.5 26.2 12.5 22.5 18 22.5C23.5 22.5 27.5 26.2 27.5 31.5H8.5Z"
                        fill="#00874e"
                        stroke="#ffffff"
                        strokeWidth="1.5"
                        strokeLinejoin="round"
                      />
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



