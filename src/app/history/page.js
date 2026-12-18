"use client";
import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { handleBack } from "../lib/navigation";
import { HistoryCardSkeleton } from "../components/Skeletons";
import { getJson } from "@/lib/apiMessages";
import { clearSession } from "@/lib/session";
import { paymentMethodOf } from "@/lib/transactionChannel";

const formatWithdrawTxId = (tx) => {
  const raw = (tx?.depositId || tx?.txnId || tx?._id?.toString() || "").trim();
  if (/^S(ELL)?\d{14,}$/i.test(raw)) {
    return raw.toUpperCase();
  }
  const d = tx?.createdAt ? new Date(tx.createdAt) : new Date();
  const yy = d.getFullYear().toString().slice(-2);
  const mm = (d.getMonth() + 1).toString().padStart(2, "0");
  const dd = d.getDate().toString().padStart(2, "0");
  const hh = d.getHours().toString();
  const min = d.getMinutes().toString().padStart(2, "0");
  const ss = d.getSeconds().toString().padStart(2, "0");
  const timePrefix = `${yy}${mm}${dd}${hh}${min}${ss}`;

  let hash = 5381;
  for (let i = 0; i < raw.length; i++) {
    hash = ((hash << 5) + hash) ^ raw.charCodeAt(i);
  }
  const hashPart = Math.abs(hash).toString().padStart(8, "2").slice(-8);
  return `S${timePrefix}${hashPart}`;
};

const formatExactDate = (dateVal) => {
  if (!dateVal) return "30 Oct 2026 9:37:39 AM";
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return "30 Oct 2026 9:37:39 AM";
  const day = d.getDate();
  const month = d.toLocaleString("en-GB", { month: "short" });
  const year = d.getFullYear();
  let hours = d.getHours();
  const minutes = d.getMinutes().toString().padStart(2, "0");
  const seconds = d.getSeconds().toString().padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  hours = hours ? hours : 12;
  return `${day} ${month} ${year} ${hours}:${minutes}:${seconds} ${ampm}`;
};

