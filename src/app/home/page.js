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
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <defs>
                        <linearGradient id="qaGrad1" x1="3" y1="2" x2="21" y2="22" gradientUnits="userSpaceOnUse">
                          <stop offset="0%" stopColor="#22e584" />
                          <stop offset="55%" stopColor="#00a859" />
                          <stop offset="100%" stopColor="#006b38" />
                        </linearGradient>
                      </defs>
                      <path d="M6 2.5H13.5L17.5 6.5V19.5C17.5 20.33 16.83 21 16 21H6C5.17 21 4.5 20.33 4.5 19.5V4C4.5 3.17 5.17 2.5 6 2.5Z" fill="url(#qaGrad1)" />
                      <path d="M13.5 2.5V6.5H17.5" fill="#ffffff" fillOpacity="0.35" />
                      <path d="M7.5 10.5H13.5M7.5 13.8H11.5" stroke="#ffffff" strokeWidth="1.7" strokeLinecap="round" />
                      <circle cx="16.5" cy="17" r="4.5" fill="url(#qaGrad1)" stroke="#ffffff" strokeWidth="1.4" />
                      <path d="M16.5 14.7V19.3M17.8 15.6C17.8 15.1 17.2 14.8 16.5 14.8C15.8 14.8 15.3 15.15 15.3 15.65C15.3 16.2 15.9 16.4 16.5 16.6C17.1 16.8 17.8 17 17.8 17.6C17.8 18.15 17.2 18.5 16.5 18.5C15.7 18.5 15.2 18.15 15.2 17.65" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" />
                    </svg>
                  </div>
                  <span className="quick-action-label">Statement</span>
                </Link>

                {/* 2. Deposit History */}
                <Link href="/deposit-history" className="quick-action-card">
                  <div className="quick-action-icon">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <defs>
                        <linearGradient id="qaGrad2" x1="4" y1="2" x2="20" y2="22" gradientUnits="userSpaceOnUse">
                          <stop offset="0%" stopColor="#22e584" />
                          <stop offset="55%" stopColor="#00a859" />
                          <stop offset="100%" stopColor="#006b38" />
                        </linearGradient>
                      </defs>
                      <path d="M6.5 2.5H14.5L18.5 6.5V20C18.5 20.83 17.83 21.5 17 21.5H6.5C5.67 21.5 5 20.83 5 20V4C5 3.17 5.67 2.5 6.5 2.5Z" fill="url(#qaGrad2)" />
                      <path d="M14.5 2.5V6.5H18.5" fill="#ffffff" fillOpacity="0.35" />
                      <path d="M9.2 6.2V10.4M10.4 7C10.4 6.55 9.9 6.3 9.2 6.3C8.55 6.3 8.1 6.6 8.1 7.05C8.1 7.55 8.65 7.75 9.2 7.95C9.8 8.15 10.4 8.35 10.4 8.9C10.4 9.4 9.85 9.7 9.2 9.7C8.5 9.7 8.05 9.4 8.05 8.95" stroke="#ffffff" strokeWidth="1.35" strokeLinecap="round" />
                      <path d="M8 12.8H15.5M8 15.6H15.5M8 18.4H13" stroke="#ffffff" strokeWidth="1.65" strokeLinecap="round" />
                    </svg>
                  </div>
                  <span className="quick-action-label">Deposit History</span>
                </Link>

                {/* 3. Exchange History */}
                <Link href="/history" className="quick-action-card">
                  <div className="quick-action-icon">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <defs>
                        <linearGradient id="qaGrad3" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
                          <stop offset="0%" stopColor="#22e584" />
                          <stop offset="55%" stopColor="#00a859" />
                          <stop offset="100%" stopColor="#006b38" />
                        </linearGradient>
                      </defs>
                      <rect x="4" y="3" width="9.5" height="12.5" rx="1.8" fill="url(#qaGrad3)" fillOpacity="0.72" />
                      <rect x="10.5" y="8.5" width="9.5" height="12.5" rx="1.8" fill="url(#qaGrad3)" />
                      <path d="M7.5 11.5H13.5M11.5 9.5L13.5 11.5L11.5 13.5" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M16.5 16H10.5M12.5 14L10.5 16L12.5 18" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                  <span className="quick-action-label">Exchange History</span>
                </Link>

                {/* 4. Bank Account */}
                <Link href="/bank" className="quick-action-card">
                  <div className="quick-action-icon">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <defs>
                        <linearGradient id="qaGrad4" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
                          <stop offset="0%" stopColor="#22e584" />
                          <stop offset="55%" stopColor="#00a859" />
                          <stop offset="100%" stopColor="#006b38" />
                        </linearGradient>
                      </defs>
                      <path d="M12 3L3 8.2V10H21V8.2L12 3Z" fill="url(#qaGrad4)" />
                      <rect x="5.2" y="11" width="2.4" height="7" rx="0.6" fill="url(#qaGrad4)" />
                      <rect x="10.8" y="11" width="2.4" height="7" rx="0.6" fill="url(#qaGrad4)" />
                      <rect x="16.4" y="11" width="2.4" height="7" rx="0.6" fill="url(#qaGrad4)" />
                      <rect x="3" y="19" width="18" height="2.4" rx="1" fill="url(#qaGrad4)" />
                    </svg>
                  </div>
                  <span className="quick-action-label">Bank Account</span>
                </Link>

                {/* 5. Rewards */}
                <Link href="/rewards" className="quick-action-card">
                  <div className="quick-action-icon">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <defs>
                        <linearGradient id="qaGrad5" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
                          <stop offset="0%" stopColor="#22e584" />
                          <stop offset="55%" stopColor="#00a859" />
                          <stop offset="100%" stopColor="#006b38" />
                        </linearGradient>
                      </defs>
                      <path d="M11 7C11 5.2 9.4 3.8 7.8 4.2C6.4 4.5 6.2 6.4 7.6 7H11ZM11 7C11 5.2 12.6 3.8 14.2 4.2C15.6 4.5 15.8 6.4 14.4 7H11Z" stroke="url(#qaGrad5)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                      <rect x="3.5" y="7" width="15" height="3.6" rx="1" fill="url(#qaGrad5)" />
                      <path d="M4.8 11.4H17.2V19.2C17.2 20.03 16.53 20.7 15.7 20.7H6.3C5.47 20.7 4.8 20.03 4.8 19.2V11.4Z" fill="url(#qaGrad5)" />
                      <path d="M11 7V20.7" stroke="#ffffff" strokeWidth="1.6" />
                      <circle cx="17" cy="17.2" r="4.3" fill="url(#qaGrad5)" stroke="#ffffff" strokeWidth="1.4" />
                      <path d="M17 15V19.4M18.2 15.8C18.2 15.35 17.65 15.1 17 15.1C16.35 15.1 15.85 15.4 15.85 15.85C15.85 16.35 16.4 16.55 17 16.75C17.6 16.95 18.2 17.15 18.2 17.7C18.2 18.2 17.65 18.55 17 18.55C16.25 18.55 15.8 18.2 15.8 17.75" stroke="#ffffff" strokeWidth="1.15" strokeLinecap="round" />
                    </svg>
                  </div>
                  <span className="quick-action-label">Rewards</span>
                </Link>

                {/* 6. Invited Friends */}
                <Link href="/invite" className="quick-action-card">
                  <div className="quick-action-icon">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <defs>
                        <linearGradient id="qaGrad6" x1="2" y1="5" x2="22" y2="20" gradientUnits="userSpaceOnUse">
                          <stop offset="0%" stopColor="#22e584" />
                          <stop offset="55%" stopColor="#00a859" />
                          <stop offset="100%" stopColor="#006b38" />
                        </linearGradient>
                      </defs>
                      <path d="M5 8V13M2.5 10.5H7.5" stroke="url(#qaGrad6)" strokeWidth="2.2" strokeLinecap="round" />
                      <circle cx="12.2" cy="8.5" r="3" fill="url(#qaGrad6)" />
                      <path d="M7.2 18.5C7.2 15.7 9.4 13.6 12.2 13.6C15 13.6 17.2 15.7 17.2 18.5V19.2H7.2V18.5Z" fill="url(#qaGrad6)" />
                      <circle cx="17.8" cy="9.5" r="2.3" fill="url(#qaGrad6)" fillOpacity="0.82" />
                      <path d="M17.5 14C19.6 14.3 21.3 16 21.3 18.5V19.2H18.2" fill="url(#qaGrad6)" fillOpacity="0.82" />
                    </svg>
                  </div>
                  <span className="quick-action-label">Invited Friends</span>
                </Link>

                {/* 7. Bonus & Commission */}
                <Link href="/bonus-commission" className="quick-action-card">
                  <div className="quick-action-icon">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <defs>
                        <linearGradient id="qaGrad7" x1="4" y1="2" x2="20" y2="22" gradientUnits="userSpaceOnUse">
                          <stop offset="0%" stopColor="#22e584" />
                          <stop offset="55%" stopColor="#00a859" />
                          <stop offset="100%" stopColor="#006b38" />
                        </linearGradient>
                      </defs>
                      <path d="M12 2.4L13.1 4.9L15.8 5.2L13.8 7L14.3 9.7L12 8.3L9.7 9.7L10.2 7L8.2 5.2L10.9 4.9L12 2.4Z" fill="url(#qaGrad7)" />
                      <path d="M5.5 12.2L12 9.5L18.5 12.2L12 14.8L5.5 12.2Z" fill="url(#qaGrad7)" fillOpacity="0.8" />
                      <path d="M6 13.2L12 15.6V21.5L6 18.9V13.2Z" fill="url(#qaGrad7)" />
                      <path d="M18 13.2L12 15.6V21.5L18 18.9V13.2Z" fill="url(#qaGrad7)" fillOpacity="0.88" />
                    </svg>
                  </div>
                  <span className="quick-action-label">Bonus & Commission</span>
                </Link>

                {/* 8. Q&A */}
                <Link href="/qa" className="quick-action-card">
                  <div className="quick-action-icon">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <defs>
                        <linearGradient id="qaGrad8" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
                          <stop offset="0%" stopColor="#22e584" />
                          <stop offset="55%" stopColor="#00a859" />
                          <stop offset="100%" stopColor="#006b38" />
                        </linearGradient>
                      </defs>
                      <path d="M4.5 4H14.5C15.6 4 16.5 4.9 16.5 6V12C16.5 13.1 15.6 14 14.5 14H8.5L5.2 16.8V14H4.5C3.4 14 2.5 13.1 2.5 12V6C2.5 4.9 3.4 4 4.5 4Z" fill="url(#qaGrad8)" />
                      <path d="M8.3 7.4C8.3 6.5 9 5.9 9.9 5.9C10.8 5.9 11.4 6.5 11.4 7.3C11.4 8.2 9.9 8.4 9.9 9.4" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
                      <circle cx="9.9" cy="11.2" r="0.85" fill="#ffffff" />
                      <path d="M11 11H19.5C20.6 11 21.5 11.9 21.5 13V17.5C21.5 18.6 20.6 19.5 19.5 19.5H18.8V21.8L16 19.5H11C9.9 19.5 9 18.6 9 17.5V13C9 11.9 9.9 11 11 11Z" fill="url(#qaGrad8)" stroke="#ffffff" strokeWidth="1.2" />
                      <circle cx="13" cy="15.3" r="0.95" fill="#ffffff" />
                      <circle cx="15.3" cy="15.3" r="0.95" fill="#ffffff" />
                      <circle cx="17.6" cy="15.3" r="0.95" fill="#ffffff" />
                    </svg>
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
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <defs>
                        <linearGradient id="qaGrad9" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
                          <stop offset="0%" stopColor="#22e584" />
                          <stop offset="55%" stopColor="#00a859" />
                          <stop offset="100%" stopColor="#006b38" />
                        </linearGradient>
                      </defs>
                      <path d="M6 10.5C6 7.2 8.7 4.5 12 4.5C15.3 4.5 18 7.2 18 10.5V13" stroke="url(#qaGrad9)" strokeWidth="1.9" strokeLinecap="round" />
                      <rect x="4.5" y="9.5" width="2.4" height="4.2" rx="1.2" fill="url(#qaGrad9)" />
                      <rect x="17.1" y="9.5" width="2.4" height="4.2" rx="1.2" fill="url(#qaGrad9)" />
                      <circle cx="12" cy="10.2" r="3.1" fill="url(#qaGrad9)" />
                      <path d="M6.8 19.2C6.8 16.5 9.1 14.5 12 14.5C14.9 14.5 17.2 16.5 17.2 19.2V20H6.8V19.2Z" fill="url(#qaGrad9)" />
                      <circle cx="17.5" cy="17.2" r="4" fill="url(#qaGrad9)" stroke="#ffffff" strokeWidth="1.3" />
                      <path d="M17.5 15.2V17.4" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
                      <circle cx="17.5" cy="19.1" r="0.8" fill="#ffffff" />
                    </svg>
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
