"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { useToast } from '@/app/components/ToastProvider';
import { useConfirm } from '@/app/components/ConfirmProvider';
import { BankCardSkeleton } from '../components/Skeletons';
import { handleBack } from '../lib/navigation';
import { getJson, postJson, deleteJson } from "@/lib/apiMessages";

const formatAccountNo = (acc) => {
  if (!acc) return "•••• •••• •••• ••••";
  const clean = String(acc).trim().replace(/\s+/g, "");
  return clean.replace(/(.{4})/g, "$1 ").trim();
};

const formatCardDate = (dateVal) => {
  if (!dateVal) return "10/28/2026, 11:19:06 AM";
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return "10/28/2026, 11:19:06 AM";
  const month = (d.getMonth() + 1).toString().padStart(2, "0");
  const day = d.getDate().toString().padStart(2, "0");
  const year = d.getFullYear();
  let hours = d.getHours();
  const minutes = d.getMinutes().toString().padStart(2, "0");
  const seconds = d.getSeconds().toString().padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  hours = hours ? hours : 12;
  return `${month}/${day}/${year}, ${hours}:${minutes}:${seconds} ${ampm}`;
};

export default function BankPage() {
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [selectedBankId, setSelectedBankId] = useState(null);
  const router = useRouter();
  const { showToast } = useToast();
  const { confirm } = useConfirm();

  useEffect(() => {
    if (typeof window !== "undefined") {
      const storedBank = localStorage.getItem("selectedBank");
      if (storedBank) {
        try {
          setSelectedBankId(JSON.parse(storedBank).id);
        } catch {
          localStorage.removeItem("selectedBank");
        }
      }
    }
  }, []);

  useEffect(() => {
    const fetchBanks = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        setMessage("You must be logged in.");
        setLoading(false);
        return;
      }

      const result = await getJson("/api/bank-card", { token, fallback: "Failed to fetch bank accounts" });

      if (result.ok) {
        const banks = result.data.banks || [];
        setBanks(banks);
        const saved = banks.find((b) => b.isSelected);
        if (saved) setSelectedBankId(saved.id);
      } else {
        setMessage(result.error);
      }
      setLoading(false);
    };

    fetchBanks();
  }, []);

  const handleSelectBank = async (bank) => {
    setSelectedBankId(bank.id);
    localStorage.setItem("selectedBank", JSON.stringify(bank));

    // Saving the choice on the server is a convenience: the exchange page sends the bank with
    // the request anyway, so a failure here must not stop the user from going on to sell.
    const saved = await postJson(
      "/api/select-bank",
      { bankId: bank.id },
      { token: localStorage.getItem("token"), fallback: "Could not save your choice" }
    );
    if (!saved.ok) showToast(`${saved.error} Your selection applies to this sale only.`, "error");

    router.push("/exchange");
  };

  const handleDeleteBank = async (id) => {
    const token = localStorage.getItem("token");
    if (!token) {
      showToast("You must be logged in.", "error");
      return;
    }

    // confirm deletion with modal
    const confirmed = await confirm("Are you sure you want to delete this bank account?");
    if (!confirmed) return;

    const result = await deleteJson("/api/bank-card", { id }, { token, fallback: "Failed to delete bank account" });

    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }

    setBanks(banks.filter((bank) => bank.id !== id));

    if (selectedBankId === id) {
      localStorage.removeItem("selectedBank");
      setSelectedBankId(null);
    }

    showToast("Bank account deleted.", "success");
  };

  // ✅ Inline style objects
  const styles = {
    bankList: {
      marginTop: "10px",
    },
    bankCard: {
      position: "relative",
      background: "#fff",
      border: "1px solid #ddd",
      borderRadius: "6px",
      padding: "10px",
      marginBottom: "10px",
      textAlign: "left",
      cursor: "pointer",
      transition: "border 0.2s, background 0.2s",
      fontSize: "12px",
      color: "#333",
    },
    bankCardSelected: {
      border: "1px solid #333",
      background: "#fff",
    },
    paragraph: {
      margin: "4px 0",
    },
    hr: {
      margin: "8px 0px",
      borderTop: ".1px solid gray-50",
    },
    deleteBtn: {
      position: "absolute",
      bottom: "0px",
      right: "10px",
      background: "transparent",
      border: "none",
      cursor: "pointer",
      color: "gray",
    },
  };

  return (
    <div>
      <main>
        <div className="page-wrappers no-empty-page deposit-amount-page add-bank-page" style={{ height: '100vh' }}>
          <header className="header">
            <div className="brdc">
              <div
                className="back-btn"
                onClick={() => handleBack(router, "/home")}
                style={{ cursor: "pointer", display: "flex", alignItems: "center" }}
              >
                <img src="/images/back-btn.png" alt="back" style={{ width: "20px", height: "auto", display: "block" }} />
              </div>
              <h3>Bank Account</h3>
            </div>

          </header>


          <div className="page-wrapper page-wrapper-ex">
            <section className="section-1 text-center">
              <div className="add-bank">
                <Link href="/bind-bank-card" className="button-style">
                  <img src="/images/addicon.png" alt="Add Bank" className="icon" /> Add bank account
                </Link>
              </div>
              {loading ? (
                <BankCardSkeleton count={1} />
              ) : message ? (
                <p style={{ color: "red", marginTop: "10px" }}>{message}</p>
              ) : banks.length === 0 ? (
                <p style={{ padding: "10px 0 0 0 " }}>No bank accounts added yet.</p>
              ) : (
                <div style={styles.bankList}>
                  {banks.map((bank) => (
                    <div
                      key={bank.id}
                      onClick={() => handleSelectBank(bank)}
                      style={{
                        position: "relative",
                        backgroundColor: "#ffffff",
                        border: selectedBankId === bank.id ? "2px solid #00a884" : "1.5px solid #00c49f",
                        borderRadius: "16px",
                        padding: "10px 12px 9px 12px",
                        marginBottom: "10px",
                        textAlign: "left",
                        cursor: "pointer",
                        boxShadow: selectedBankId === bank.id
                          ? "0 8px 24px rgba(0, 168, 132, 0.2)"
                          : "0 6px 18px rgba(0, 196, 159, 0.12)",
                        overflow: "hidden",
                        boxSizing: "border-box",
                        transition: "all 0.2s ease",
                      }}
                    >
                      {/* Right Side Abstract Emerald Wave + Bank Keyhole Emblem SVG Background */}
                      <svg
                        viewBox="0 0 360 220"
                        fill="none"
                        preserveAspectRatio="xMidYMid slice"
                        xmlns="http://www.w3.org/2000/svg"
                        style={{
                          position: "absolute",
                          right: 0,
                          top: 0,
                          width: "65%",
                          height: "100%",
                          pointerEvents: "none",
                          zIndex: 1,
                        }}
                      >
                        {/* Soft wavy mint ribbon */}
                        <path
                          d="M10 50C60 90 120 160 240 130C300 115 330 60 360 40V0H0C5 18 8 32 10 50Z"
                          fill="url(#cardMint1)"
                          opacity="0.35"
                        />
                        <path
                          d="M30 220C90 170 170 120 290 140C330 145 350 170 360 180V220H30Z"
                          fill="url(#cardMint2)"
                          opacity="0.25"
                        />

                        {/* Big Emerald Curved Block */}
                        <path
                          d="M130 0C100 70 120 150 230 220H360V0H130Z"
                          fill="url(#cardEmerald)"
                        />

                        {/* Translucent Glassmorphism Circle */}
                        <circle cx="280" cy="110" r="70" fill="white" fillOpacity="0.22" />

                        {/* Bank Keyhole Watermark Emblem */}
                        <circle cx="280" cy="105" r="30" fill="#008a6e" />
                        <rect x="274" y="105" width="12" height="48" fill="#008a6e" />

                        {/* Dot Pattern - Top */}
                        <g fill="#94a3b8" opacity="0.35">
                          <circle cx="90" cy="18" r="1.5" />
                          <circle cx="102" cy="18" r="1.5" />
                          <circle cx="114" cy="18" r="1.5" />
                          <circle cx="126" cy="18" r="1.5" />
                          <circle cx="90" cy="28" r="1.5" />
                          <circle cx="102" cy="28" r="1.5" />
                          <circle cx="114" cy="28" r="1.5" />
                          <circle cx="126" cy="28" r="1.5" />
                        </g>

                        {/* Dot Pattern - Bottom Right */}
                        <g fill="#a7f3d0" opacity="0.6">
                          <circle cx="230" cy="175" r="1.5" />
                          <circle cx="242" cy="175" r="1.5" />
                          <circle cx="254" cy="175" r="1.5" />
                          <circle cx="266" cy="175" r="1.5" />
                          <circle cx="230" cy="185" r="1.5" />
                          <circle cx="242" cy="185" r="1.5" />
                          <circle cx="254" cy="185" r="1.5" />
                          <circle cx="266" cy="185" r="1.5" />
                        </g>

                        <defs>
                          <linearGradient id="cardEmerald" x1="130" y1="0" x2="360" y2="220" gradientUnits="userSpaceOnUse">
                            <stop stopColor="#00C49F" />
                            <stop offset="0.5" stopColor="#00A884" />
                            <stop offset="1" stopColor="#007a63" />
                          </linearGradient>
                          <linearGradient id="cardMint1" x1="0" y1="0" x2="360" y2="120" gradientUnits="userSpaceOnUse">
                            <stop stopColor="#D1FAE5" />
                            <stop offset="1" stopColor="#6EE7B7" />
                          </linearGradient>
                          <linearGradient id="cardMint2" x1="30" y1="220" x2="360" y2="140" gradientUnits="userSpaceOnUse">
                            <stop stopColor="#A7F3D0" />
                            <stop offset="1" stopColor="#10B981" />
                          </linearGradient>
                        </defs>
                      </svg>

                      {/* Card Foreground Content */}
                      <div style={{ position: "relative", zIndex: 2 }}>
                        {/* Top Row: Gold EMV Chip + Contactless waves (Left) & CoinSwitch Logo + Delete (Right) */}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            {/* Realistic Metallic Gold EMV Chip */}
                            <div
                              style={{
                                width: "30px",
                                height: "22px",
                                borderRadius: "4px",
                                background: "linear-gradient(135deg, #f5d77f 0%, #e6be57 40%, #c4962c 70%, #996e19 100%)",
                                border: "1px solid #996e19",
                                position: "relative",
                                boxShadow: "inset 0 1px 2px rgba(255, 255, 255, 0.4), 0 1px 3px rgba(0,0,0,0.15)",
                                overflow: "hidden",
                                flexShrink: 0,
                              }}
                            >
                              <div style={{ position: "absolute", top: "7px", left: 0, right: 0, height: "1px", background: "rgba(110, 75, 10, 0.5)" }} />
                              <div style={{ position: "absolute", top: "14px", left: 0, right: 0, height: "1px", background: "rgba(110, 75, 10, 0.5)" }} />
                              <div style={{ position: "absolute", top: 0, bottom: 0, left: "10px", width: "1px", background: "rgba(110, 75, 10, 0.5)" }} />
                              <div style={{ position: "absolute", top: 0, bottom: 0, right: "10px", width: "1px", background: "rgba(110, 75, 10, 0.5)" }} />
                              <div
                                style={{
                                  position: "absolute",
                                  top: "7px",
                                  left: "11px",
                                  width: "9px",
                                  height: "7px",
                                  border: "1px solid rgba(110, 75, 10, 0.6)",
                                  borderRadius: "2px",
                                }}
                              />
                            </div>

                            {/* Contactless Wifi Icon */}
                            <svg width="14" height="16" viewBox="0 0 18 22" fill="none" style={{ flexShrink: 0 }}>
                              <path d="M4 14.5C5.5 12.5 5.5 9.5 4 7.5" stroke="#00A884" strokeWidth="2.2" strokeLinecap="round" />
                              <path d="M8.5 17.5C11.5 14 11.5 8 8.5 4.5" stroke="#00A884" strokeWidth="2.2" strokeLinecap="round" />
                              <path d="M13 20.5C17.5 15.5 17.5 6.5 13 1.5" stroke="#00A884" strokeWidth="2.2" strokeLinecap="round" />
                            </svg>
                          </div>

                          {/* Top Right: Logo on top + Active Indicator + Delete */}
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            {selectedBankId === bank.id && (
                              <span
                                style={{
                                  backgroundColor: "rgba(255, 255, 255, 0.95)",
                                  color: "#008a6e",
                                  fontSize: "9.5px",
                                  fontWeight: "700",
                                  padding: "2px 7px",
                                  borderRadius: "10px",
                                  border: "1px solid #a7f3d0",
                                  letterSpacing: "0.3px",
                                }}
                              >
                                ✓ ACTIVE
                              </span>
                            )}

                            {/* CoinSwitch Logo on Top of Card */}
                            <div
                              style={{
                                backgroundColor: "rgba(255, 255, 255, 0.95)",
                                padding: "3px 6px",
                                borderRadius: "5px",
                                display: "flex",
                                alignItems: "center",
                                boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
                              }}
                            >
                              <img
                                src="/images/coinswitch_black.svg"
                                alt="CoinSwitch"
                                style={{ height: "12px", objectFit: "contain" }}
                              />
                            </div>

                            {/* Delete Button */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteBank(bank.id);
                              }}
                              title="Delete bank account"
                              style={{
                                background: "rgba(255, 255, 255, 0.9)",
                                border: "1px solid #e2e8f0",
                                borderRadius: "50%",
                                width: "22px",
                                height: "22px",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor: "pointer",
                                color: "#64748b",
                                padding: 0,
                                flexShrink: 0,
                              }}
                              onMouseEnter={(e) => (e.currentTarget.style.color = "#ef4444")}
                              onMouseLeave={(e) => (e.currentTarget.style.color = "#64748b")}
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                        </div>

                        {/* Account Number Section */}
                        <div style={{ marginBottom: "8px" }}>
                          <div
                            style={{
                              fontSize: "9px",
                              fontWeight: "600",
                              color: "#64748b",
                              letterSpacing: "1px",
                              marginBottom: "2px",
                            }}
                          >
                            ACCOUNT NO.
                          </div>
                          <div
                            style={{
                              fontSize: "15px",
                              fontWeight: "700",
                              color: "#0f172a",
                              letterSpacing: "1.2px",
                              fontFamily: "'Courier New', Courier, monospace",
                            }}
                          >
                            {formatAccountNo(bank.accountNo)}
                          </div>
                        </div>

                        {/* 3 Information Rows with Teal Icons & Vertical Dividers */}
                        <div style={{ display: "flex", flexDirection: "column", gap: "3px", maxWidth: "78%" }}>
                          {/* Row 1: Bank Name & Payee */}
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              fontSize: "11px",
                              color: "#1e293b",
                              fontWeight: "600",
                              borderBottom: "1px solid #f1f5f9",
                              paddingBottom: "2px",
                            }}
                          >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#00A884" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                              <path d="M3 21h18M3 10h18M5 10v11M9 10v11M15 10v11M19 10v11M12 2l10 5H2l10-5z" />
                            </svg>
                            <span style={{ color: "#cbd5e1", margin: "0 6px 0 5px", fontWeight: "300" }}>|</span>
                            <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {bank.bankName || "Bank"} {bank.payeeName ? `(${bank.payeeName})` : ""}
                            </span>
                          </div>

                          {/* Row 2: IFSC Code */}
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              fontSize: "11px",
                              color: "#1e293b",
                              fontWeight: "600",
                              borderBottom: "1px solid #f1f5f9",
                              paddingBottom: "2px",
                            }}
                          >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#00A884" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                              <rect x="3" y="3" width="7" height="7" rx="1.5" />
                              <rect x="14" y="3" width="7" height="7" rx="1.5" />
                              <rect x="3" y="14" width="7" height="7" rx="1.5" />
                              <rect x="14" y="14" width="3" height="3" />
                              <rect x="18" y="18" width="3" height="3" />
                            </svg>
                            <span style={{ color: "#cbd5e1", margin: "0 6px 0 5px", fontWeight: "300" }}>|</span>
                            <span style={{ letterSpacing: "0.5px" }}>{bank.ifsc || "—"}</span>
                          </div>

                          {/* Row 3: Created At Date & Time */}
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              fontSize: "10px",
                              color: "#475569",
                              fontWeight: "500",
                            }}
                          >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#00A884" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                              <rect x="3" y="4" width="18" height="18" rx="3" />
                              <line x1="16" y1="2" x2="16" y2="6" />
                              <line x1="8" y1="2" x2="8" y2="6" />
                              <line x1="3" y1="10" x2="21" y2="10" />
                              <circle cx="16" cy="16" r="3.5" fill="#ffffff" stroke="#00A884" strokeWidth="1.5" />
                              <polyline points="16 14.5 16 16 17 16" stroke="#00A884" strokeWidth="1.5" />
                            </svg>
                            <span style={{ color: "#cbd5e1", margin: "0 6px 0 5px", fontWeight: "300" }}>|</span>
                            <span>{formatCardDate(bank.createdAt)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

              )}
            </section>

          </div>
        </div>
      </main>
    </div>
  );
}

