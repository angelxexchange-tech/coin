"use client";
import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { handleBack } from "../lib/navigation";
import { HistoryCardSkeleton } from "../components/Skeletons";
import { getJson } from "@/lib/apiMessages";

const formatDepositId = (tx) => {
  const raw = (tx?.depositId || tx?.txnId || tx?._id?.toString() || "").trim();
  if (/^DEP\d{14}$/i.test(raw)) {
    return raw.toUpperCase();
  }
  const digitsOnly = raw.replace(/\D/g, "");
  if (digitsOnly.length >= 14) {
    return `DEP${digitsOnly.slice(-14)}`;
  }
  let hash1 = 5381;
  let hash2 = 52711;
  for (let i = 0; i < raw.length; i++) {
    const char = raw.charCodeAt(i);
    hash1 = ((hash1 << 5) + hash1) ^ char;
    hash2 = ((hash2 << 5) + hash2) ^ char;
  }
  const h1 = Math.abs(hash1).toString().padStart(7, "4").slice(-7);
  const h2 = Math.abs(hash2).toString().padStart(7, "2").slice(-7);
  return `DEP${h1}${h2}`;
};

export default function DepositHistoryPage() {
  const router = useRouter();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  // A failure to load is not the same as having no deposits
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
      const result = await getJson("/api/history?type=DEPOSIT", { token, fallback: "Could not load your deposits" });

      if (result.ok) {
        // filter for deposits
        setHistory((result.data.history || []).filter(
          (tx) => tx.type?.toLowerCase() === "deposit" || tx.type === "DEPOSIT"
        ));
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
        if (statusFilter === "PENDING" && status !== "PENDING") return false;
        if (statusFilter === "SUCCESS" && !["SUCCESS", "APPROVED"].includes(status)) return false;
        if (statusFilter === "FAILED" && !["FAILED", "REJECTED"].includes(status)) return false;
      }

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      const rawId = (tx.depositId || tx.txnId || tx._id || "").toString().toLowerCase();
      const formattedId = formatDepositId(tx).toLowerCase();
      const network = (tx.network || "TRC20").toLowerCase();
      const currency = (tx.currency || "USDT").toLowerCase();
      const amount = (tx.amount ?? "").toString().toLowerCase();
      const ref = (tx.description || tx.txnId || "").toString().toLowerCase();
      return (
        rawId.includes(q) ||
        formattedId.includes(q) ||
        network.includes(q) ||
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
              <h3 style={{ margin: 0, fontSize: "17px", fontWeight: "600", color: "#1e293b" }}>Deposit History</h3>
            </div>
          </header>

          <div style={{ paddingTop: "62px", paddingBottom: "75px", boxSizing: "border-box" }}>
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
                    backgroundColor: "#00ba70",
                    color: "#ffffff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    fontSize: "12px",
                    fontWeight: "600",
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
                  <p style={{ marginTop: "12px", fontSize: "13px" }}>
                    {error || (searchQuery ? "No matching records found" : "No deposit history found")}
                  </p>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {filteredHistory.map((tx) => {
                    const fullTxId = formatDepositId(tx);
                    const last4 = fullTxId.slice(-4);
                    const networkUpper = (tx.network || "TRC20").toUpperCase();
                    const acPrefix = networkUpper.includes("TRC")
                      ? "TC20"
                      : networkUpper.includes("ERC")
                        ? "EC20"
                        : networkUpper.includes("BEP")
                          ? "BP20"
                          : "TC20";
                    const acNo = tx.address
                      ? `${tx.address.slice(0, 4)}****${tx.address.slice(-4)}`
                      : `${acPrefix}****${last4}`;

                    const status = (tx.status || "PENDING").toUpperCase();
                    const isSuccess = ["SUCCESS", "APPROVED"].includes(status);
                    const isFailed = ["FAILED", "REJECTED", "REVERSED"].includes(status);

                    const statusText = isSuccess ? "FINISH" : status === "REVERSED" ? "REVERSED" : isFailed ? "FAILED" : "PENDING";
                    const statusBg = isSuccess ? "#00a863" : isFailed ? "#ef4444" : "#f59e0b";

                    const refNo = tx.description || tx.txnId || (status === "PENDING" ? "Request Accepted" : status);
                    const amountVal = tx.amount;

                    return (
                      <div
                        key={tx._id || fullTxId}
                        style={{
                          backgroundColor: "#ffffff",
                          borderRadius: "16px",
                          overflow: "hidden",
                          boxShadow: "0 2px 8px rgba(0, 0, 0, 0.03)",
                          border: "1px solid #e9edf5",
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
                            <span style={{ fontSize: "11px", marginBottom: "3px", lineHeight: "1.3" }}>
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
                              }}
                            >
                              {statusText}
                            </span>
                          </div>


                        </div>

                        {/* Card Body (White) */}
                        <div style={{ padding: "10px 14px 12px 14px" }}>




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
                                {networkUpper}
                              </div>
                            </div>

                            <div style={{ textAlign: "center" }}>
                              <div style={{ fontSize: "10px", color: "#718096", fontWeight: "500", marginBottom: "1px" }}>
                                Currency
                              </div>
                              <div style={{ fontSize: "12px", fontWeight: "600", color: "#1e293b" }}>
                                {tx.currency || "USDT"}
                              </div>
                            </div>

                            <div style={{ textAlign: "right" }}>
                              <div style={{ fontSize: "10px", color: "#718096", fontWeight: "500", marginBottom: "1px" }}>
                                Amount
                              </div>
                              <div style={{ fontSize: "13.5px", fontWeight: "600", color: "#10b981" }}>
                                $ {amountVal}
                              </div>
                            </div>
                          </div>

                          {/* Dates Row */}
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                            <div>
                              <div style={{ fontSize: "10.5px", fontWeight: "600", color: "#1e293b" }}>
                                {formatDate(tx.createdAt)}
                              </div>
                              <div style={{ fontSize: "9.5px", color: "#718096", marginTop: "1px", fontWeight: "500" }}>
                                Requested Date
                              </div>
                            </div>

                            <div style={{ textAlign: "right" }}>
                              <div style={{ fontSize: "10.5px", fontWeight: "600", color: "#1e293b" }}>
                                {formatDate(tx.updatedAt || tx.createdAt)}
                              </div>
                              <div style={{ fontSize: "9.5px", color: "#718096", marginTop: "1px", fontWeight: "500" }}>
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
