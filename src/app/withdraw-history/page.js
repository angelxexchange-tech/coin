"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Copy, Check } from "lucide-react";
import { WithdrawHistorySkeleton } from "../components/Skeletons";
import { handleBack } from "../lib/navigation";
import { useToast } from "../components/ToastProvider";
import { getJson } from "@/lib/apiMessages";
import { clearSession } from "@/lib/session";

const WITHDRAW_HISTORY_CSS = `
  @import url("https://fonts.googleapis.com/css2?family=Mona+Sans:ital,wght@0,200..900;1,200..900&display=swap");

  .withdraw-history-container.app-container {
    background-color: #f8f9fa;
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    max-width: 375px;
    margin: 0 auto;
    font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    position: relative;
    box-sizing: border-box;
    padding-bottom: 70px;
  }

  .withdraw-history-container * {
    font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    box-sizing: border-box;
  }

  /* Seamless white top block holding header + left-aligned tabs */
  .withdraw-history-container .top-nav-block {
    background-color: #fff;
    position: sticky;
    top: 0;
    z-index: 100;
    border-bottom: 1px solid #f2f2f2;
    width: 100%;
    max-width: 375px;
    margin: 0 auto;
  }

  .withdraw-history-container .custom-page-header {
    position: relative !important;
    display: flex !important;
    align-items: center !important;
    justify-content: space-between !important;
    height: 52px !important;
    padding: 0 16px !important;
    background-color: #ffffff !important;
    border-bottom: none !important;
    width: 100% !important;
    max-width: 375px !important;
    margin: 0 auto !important;
    box-sizing: border-box !important;
  }

  .withdraw-history-container .custom-header-back {
    width: 36px !important;
    height: 36px !important;
    display: flex !important;
    align-items: center !important;
    justify-content: flex-start !important;
    cursor: pointer !important;
    text-decoration: none !important;
    background: transparent !important;
    border: none !important;
    padding: 0 !important;
    flex-shrink: 0 !important;
    position: relative !important;
    z-index: 2 !important;
  }

  .withdraw-history-container .custom-header-back img {
    width: 18px !important;
    height: 18px !important;
    object-fit: contain !important;
    display: block !important;
  }

  .withdraw-history-container .custom-header-title {
    position: absolute !important;
    left: 0 !important;
    right: 0 !important;
    top: 0 !important;
    bottom: 0 !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    text-align: center !important;
    font-size: 17px !important;
    font-weight: 600 !important;
    color: #111111 !important;
    margin: 0 auto !important;
    padding: 0 !important;
    font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    letter-spacing: -0.2px !important;
    white-space: nowrap !important;
    pointer-events: none !important;
  }

  .withdraw-history-container .custom-header-spacer {
    width: 36px !important;
    height: 36px !important;
    flex-shrink: 0 !important;
    position: relative !important;
    z-index: 2 !important;
  }

  /* Left-aligned clean tabs matching screenshot */
  .withdraw-history-container .tabs {
    display: flex;
    align-items: center;
    background: #fff;
    padding: 0 16px 0 16px;
    gap: 28px;
  }

  .withdraw-history-container .tabs button.tab {
    border: none;
    padding: 6px 2px 8px 2px;
    background: transparent;
    cursor: pointer;
    font-weight: 700;
    font-size: 16px;
    color: #111;
    box-shadow: none;
    border-bottom: 2.5px solid transparent;
    transition: all 0.15s ease;
    font-family: "Mona Sans", sans-serif;
  }

  .withdraw-history-container .tabs button.tab.active {
    border-bottom: 2.5px solid #000;
    color: #000;
  }

  .withdraw-history-container .contentinfo {
    background: #f8f9fa;
    padding: 10px 14px 20px 14px;
    flex: 1;
  }

  .withdraw-history-container .footer {
    text-align: center;
    color: #94a3b8;
    font-size: 12px;
    margin-top: 24px;
    margin-bottom: 10px;
    font-weight: 500;
  }
`;

function formatDate(dateVal) {
  if (!dateVal) return "-";
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return "-";
  const day = d.getDate();
  const month = d.toLocaleString("en-US", { month: "short" });
  const year = d.getFullYear();
  let hours = d.getHours();
  const minutes = d.getMinutes().toString().padStart(2, "0");
  const seconds = d.getSeconds().toString().padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  hours = hours ? hours : 12;
  return `${day} ${month} ${year} ${hours}:${minutes}:${seconds} ${ampm}`;
}

function WithdrawHistoryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast() || {};
  // Withdrawals are in USDT unless the user picked PAYX, so USDT is the tab that has rows.
  // Every other screen defaults the same way.
  const initialCurrency = searchParams.get("currency") === "PAYX" ? "PAYX" : "USDT";
  const [activeTab, setActiveTab] = useState(initialCurrency);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  // A failure to load is not the same as having no withdrawals
  const [error, setError] = useState("");
  const [copiedKey, setCopiedKey] = useState(null);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopyTxid = async (text, key) => {
    if (!text) return;
    const value = String(text);
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const area = document.createElement("textarea");
        area.value = value;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        ok = document.execCommand("copy");
        area.remove();
      } catch {
        ok = false;
      }
    }
    if (!ok) {
      showToast?.("Failed to copy TXID", "error");
      return;
    }
    setCopiedKey(key);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedKey(null), 1500);
    showToast?.("TXID copied to clipboard", "success");
  };

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/login");
      return;
    }

    const fetchHistory = async () => {
      // Withdrawals only: sells to a bank account belong in Exchange history
      const result = await getJson("/api/history?type=WITHDRAW", { token, fallback: "Could not load your withdrawals" });

      if (result.status === 401 || result.status === 403) {
        clearSession();
        router.replace("/login");
        return;
      }

      if (result.ok) setHistory(result.data.history || []);
      else setError(result.error);
      setLoading(false);
    };

    fetchHistory();
  }, [router]);

  const filtered = history.filter(
    (e) => (e.currency || "USDT").toUpperCase() === activeTab.toUpperCase()
  );

  return (
    <div className="withdraw-history-container app-container page-wrappers">
      <style dangerouslySetInnerHTML={{ __html: WITHDRAW_HISTORY_CSS }} />

      {/* Top Bar matching screenshot */}
      <div className="top-nav-block">
        <header className="custom-page-header">
          <button
            type="button"
            onClick={() => handleBack(router, "/withdraw")}
            className="custom-header-back"
            aria-label="Back"
          >
            <img src="/images/back-btn.png" alt="back" />
          </button>
          <h1 className="custom-header-title">Withdraw history</h1>
          <div className="custom-header-spacer" />
        </header>

        {/* Left-aligned tabs with underline under active item */}
        <div className="tabs">
          <button
            onClick={() => setActiveTab("PAYX")}
            className={`tab ${activeTab === "PAYX" ? "active" : ""}`}
          >
            PAYX
          </button>
          <button
            onClick={() => setActiveTab("USDT")}
            className={`tab ${activeTab === "USDT" ? "active" : ""}`}
          >
            USDT
          </button>
        </div>
      </div>

      <div className="contentinfo">
        {loading ? (
          <WithdrawHistorySkeleton count={3} />
        ) : filtered.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "40px 0",
              color: error ? "#e74c3c" : "#888",
              fontSize: "14px",
            }}
          >
            {error || "No transactions found"}
          </div>
        ) : (
          filtered.map((item) => {
            const rawId = item.depositId || item.referenceId || item.txnId || (item._id ? item._id.toString() : "");
            const fullTxId = rawId || "N/A";

            const status = (item.status || "PENDING").toUpperCase();
            const isSuccess = ["SUCCESS", "APPROVED", "COMPLETED"].includes(status);
            const isFailed = ["FAILED", "REJECTED"].includes(status);
            const isReversed = status === "REVERSED";

            const statusText = isSuccess ? "FINISH" : isReversed ? "REVERSED" : isFailed ? "FAILED" : "PENDING";
            const statusBg = isSuccess ? "#00a863" : isFailed || isReversed ? "#ef4444" : "#f59e0b";

            const walletAddress = item.address || item.bankDetails?.accountNo || "";
            // The chain hash the payout was sent with; there is none until it has been sent
            const referenceNo = item.payoutRef || item.utr || item.txnId || "";
            const hasTxid = Boolean(referenceNo && referenceNo.toUpperCase() !== "PENDING");
            const itemKey = item.id || item._id || fullTxId;
            const isCopied = copiedKey === itemKey;

            return (
              <div
                key={itemKey}
                style={{
                  backgroundColor: "#ffffff",
                  borderRadius: "16px",
                  overflow: "hidden",
                  boxShadow: "0 2px 8px rgba(0, 0, 0, 0.03)",
                  border: "1px solid #e9edf5",
                  marginBottom: "12px",
                }}
              >
                {/* Card Header (Lavender / Light Blue-Gray) */}
                <div
                  style={{
                    backgroundColor: "#edf2fa",
                    padding: "10px 14px 9px 14px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "2px",
                    }}
                  >
                    <span style={{ fontSize: "11px", lineHeight: "1.3" }}>
                      <span style={{ color: "#718096", fontWeight: "500" }}>Transaction Id : </span>
                      <span style={{ color: "#1e293b", fontWeight: "600" }}>{fullTxId}</span>
                    </span>
                    <span
                      style={{
                        backgroundColor: statusBg,
                        color: "#ffffff",
                        fontSize: "9.5px",
                        fontWeight: "600",
                        padding: "2.5px 9px",
                        borderRadius: "14px",
                        letterSpacing: "0.4px",
                        textTransform: "uppercase",
                        flexShrink: 0,
                        marginLeft: "8px",
                      }}
                    >
                      {statusText}
                    </span>
                  </div>


                </div>

                {/* Card Body (White) */}
                <div style={{ padding: "8px 14px 12px 14px" }}>
                  {/* Wallet address just below transaction id, reference below that */}
                  <div style={{ marginTop: "3px", fontSize: "11px", lineHeight: "1", marginBottom: "5px" }}>
                    <span style={{ color: "#718096", fontWeight: "500", }}>Wallet details : </span>
                    <span style={{ color: "#1e293b", fontWeight: "600", wordSpacing: "10px" }} title={walletAddress}>
                      {shortenRef(walletAddress) || "—"}
                    </span>
                  </div>

                  <div
                    style={{
                      marginTop: "3px",
                      fontSize: "11px",
                      lineHeight: "1",
                      marginBottom: "10px",
                      display: "flex",
                      alignItems: "center",
                      gap: "5px",
                      flexWrap: "wrap",
                    }}
                  >
                    <span style={{ color: "#718096", fontWeight: "500" }}>Transaction I’d (TXID): </span>
                    <span style={{ color: "#1e293b", fontWeight: "600" }} title={hasTxid ? referenceNo : ""}>
                      {hasTxid ? formatTxid(referenceNo) : (status === "PENDING" ? "Request Accepted" : "—")}
                    </span>
                    {hasTxid && (
                      <button
                        type="button"
                        onClick={() => handleCopyTxid(referenceNo, itemKey)}
                        aria-label="Copy Transaction ID (TXID)"
                        title={isCopied ? "Copied" : "Copy TXID"}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: "2px",
                          margin: 0,
                          border: "none",
                          background: "transparent",
                          cursor: "pointer",
                          color: isCopied ? "#10b981" : "#64748b",
                          lineHeight: 1,
                        }}
                      >
                        {isCopied ? <Check size={12} strokeWidth={2.5} /> : <Copy size={12} strokeWidth={2} />}
                      </button>
                    )}
                  </div>
                  {/* Cream / Pale Yellow Highlight Box */}
                  <div
                    style={{
                      backgroundColor: "#fdf8e2",
                      borderRadius: "10px",
                      padding: "7px 14px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "9px",
                    }}
                  >


                    <div>
                      <div style={{ fontSize: "10px", color: "#718096", fontWeight: "500", marginBottom: "1px" }}>
                        Network
                      </div>
                      <div style={{ fontSize: "12px", fontWeight: "600", color: "#1e293b" }}>
                        {item.network || "TRC20"}
                      </div>
                    </div>

                    <div style={{ textAlign: "center" }}>
                      <div style={{ fontSize: "10px", color: "#718096", fontWeight: "500", marginBottom: "1px" }}>
                        Currency
                      </div>
                      <div style={{ fontSize: "12px", fontWeight: "600", color: "#1e293b" }}>
                        {item.currency || "USDT"}
                      </div>
                    </div>

                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: "10px", color: "#718096", fontWeight: "500", marginBottom: "1px" }}>
                        Amount
                      </div>
                      <div style={{ fontSize: "13.5px", fontWeight: "600", color: "#10b981" }}>
                        $ {item.amount}
                      </div>
                    </div>
                  </div>

                  {/* Dates Row */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div>
                      <div style={{ fontSize: "10.5px", fontWeight: "600", color: "#1e293b" }}>
                        {formatDate(item.createdAt)}
                      </div>
                      <div style={{ fontSize: "9.5px", color: "#718096", marginTop: "1px", fontWeight: "500" }}>
                        Requested Date
                      </div>
                    </div>

                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: "10.5px", fontWeight: "600", color: "#1e293b" }}>
                        {formatDate(item.reviewedAt || item.updatedAt || item.createdAt)}
                      </div>
                      <div style={{ fontSize: "9.5px", color: "#718096", marginTop: "1px", fontWeight: "500" }}>
                        Accepted Date
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}

        <p className="footer">No more data</p>
      </div>
    </div>
  );
}

const MASK_STARS = "*".repeat(8);

// Keeps only the leading and trailing characters with 8 stars in between so long values fit cleanly.
const maskMiddle = (value, head, tail, minHidden = 1) => {
  const text = String(value || "").trim();
  if (!text) return "";
  return text.length < head + tail + minHidden
    ? text
    : `${text.slice(0, head)}${MASK_STARS}${text.slice(-tail)}`;
};

// Displays 10 characters from start and end with 8 stars in between for TXIDs
const formatTxid = (value, head = 10, tail = 10) => maskMiddle(value, head, tail, 1);

// A TRC20 address or a chain hash is far too long for one line, and the middle of it carries
// no meaning to read: keep the ends, which is what people check against their wallet.
const shortenRef = (value, head = 8, tail = 8) => maskMiddle(value, head, tail, 3);

export default function WithdrawHistory() {
  return (
    <Suspense fallback={<div style={{ textAlign: "center", padding: "40px" }}>Loading...</div>}>
      <WithdrawHistoryContent />
    </Suspense>
  );
}