export default function ExchangeHistoryPage() {
  const router = useRouter();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  // A failure to load is not the same as having no history, and must not read as "none"
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showFilterBar, setShowFilterBar] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/login");
      return;
    }

    const fetchHistory = async () => {
      const result = await getJson("/api/history?type=SELL", { token, fallback: "Could not load your history" });

      if (result.ok) {
        // Sells only. The API already excludes crypto withdrawals, which have their own
        // screen; `kind` is what the request is to the user, not how it is stored.
        setHistory((result.data.history || []).filter(
          (tx) => (tx.kind || tx.type)?.toUpperCase() === "SELL"
        ));
      } else if (result.status === 401 || result.status === 403) {
        // Only an actual rejection ends the session; a timeout left the token perfectly valid
        clearSession();
        router.push("/login");
        return;
      } else {
        setError(result.error);
      }
      setLoading(false);
    };

    fetchHistory();
  }, [router]);

  const formatDate = (dateVal) => {
    if (!dateVal) return "—";
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return "—";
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
  };

  const filteredHistory = useMemo(() => {
    return history.filter((tx) => {
      const status = (tx.status || "PENDING").toUpperCase();
      if (statusFilter !== "ALL") {
        if (statusFilter === "PENDING" && !["PENDING", "PROCESSING"].includes(status)) return false;
        if (statusFilter === "SUCCESS" && !["SUCCESS", "APPROVED"].includes(status)) return false;
        if (statusFilter === "FAILED" && !["FAILED", "REJECTED"].includes(status)) return false;
      }

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      const rawId = (tx.depositId || tx.txnId || tx._id || "").toString().toLowerCase();
      const formattedId = formatWithdrawTxId(tx).toLowerCase();
      const bankName = (tx.bankDetails?.bankName || "").toLowerCase();
      const ifsc = (tx.bankDetails?.ifsc || "").toLowerCase();
      const acNo = (tx.bankDetails?.accountNo || tx.bankDetails?.accountNumber || tx.address || "").toLowerCase();
      const network = (tx.network || "IMPS").toLowerCase();
      const paymentMode = (paymentMethodOf(tx, "IMPS") || "").toLowerCase();
      const currency = (tx.currency || "USDT").toLowerCase();
      const amount = (tx.inrAmount || tx.amount || "").toString().toLowerCase();
      const ref = (tx.description || tx.txnId || "").toString().toLowerCase();
      return (
        rawId.includes(q) || formattedId.includes(q) || bankName.includes(q) || ifsc.includes(q) || acNo.includes(q) ||
        network.includes(q) ||
        paymentMode.includes(q) ||
        currency.includes(q) ||
        amount.includes(q) ||
        ref.includes(q)
      );
    });
  }, [history, searchQuery, statusFilter]);

  return (
    <div style={{ backgroundColor: "#f4f6fa", minHeight: "100vh" }}>
      <main>
        <div
          className="page-wrappers no-empty-page"
          style={{
            maxWidth: "375px",
            width: "100%",
            margin: "0 auto",
            minHeight: "100vh",
            backgroundColor: "#f4f6fa",
            boxSizing: "border-box",
            position: "relative",
          }}
        >
          {/* Header */}
          <header
            className="header"
            style={{
              backgroundColor: "#fff",
              borderBottom: "1px solid #edf2f7",
              padding: "0 14px",
              height: "52px",
              display: "flex",
              alignItems: "center",
              boxSizing: "border-box",
            }}
          >
            <div className="brdc" style={{ display: "flex", alignItems: "center", width: "100%", padding: 0 }}>
              <div
                className="back-btn"
                onClick={() => handleBack(router, "/exchange")}
                style={{ cursor: "pointer", display: "flex", alignItems: "center" }}
              >
                <img src="/images/back-btn.png" alt="Back" style={{ width: "20px" }} />
              </div>
              <h3 style={{ margin: 0, fontSize: "17px", fontWeight: "700", color: "#1e293b" }}>Exchange History</h3>
            </div>
          </header>

          <div style={{ paddingTop: "62px", paddingBottom: "75px", paddingLeft: "12px", paddingRight: "12px", boxSizing: "border-box" }}>
            {/* Search & Filter Bar */}
            <div style={{ display: "flex", alignItems: "center", gap: "9px", marginBottom: "12px" }}>
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  backgroundColor: "#ffffff",
                  borderRadius: "9999px",
                  padding: "6px 12px",
                  border: "1px solid #e2e8f0",
                  boxShadow: "0 1px 3px rgba(0,0,0,0.02)",
                  height: "36px",
                  boxSizing: "border-box",
                }}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ marginRight: "7px", flexShrink: 0 }}
                >
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <input
                  type="text"
                  placeholder="Search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    border: "none",
                    outline: "none",
                    width: "100%",
                    fontSize: "13px",
                    color: "#1e293b",
                    backgroundColor: "transparent",
                    fontFamily: "inherit",
                  }}
                />
                <div
                  onClick={() => setSearchQuery("")}
                  style={{
                    width: "18px",
                    height: "18px",
                    borderRadius: "50%",
                    backgroundColor: "#00a863",
                    color: "#ffffff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    fontSize: "12px",
                    fontWeight: "700",
                    marginLeft: "6px",
                    flexShrink: 0,
                    lineHeight: 1,
                  }}
                  title="Clear"
                >
                  ×
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowFilterBar(!showFilterBar)}
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "50%",
                  backgroundColor: "#ffffff",
                  border: showFilterBar ? "1.5px solid #00a863" : "1px solid #e2e8f0",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  boxShadow: "0 1px 3px rgba(0,0,0,0.02)",
                  flexShrink: 0,
                }}
                title="Filter status"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#00a863"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
                </svg>
              </button>
            </div>

            {/* Filter Pills if Filter Bar Toggled */}
            {showFilterBar && (
              <div
                style={{
                  display: "flex",
                  gap: "7px",
                  marginBottom: "12px",
                  overflowX: "auto",
                  paddingBottom: "4px",
                }}
              >
                {[
                  { label: "All", value: "ALL" },
                  { label: "Pending", value: "PENDING" },
                  { label: "Finish", value: "SUCCESS" },
                  { label: "Failed", value: "FAILED" },
                ].map((tab) => (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setStatusFilter(tab.value)}
                    style={{
                      padding: "4px 12px",
                      borderRadius: "16px",
                      fontSize: "11px",
                      fontWeight: "600",
                      border: "none",
                      cursor: "pointer",
                      backgroundColor: statusFilter === tab.value ? "#00a863" : "#e2e8f0",
                      color: statusFilter === tab.value ? "#ffffff" : "#475569",
                      transition: "all 0.2s ease",
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            {/* List Content */}
            <section style={{ padding: 0 }}>
              {loading ? (
                <HistoryCardSkeleton count={3} />
              ) : filteredHistory.length === 0 ? (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    paddingTop: "60px",
                    color: "#64748b",
                  }}
                >
                  <img src="/images/empty.jpg" alt="No History" width="110" style={{ borderRadius: "8px" }} />
                  <p style={{ marginTop: "12px", fontSize: "13px", color: error ? "#e74c3c" : undefined }}>
                    {error || (searchQuery ? "No matching records found" : "No exchange history found")}
                  </p>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {filteredHistory.map((tx) => {
                    const fullTxId = formatWithdrawTxId(tx);
                    const bankName = (tx.bankDetails?.bankName || tx.bankName || "PUNJAB NATIONAL BANK").toUpperCase();
                    const acNo = tx.bankDetails?.accountNo || tx.bankDetails?.accountNumber || tx.address || "71871700252329";
                    const ifsc = (tx.bankDetails?.ifsc || "PUNB0MBGB06").toUpperCase();
                    const paymentMode = paymentMethodOf(tx, "IMPS");

                    const status = (tx.status || "PENDING").toUpperCase();
                    const isSuccess = ["SUCCESS", "APPROVED", "PAID"].includes(status);
                    const isFailed = ["FAILED", "REJECTED"].includes(status);

                    const statusText = isSuccess ? "FINISH" : isFailed ? "FAILED" : "PENDING";
                    const statusBg = isSuccess ? "#00a863" : isFailed ? "#ef4444" : "#e28a30";

                    // The stored reference often already carries a "UTR" prefix; the label says
                    // "Reference No", so show the number on its own
                    const rawRef = tx.utr || tx.description || (status === "PENDING" ? "Request Accepted" : (tx.txnId || status));
                    const refNo = String(rawRef).replace(/^\s*UTR[\s:#-]*/i, "").trim() || rawRef;

                    const amountVal = tx.inrAmount ? Math.round(tx.inrAmount) : (tx.amount ? Math.round(tx.amount * (tx.rate || 1)) : 2150);

                    const createdAtVal = tx.createdAt ? new Date(tx.createdAt) : new Date();
                    const acceptedDateVal = tx.updatedAt && new Date(tx.updatedAt).getTime() > createdAtVal.getTime()
                      ? tx.updatedAt
                      : new Date(createdAtVal.getTime() + 2000);

                    return (
                      <div
                        key={tx._id || fullTxId}
                        style={{
                          backgroundColor: "#ffffff",
                          borderRadius: "16px",
                          overflow: "hidden",
                          boxShadow: "0 2px 8px rgba(0, 0, 0, 0.04)",
                          border: "1px solid #e2e8f0",
                        }}
                      >
                          {/* Card Header (Light Slate Gray-Blue matching image) */}
                          <div
                            style={{
                              backgroundColor: "#dbe2ea",
                              padding: "10px 14px 10px 14px",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "flex-start",
                            }}
                          >
                            <div>
                              <div
                                style={{
                                  fontSize: "13.5px",
                                  fontWeight: "700",
                                  color: "#1e293b",
                                  letterSpacing: "-0.2px",
                                  marginBottom: "2px",
                                }}
                              >
                                {bankName}
                              </div>
                              <div style={{ fontSize: "12px", color: "#64748b", fontWeight: "500" }}>
                                Ac No : <span style={{ color: "#1e293b", fontWeight: "600" }}>{acNo}</span>
                              </div>
                            </div>

                            <span
                              style={{
                                backgroundColor: statusBg,
                                color: "#ffffff",
                                fontSize: "10px",
                                fontWeight: "700",
                                padding: "3px 11px",
                                borderRadius: "12px",
                                letterSpacing: "0.5px",
                                textTransform: "uppercase",
                                flexShrink: 0,
                              }}
                            >
                              {statusText}
                            </span>
                          </div>

                          {/* Card Body (White) */}
                          <div style={{ padding: "12px 14px 6px 14px" }}>
                            <div style={{ fontSize: "12px", marginBottom: "6px", lineHeight: "1.4" }}>
                              <span style={{ color: "#64748b", fontWeight: "500" }}>Transaction Id : </span>
                              <span style={{ color: "#1e293b", fontWeight: "600" }}>{fullTxId}</span>
                            </div>

                            <div style={{ fontSize: "12px", marginBottom: "6px", lineHeight: "1.4" }}>
                              <span style={{ color: "#64748b", fontWeight: "500" }}>Reference No : </span>
                              <span style={{ color: "#1e293b", fontWeight: "600" }}>{refNo}</span>
                            </div>

                            {/* Cream / Pale Yellow Highlight Box */}
                            <div
                              style={{
                                backgroundColor: "#faedd0",
                                borderRadius: "8px",
                                padding: "9px 14px",
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                margin: "6px 0 10px 0",
                              }}
                            >
                              <div>
                                <div style={{ fontSize: "11px", color: "#555", fontWeight: "500", marginBottom: "2px" }}>
                                  IFSC Code
                                </div>
                                <div style={{ fontSize: "13px", fontWeight: "700", color: "#1e293b" }}>
                                  {ifsc}
                                </div>
                              </div>

                              <div style={{ textAlign: "center" }}>
                                <div style={{ fontSize: "11px", color: "#555", fontWeight: "500", marginBottom: "2px" }}>
                                  Payment Mode
                                </div>
                                <div style={{ fontSize: "13px", fontWeight: "700", color: "#1e293b" }}>
                                  {paymentMode}
                                </div>
                              </div>

                              <div style={{ textAlign: "right" }}>
                                <div style={{ fontSize: "11px", color: "#555", fontWeight: "500", marginBottom: "2px" }}>
                                  Amount
                                </div>
                                <div style={{ fontSize: "16px", fontWeight: "700", color: "#00874e" }}>
                                  ₹ {amountVal}
                                </div>
                              </div>
                            </div>

                            {/* Dates Row */}
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", paddingBottom: "6px" }}>
                              <div>
                                <div style={{ fontSize: "12px", fontWeight: "600", color: "#1e293b" }}>
                                  {formatExactDate(createdAtVal)}
                                </div>
                                <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px", fontWeight: "400" }}>
                                  Requested Date
                                </div>
                              </div>

                              <div style={{ textAlign: "right" }}>
                                <div style={{ fontSize: "12px", fontWeight: "600", color: "#1e293b" }}>
                                  {formatExactDate(acceptedDateVal)}
                                </div>
                                <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px", fontWeight: "400" }}>
                                  Accepted Date
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
