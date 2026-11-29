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
                /></Link>
            </div>
          </header>
          <div className="page-wrapper page-wrapper-ex">
            <section className="section-1">
              <div className="userpro">
                <div className="pic">
                  <img src="image/user-pic1.png" />
                </div>
                <h3>+91 {user?.mobile ? maskMobile(user.mobile) : "**********"}</h3>
              </div>

              {user ? (
                <div className="tab-inl">
                  <div className="bx">
                    <p>Available <br /> Balance</p>
                    <h3>{(user?.wallet?.available || 0).toFixed(2)}</h3>
                  </div>
                  <div className="bx">
                    <p>Sell <br /> Pending </p>
                    <h3>{(user?.wallet?.sellPending || 0).toFixed(2)}</h3>
                  </div>
                  <div className="bx">
                    <p>Deposit <br /> Pending </p>
                    <h3>{(user?.wallet?.depositPending || 0).toFixed(2)}</h3>
                  </div>
                </div>
              ) : null}
            </section>

            <section className="section-2a">
              <div className="inside">
                <div className="top">
                  <div className="lefts">
                    <div className="lf">
                      <img src="images/payx.jpg" />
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
                      <button className="btn">Withdraw</button>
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

            <section className="section-3">
              <div className="inside">
                <div className="lefts">
                  <p className="ttl">Exchange</p>
                  <p>
                    <b>${(user?.wallet?.withdrawn || 0).toFixed(2)}</b>
                  </p>
                </div>
                <div className="mid">
                  <p className="ttl">
                    Reward <img src="image/xicon1.png" />
                  </p>
                  <p>
                    <b>{referralEarnings.toFixed(2)}</b>
                  </p>
                </div>
                <div className="rights">
                  <Link href="#"><button className="btn">Details</button></Link>
                  <p>{today}</p>
                </div>
              </div>
            </section>

            <section className="home-quick-actions">
              <div className="home-quick-grid">
                {/* 1. Statement */}
                <Link href="/statements" className="quick-action-card">
                  <div className="quick-action-icon">
                    <img src="/image/ref-icon3.png" alt="Statement" />
                  </div>
                  <span className="quick-action-label">Statement</span>
                </Link>

                {/* 2. Deposit History */}
                <Link href="/deposit-history" className="quick-action-card">
                  <div className="quick-action-icon">
                    <img src="/image/ref-icon2.png" alt="Deposit History" />
                  </div>
                  <span className="quick-action-label">Deposit History</span>
                </Link>

                {/* 3. Exchange History */}
                <Link href="/history" className="quick-action-card">
                  <div className="quick-action-icon">
                    <img src="/image/ref-icon2.png" alt="Exchange History" />
                  </div>
                  <span className="quick-action-label">Exchange History</span>
                </Link>

                {/* 4. Bank Account */}
                <Link href="/bank" className="quick-action-card">
                  <div className="quick-action-icon">
                    <img src="/image/ref-icon4.png" alt="Bank Account" />
                  </div>
                  <span className="quick-action-label">Bank Account</span>
                </Link>

                {/* 5. Rewards */}
                <Link href="/rewards" className="quick-action-card">
                  <div className="quick-action-icon">
                    <img src="/image/ref-icon1.png" alt="Rewards" />
                  </div>
                  <span className="quick-action-label">Rewards</span>
                </Link>

                {/* 6. Invited Friends */}
                <Link href="/invite" className="quick-action-card">
                  <div className="quick-action-icon">
                    <img src="/image/ref-icon5.png" alt="Invited Friends" />
                  </div>
                  <span className="quick-action-label">Invited Friends</span>
                </Link>

                {/* 7. Bonus & Commission */}
                <Link href="/bonus-commission" className="quick-action-card">
                  <div className="quick-action-icon">
                    <img src="/image/ref-icon-bonus.svg" alt="Bonus & Commission" />
                  </div>
                  <span className="quick-action-label">Bonus & Commission</span>
                </Link>

                {/* 8. Q&A */}
                <Link href="/qa" className="quick-action-card">
                  <div className="quick-action-icon">
                    <img src="/image/ref-icon-qa.svg" alt="Q&A" />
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
                    <img src="/image/ref-icon6.png" alt="24/7 Support" />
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



