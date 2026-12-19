"use client";
export const dynamic = "force-dynamic";
import React, { useEffect, useState } from "react";
import { getJson, postJson } from "@/lib/apiMessages";
import { validateTxid } from "@/lib/transactionChannel";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { handleBack } from "../lib/navigation";
import { DepositAmountSkeleton } from "../components/Skeletons";

import {
  ChevronDown,
  ChevronRight,
  Pencil
} from 'lucide-react';

export default function DepositAmount() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const amount = searchParams.get("amount");
  const network = searchParams.get("network");
  const [showModal, setShowModal] = useState(false);
  const [dontRemind, setDontRemind] = useState(false);
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const skipReminder = localStorage.getItem("skipFeeReminder") === "true";
    setDontRemind(skipReminder);
    if (!skipReminder) {
      setShowModal(true);
    }
  }, []);

  const handleOpenWarningModal = () => {
    const skipReminder = localStorage.getItem("skipFeeReminder") === "true";
    setDontRemind(skipReminder);
    setShowModal(true);
  };

  const handleDontRemindChange = (e) => {
    const isChecked = e.target.checked;
    setDontRemind(isChecked);
    if (isChecked) {
      localStorage.setItem("skipFeeReminder", "true");
    } else {
      localStorage.removeItem("skipFeeReminder");
    }
  };

  const [qrCodes, setQrCodes] = useState({ TRC20: "", ERC20: "" });
  const [depositAddresses, setDepositAddresses] = useState({ TRC20: "", ERC20: "" });
  const [depositPaused, setDepositPaused] = useState(false);
  const [pauseNotice, setPauseNotice] = useState("");
  const [supportUrl, setSupportUrl] = useState("#");

  useEffect(() => {
    const fetchSettings = async () => {
      const result = await getJson('/api/settings', { fallback: "Could not load the deposit address" });
      const settings = result.ok ? result.data.settings : null;

      if (settings) {
        setDepositPaused(Boolean(settings.depositPaused || settings.walletTampered));
        setPauseNotice(settings.tamperMessage || "Deposits are temporarily suspended for security verification.");
        setSupportUrl(settings.supportUrl || "#");
        setQrCodes({
          TRC20: settings.trc20QrUrl || "",
          ERC20: settings.erc20QrUrl || "",
        });
        setDepositAddresses({
          TRC20: settings.trc20Address || "",
          ERC20: settings.erc20Address || "",
        });
      } else {
        // Without an address there is nowhere to send the USDT, so the page stays locked.
        // Say it could not load rather than implying the platform suspended deposits.
        setDepositPaused(true);
        setPauseNotice(`${result.error || "Could not load the deposit address"} Please reload the page.`);
      }
      setLoading(false);
    };
    fetchSettings();
  }, []);

  // Timer state
  const [timeLeft, setTimeLeft] = useState(0);

  // One countdown per deposit (amount + network), so a new deposit doesn't inherit an old timer
  const expiryKey = `depositExpiryTime:${network}:${amount}`;

  useEffect(() => {
    const duration = 60 * 60 * 1000; // 1 hour in ms
    localStorage.removeItem("depositExpiryTime"); // legacy shared key
    let expiryTime = parseInt(localStorage.getItem(expiryKey), 10);

    if (!expiryTime || expiryTime <= Date.now()) {
      expiryTime = Date.now() + duration;
      localStorage.setItem(expiryKey, expiryTime.toString());
    }

    const updateTimer = () => {
      const remaining = Math.floor((expiryTime - Date.now()) / 1000);
      setTimeLeft(remaining > 0 ? remaining : 0);

      if (remaining <= 0) {
        localStorage.removeItem(expiryKey);
      }
    };

    updateTimer(); // run immediately
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [expiryKey]);

  // Format timer
  const formatTime = (seconds) => {
    const h = String(Math.floor(seconds / 3600)).padStart(2, "0");
    const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
    const s = String(seconds % 60).padStart(2, "0");
    return { h, m, s };
  };

  const { h, m, s } = formatTime(timeLeft);

  // Persistent Txid input
  const [txid, setTxid] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("txid");
    if (saved) setTxid(saved);
  }, []);

  const handleTxidChange = (e) => {
    setTxid(e.target.value);
    localStorage.setItem("txid", e.target.value);
  };

  // Generate deposit ID and create time
  const [depositId, setDepositId] = useState("");
  // Guards against a double tap sending the same deposit ID twice: the second request is
  // refused as a duplicate, which would show an error for a deposit that did go through
  const [submitting, setSubmitting] = useState(false);
  const [createTime, setCreateTime] = useState("");

  useEffect(() => {
    const random14 = Math.floor(10000000000000 + Math.random() * 90000000000000).toString();
    const id = `DEP${random14}`;




    setDepositId(id);

    const now = new Date();
    setCreateTime(now.toLocaleString());
  }, []);

  // Submit handler
  const handleSubmit = async () => {
    if (submitting) return;
    if (depositPaused || !depositAddresses[network]) {
      setMessage({ type: "error", text: pauseNotice || "Deposits are temporarily suspended for security verification." });
      return;
    }

    const value = parseFloat(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setMessage({ type: "error", text: "Enter the amount you sent" });
      return;
    }

    const txCheck = validateTxid(txid, network);
    if (!txCheck.ok) {
      setMessage({ type: "error", text: txCheck.error });
      return;
    }

    setSubmitting(true);
    const result = await postJson(
      "/api/admin/deposit",
      { amount: value, network, depositId, createTime, txid: txCheck.txid, address: depositAddresses[network] },
      { token: localStorage.getItem("token"), fallback: "Could not submit the deposit" }
    );

    if (result.ok) {
      setMessage({ type: "success", text: "Deposit submitted ✅" });

      // reset
      localStorage.removeItem("txid");
      localStorage.removeItem(expiryKey);
      setTxid("");

      // redirect after 2 sec
      setTimeout(() => {
        window.location.href = "/exchange";
      }, 1000);
      return;
    }

    setSubmitting(false);
    setMessage({ type: "error", text: result.error });
  };


  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  const [copiedField, setCopiedField] = useState(null);

  const handleCopy = (text, field = "address") => {
    if (!text) return;
    navigator.clipboard.writeText(text)
      .then(() => {
        setCopiedField(field);
        setTimeout(() => {
          setCopiedField((prev) => (prev === field ? null : prev));
        }, 2000);
      })
      .catch(() => {
        setMessage({ type: "error", text: "Failed to copy ❌" });
      });
  };


  return (
    <div className="dep-v2-root">
      <style>{`
        .dep-v2-root {
          min-height: 100vh;
          max-width: 375px;
          margin: 0 auto;
          background: #ffffff;
          position: relative;
          overflow-x: hidden;
          font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          padding-bottom: 96px;
        }
        .dep-v2-container {
        background: #ffffff;
          width: 100%;
          position: relative;
          z-index: 2;
        }
        .dep-v2-header {
          height: 54px;
          padding: 0 14px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: transparent;
        }
        .dep-v2-header-left {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .dep-v2-back-btn {
          width: 32px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          border: none;
          background: transparent;
          padding: 0;
          color: #0f172a;
        }
        .dep-v2-title {
          margin: 0;
          font-size: 17px;
          font-weight: 700;
          color: #0f172a;
          letter-spacing: -0.2px;
        }
        .dep-v2-header-actions {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .dep-v2-circle-btn {
          width: 34px;
          height: 34px;
          border-radius: 50%;
          background: #ffffff;
          border: 1px solid #e6f0eb;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.05);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          color: #0f172a;
          text-decoration: none;
          padding: 0;
        }
        .dep-v2-card {
          background: #ffffff;
           
          margin: 0 12px 12px 12px;
          box-sizing: border-box;
        }
        .dep-v2-qr-card {
          padding: 6px 6px 6px 6px;
          text-align: center;
        }
        .dep-v2-qr-title {
          font-size: 16px;
          font-weight: 700;
          color: #0f172a;
          margin: 0 0 14px 0;
        }
        .dep-v2-qr-title span {
          color: #00a863;
        }
        .dep-v2-qr-frame {
          position: relative;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 12px;
          margin-bottom: 14px;
        }
        .dep-v2-qr-corner {
          position: absolute;
          width: 22px;
          height: 22px;
          border-color: #00c076;
          border-style: solid;
          pointer-events: none;
        }
        .dep-v2-qr-tl { top: 0; left: 0; border-width: 2.5px 0 0 2.5px; border-top-left-radius: 10px; }
        .dep-v2-qr-tr { top: 0; right: 0; border-width: 2.5px 2.5px 0 0; border-top-right-radius: 10px; }
        .dep-v2-qr-bl { bottom: 0; left: 0; border-width: 0 0 2.5px 2.5px; border-bottom-left-radius: 10px; }
        .dep-v2-qr-br { bottom: 0; right: 0; border-width: 0 2.5px 2.5px 0; border-bottom-right-radius: 10px; }
        .dep-v2-qr-img {
          width: 136px;
          height: 136px;
          object-fit: contain;
          display: block;
          border-radius: 6px;
        }
        .dep-v2-qr-center-badge {
          position: absolute;
          width: 30px;
          height: 30px;
          border-radius: 50%;
          background: #00a863;
          border: 2.5px solid #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
          pointer-events: none;
        }
        .dep-v2-timer-row {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          margin-bottom: 14px;
        }
        .dep-v2-timer-box {
          background: #dff9ee;
          color: #0f172a;
          font-size: 16px;
          font-weight: 800;
          padding: 5px 10px;
          border-radius: 8px;
          min-width: 34px;
          text-align: center;
          box-sizing: border-box;
        }
        .dep-v2-timer-sep {
          font-size: 16px;
          font-weight: 800;
          color: #0f172a;
        }
        .dep-v2-timer-rem {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 13px;
          font-weight: 500;
          color: #475569;
          margin-left: 6px;
        }
        .dep-v2-fee-banner {
          background: #f2faf6;
          border-radius: 12px;
          padding: 10px 12px;
          display: flex;
          align-items: center;
          gap: 10px;
          text-align: left;
        }
        .dep-v2-fee-icon {
          width: 24px;
          height: 24px;
          border-radius: 50%;
          background: #00a863;
          color: #ffffff;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 13px;
          font-weight: 800;
          flex-shrink: 0;
        }
        .dep-v2-fee-text {
          font-size: 11.5px;
          line-height: 1.4;
          color: #1e293b;
          font-weight: 500;
          margin: 0;
        }
        .dep-v2-txid-card {
          padding: 10px;
        }
        .dep-v2-txid-head {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 10px;
        }
        .dep-v2-hash-badge {
          width: 26px;
          height: 26px;
          border-radius: 50%;
          background: #00a863;
          color: #ffffff;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 15px;
          font-weight: 800;
          flex-shrink: 0;
        }
        .dep-v2-txid-title {
          font-size: 12px;
          font-weight: 700;
          color: #0f172a;
          margin: 0;
        }
        .dep-v2-txid-input-wrap {
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 8px 8px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          background: #ffffff;
          margin-bottom: 8px;
        }
        .dep-v2-txid-input {
          border: none;
          outline: none;
          width: 100%;
          font-size: 13.5px;
          color: #0f172a;
          background: transparent;
          font-family: inherit;
        }
        .dep-v2-txid-input::placeholder {
          color: #94a3b8;
        }
        .dep-v2-txid-help {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 11.5px;
          color: #475569;
          margin: 0;
        }
        .dep-v2-details-card {
          overflow: hidden;
        }
        .dep-v2-details-header-bg {
          background: linear-gradient(135deg, #dff9ee 0%, #f4fdf9 100%);
        }
        .dep-v2-details-tab {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          background: linear-gradient(135deg, #00874e 0%, #00a863 100%);
          color: #ffffff;
          padding: 10px 26px 10px 14px;
          border-bottom-right-radius: 26px;
          font-size: 14.5px;
          font-weight: 700;
        }
        .dep-v2-details-body {
          padding: 14px;
        }
        .dep-v2-detail-row {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 6px 0;
        }
        .dep-v2-detail-icon {
          width: 34px;
          height: 34px;
          border-radius: 50%;
          background: #dff9ee;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .dep-v2-detail-info {
          flex: 1;
          min-width: 0;
        }
        .dep-v2-detail-label {
          font-size: 11.5px;
          color: #64748b;
          font-weight: 500;
          margin-bottom: 2px;
        }
        .dep-v2-detail-amt {
          font-size: 16px;
          font-weight: 600;
          color: #0f172a;
        }
        .dep-v2-detail-amt span {
          font-size: 12px;
          font-weight: 500;
          color: #475569;
          margin-left: 3px;
        }
        .dep-v2-detail-addr {
          font-size: 11.5px;
          font-weight: 700;
          color: #0f172a;
          word-break: break-all;
          line-height: 1.35;
        }
        .dep-v2-copy-btn {
          background: transparent;
          border: none;
          padding: 4px;
          cursor: pointer;
          color: #334155;
          display: inline-flex;
          align-items: center;
          flex-shrink: 0;
        }
        .dep-v2-warn-box {
          background: #fef9e7;
          border: 1px solid #fde68a;
          border-radius: 12px;
          padding: 10px 12px;
          margin-top: 10px;
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 11px;
          line-height: 1.4;
          color: #1e293b;
        }
        .dep-v2-submit-wrap {
          padding: 0 12px;
          margin-bottom: 12px;
        }
        .dep-v2-submit-btn {
          width: 100%;
          height: 48px;
          border-radius: 9999px;
          border: none;
          background: linear-gradient(180deg, #00d07d 0%, #00a863 50%, #00874e 100%);
          color: #ffffff;
          font-size: 14px;
          font-weight: 600;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 18px;
          cursor: pointer;
          box-shadow: 0 6px 18px rgba(0, 168, 99, 0.32);
          font-family: inherit;
        }
        .dep-v2-submit-btn:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }
        .dep-v2-trust-bar {
          background: #ffffff;
          border-radius: 9999px;
          border: 1px solid #e6f0eb;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.03);
          margin: 0 12px;
          padding: 8px 10px;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .dep-v2-trust-item {
          display: flex;
          align-items: center;
          gap: 4px;
        }
        .dep-v2-trust-title {
          font-size: 9.5px;
          font-weight: 600;
          color: #0f172a;
          line-height: 1.15;
          white-space: nowrap;
        }
        .dep-v2-trust-sub {
          font-size: 8.5px;
          color: #64748b;
          line-height: 1.1;
          white-space: nowrap;
        }
        .dep-v2-trust-div {
          width: 1px;
          height: 18px;
          background: #e2e8f0;
          flex-shrink: 0;
        }
        .trust-pill-card {
          background-color: #ffffff !important;
          border-radius: 9999px !important;
          padding: 8px 12px !important;
          display: flex !important;
          align-items: center !important;
          justify-content: space-between !important;
          border: 1px solid #eef2f6 !important;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.03) !important;
          margin: 12px 12px 0 12px !important;
          width: calc(100% - 24px) !important;
          box-sizing: border-box !important;
          overflow: hidden !important;
        }
        .trust-pill-item {
          display: flex !important;
          align-items: center !important;
          gap: 5px !important;
          flex-shrink: 0 !important;
        }
        .trust-pill-title {
          font-size: 10px !important;
          font-weight: 600 !important;
          color: #0f172a !important;
          white-space: nowrap !important;
          letter-spacing: -0.2px !important;
          line-height: 1.15 !important;
        }
        .trust-pill-subtext {
          font-size: 8.5px !important;
          font-weight: 400 !important;
          color: #64748b !important;
          white-space: nowrap !important;
          letter-spacing: -0.15px !important;
          line-height: 1.1 !important;
        }
        .trust-pill-divider {
          width: 1px !important;
          height: 18px !important;
          background-color: #e2e8f0 !important;
          margin: 0 4px !important;
          flex-shrink: 0 !important;
        }
        .support-pill-btn {
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
          gap: 8px !important;
          background-color: #ffffff !important;
          border: 1px solid #e2e8f0 !important;
          border-radius: 9999px !important;
          padding: 4px 14px !important;
          text-decoration: none !important;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.03) !important;
          cursor: pointer !important;
          transition: all 0.15s ease !important;
          font-size: 12px !important;
          font-weight: 600 !important;
          color: #0f172a !important;
        }
        .support-pill-btn:hover {
          transform: translateY(-1px);
          box-shadow: 0 4px 14px rgba(0, 0, 0, 0.06) !important;
          border-color: #00c076 !important;
        }
        @media (max-width: 360px) {
          .trust-pill-card {
            padding: 6px 8px !important;
          }
          .trust-pill-title {
            font-size: 9px !important;
          }
          .trust-pill-subtext {
            font-size: 8px !important;
          }
          .trust-pill-divider {
            margin: 0 2px !important;
          }
        }
      `}</style>

      {/* Subtle decorative green waves */}
      <svg
        style={{ position: "fixed", bottom: 0, left: 0, width: "100%", height: "90px", pointerEvents: "none", zIndex: 0 }}
        viewBox="0 0 440 90"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M0,90 L0,45 Q110,85 220,45 T440,55 L440,90 Z" fill="#00c076" opacity="0.18" />
        <path d="M0,90 L0,65 Q130,30 260,65 T440,50 L440,90 Z" fill="#00874e" opacity="0.14" />
      </svg>

      <main className="dep-v2-container">
        {/* Original Header */}
        <header
          className="header"
          style={{
            position: "relative",
            width: "100%",
            background: "#ffffff",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "12px 14px",
            marginBottom: "10px",
            boxSizing: "border-box",
          }}
        >
          <div className="brdc" style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              className="back-btn"
              onClick={() => handleBack(router, "/exchange")}
              style={{ cursor: "pointer", display: "flex", alignItems: "center" }}
            >
              <img src="/images/back-btn.png" alt="Back" style={{ width: "20px", height: "auto", display: "block" }} />
            </div>
            <h3 style={{ margin: 0, fontSize: "17px", fontWeight: 700, color: "#111827" }}>Deposit USDT</h3>
          </div>
          <div className="right d-flex" style={{ display: "flex", alignItems: "center" }}>
            <img
              src="/images/gray-warn.png"
              alt="Fee Notice"
              onClick={handleOpenWarningModal}
              style={{ cursor: "pointer" }}
            />
            <Link href="/deposit-history" style={{ display: "inline-flex", marginLeft: "10px" }}>
              <img src="/images/undo.png" alt="history" style={{ cursor: "pointer" }} />
            </Link>
          </div>
        </header>

        {depositPaused && (
          <div style={{ backgroundColor: "#fef2f2", border: "1px solid #f87171", color: "#991b1b", padding: "12px 16px", borderRadius: "12px", margin: "4px 12px 12px 12px", fontSize: "13px", textAlign: "center" }}>
            ⚠️ <strong>Notice:</strong> {pauseNotice}
          </div>
        )}

        {/* 1. QR Code & Countdown Card */}
        <section className="dep-v2-card dep-v2-qr-card">
          <p className="dep-v2-qr-title">
            Scan the <span>QR code</span> and pay
          </p>

          {qrCodes[network] && (
            <div className="dep-v2-qr-frame">
              <span className="dep-v2-qr-corner dep-v2-qr-tl" />
              <span className="dep-v2-qr-corner dep-v2-qr-tr" />
              <span className="dep-v2-qr-corner dep-v2-qr-bl" />
              <span className="dep-v2-qr-corner dep-v2-qr-br" />
              <img src={qrCodes[network]} alt="Deposit QR Code" className="dep-v2-qr-img" />
              <span className="dep-v2-qr-center-badge" aria-hidden="true">
                <QrCenterIcon network={network} />
              </span>
            </div>
          )}

          <div className="dep-v2-timer-row">
            <span className="dep-v2-timer-box">{h}</span>
            <span className="dep-v2-timer-sep">:</span>
            <span className="dep-v2-timer-box">{m}</span>
            <span className="dep-v2-timer-sep">:</span>
            <span className="dep-v2-timer-box">{s}</span>
            <span className="dep-v2-timer-rem">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <polyline points="12 7 12 12 15 14" />
              </svg>
              <span>Remaining</span>
            </span>
          </div>

          <div className="dep-v2-fee-banner">
            <span className="dep-v2-fee-icon">i</span>
            <p className="dep-v2-fee-text">
              If have transaction fee, don&apos;t forget to add it. The transfer amount must match the deposit amount.
            </p>
          </div>
        </section>
            <div style={{ height: "1px", background: "#f1f5f9", margin: "6px 26px" }} />


        {/* 2. Transaction Hash (TXID) Card */}
        <section className="dep-v2-card dep-v2-txid-card">
          <div className="dep-v2-txid-head">
            <span className="dep-v2-hash-badge">#</span>
            <h4 className="dep-v2-txid-title">Transaction Hash (TXID)</h4>
          </div>
          <div className="dep-v2-txid-input-wrap">
            <input
              type="text"
              value={txid}
              onChange={handleTxidChange}
              placeholder="Enter your TXID here..."
              className="dep-v2-txid-input"
            />
            <button
              type="button"
              className="dep-v2-copy-btn"
              onClick={() => {
                if (txid) {
                  handleCopy(txid, "txid");
                } else if (navigator.clipboard?.readText) {
                  navigator.clipboard.readText().then((clip) => {
                    if (clip) {
                      setTxid(clip.trim());
                      localStorage.setItem("txid", clip.trim());
                    }
                  }).catch(() => { });
                }
              }}
              title={txid ? "Copy TXID" : "Paste TXID"}
              aria-label={txid ? "Copy TXID" : "Paste TXID"}
            >
              {copiedField === "txid" ? (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#00a863" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
              )}
            </button>
          </div>
          <p className="dep-v2-txid-help" style={txid.trim() && !validateTxid(txid, network).ok ? { color: "#dc2626" } : undefined}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={txid.trim() && !validateTxid(txid, network).ok ? "#dc2626" : "#00a863"} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="16" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12.01" y2="8" />
            </svg>
            <span>
              {txid.trim() && !validateTxid(txid, network).ok
                ? validateTxid(txid, network).error
                : network === "ERC20"
                  ? "66 characters starting with 0x, from your wallet's transfer details"
                  : "64 hex characters (without 0x), from your wallet's transfer details"}
            </span>
          </p>
        </section>

        {message && (
          <div
            style={{
              backgroundColor: message.type === "success" ? "#00a863" : "#ef4444",
              color: "#ffffff",
              padding: "10px 14px",
              margin: "0 12px 12px 12px",
              borderRadius: "12px",
              textAlign: "center",
              fontSize: "13px",
              fontWeight: 600,
            }}
          >
            {message.text}
          </div>
        )}

        {/* 3. Deposit Details Card */}
        <section className="dep-v2-card dep-v2-details-card">
          <div className="dep-v2-details-header-bg">
            <div className="dep-v2-details-tab">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <ellipse cx="12" cy="7" rx="7" ry="3" />
                <path d="M5 7v5c0 1.66 3.13 3 7 3s7-1.34 7-3V7" />
                <path d="M5 12v5c0 1.66 3.13 3 7 3s7-1.34 7-3v-5" />
              </svg>
              <span>Deposit Details</span>
            </div>
          </div>

          <div className="dep-v2-details-body">
            <div className="dep-v2-detail-row">
              <span className="dep-v2-detail-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path d="M19 7H5C3.89543 7 3 7.89543 3 9V18C3 19.1046 3.89543 20 5 20H19C20.1046 20 21 19.1046 21 18V9C21 7.89543 20.1046 7 19 7Z" fill="#00874e" />
                  <path d="M16 4H6C4.89543 4 4 4.89543 4 6V7H18V6C18 4.89543 17.1046 4 16 4Z" fill="#00d07d" />
                  <circle cx="17" cy="13.5" r="1.2" fill="#ffffff" />
                </svg>
              </span>
              <div className="dep-v2-detail-info">
                <div className="dep-v2-detail-label">Deposit Amount</div>
                <div className="dep-v2-detail-amt">
                  {amount}
                  <span>USDT</span>
                </div>
              </div>
            </div>

            <div style={{ height: "1px", background: "#f1f5f9", margin: "6px 0" }} />

            <div className="dep-v2-detail-row">
              <span className="dep-v2-detail-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#00874e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                </svg>
              </span>
              <div className="dep-v2-detail-info">
                <div className="dep-v2-detail-label">Deposit Address</div>
                <div className="dep-v2-detail-addr">{depositAddresses[network]}</div>
              </div>
              <button
                type="button"
                className="dep-v2-copy-btn"
                onClick={() => handleCopy(depositAddresses[network], "address")}
                title="Copy Address"
                aria-label="Copy Deposit Address"
              >
                {copiedField === "address" ? (
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#00a863" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                ) : (
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                  </svg>
                )}
              </button>
            </div>
            <div className="dep-v2-warn-box">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }} aria-hidden="true">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" fill="#f59e0b" />
                <line x1="12" y1="9" x2="12" y2="13.5" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
                <circle cx="12" cy="17" r="1.2" fill="#ffffff" />
              </svg>
              <div>
                A Only support <strong style={{ color: "#dc2626" }}>{network}-USDT</strong>, Any losses caused by your improper operation will be borne by yourself. Please operate with caution and double-check the recharge address carefully
              </div>
            </div>
          </div>
        </section>

        {/* 4. Submit Pill Button */}
        <div className="dep-v2-submit-wrap">
          <button
            type="button"
            className="dep-v2-submit-btn"
            onClick={handleSubmit}
            disabled={submitting || timeLeft <= 0 || depositPaused || !depositAddresses[network]}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: "10px" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 2L4 5.5V11.5C4 16.5 7.5 21 12 22C16.5 21 20 16.5 20 11.5V5.5L12 2Z" fill="#ffffff" />
                <path d="M8.5 12L11 14.5L15.5 9.5" stroke="#00874e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>  
              <span>{submitting ? "Submitting..." : "I have paid, submit for verification"}</span>
            </span>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>

       

        {/* 1. TRUST FEATURES PILL CARD */}
        <div className="trust-pill-card">
          {/* 1: Fast Processing */}
          <div className="trust-pill-item">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="#00c076" style={{ flexShrink: 0 }}>
              <path d="M13 2L3 14H12L11 22L21 10H12L13 2Z" />
            </svg>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span className="trust-pill-title">
                Fast Processing
              </span>
              <span className="trust-pill-subtext">
                (Usually 1-10 min)
              </span>
            </div>
          </div>

          {/* Divider 1 */}
          <div className="trust-pill-divider" />

          {/* 2: Secure & Reliable */}
          <div className="trust-pill-item">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
              <path d="M12 2L4 5.5V11.5C4 16.5 7.5 21 12 22C16.5 21 20 16.5 20 11.5V5.5L12 2Z" fill="#00c076" />
              <path d="M8.5 12L11 14.5L15.5 9.5" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="trust-pill-title">
              Secure &amp; Reliable
            </span>
          </div>

          {/* Divider 2 */}
          <div className="trust-pill-divider" />

          {/* 3: 24/7 Support */}
          <div className="trust-pill-item">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#00c076" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
              <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
              <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
              <path d="M8 21h3" />
              <circle cx="12" cy="21" r="1" fill="#00c076" stroke="none" />
            </svg>
            <span className="trust-pill-title">
              24/7 Support
            </span>
          </div>
        </div>

        {/* 2. "Need Assistance ? We're Here to Help" PILL BUTTON */}
        <div style={{ display: 'flex', justifyContent: 'center', margin: '10px' }}>
          <a
            href={supportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="support-pill-btn"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#00c076" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
              <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
              <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
              <path d="M8 21h3" />
              <circle cx="12" cy="21" r="1" fill="#00c076" stroke="none" />
            </svg>
            <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#0f172a' }}>
              Need Assistance ? We're Here to Help
            </span>
            <ChevronRight size={16} strokeWidth={2.8} style={{ color: '#94a3b8', marginLeft: '1px', flexShrink: 0 }} />
          </a>
        </div>
      </main>
      {showModal && (
        <div
          onClick={() => setShowModal(false)}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            backgroundColor: "rgba(0, 0, 0, 0.45)",
            zIndex: 99999,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "20px",
            boxSizing: "border-box",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "16px",
              padding: "24px 20px 20px 20px",
              maxWidth: "340px",
              width: "100%",
              textAlign: "center",
              boxShadow: "0 10px 25px rgba(0, 0, 0, 0.2)",
              fontFamily: '"Mona Sans", sans-serif',
              boxSizing: "border-box",
            }}
          >
            <p
              style={{
                fontSize: "13.5px",
                lineHeight: "1.5",
                color: "#4b5563",
                marginBottom: "16px",
                fontFamily: "inherit",
              }}
            >
              Due to transaction fees charged by the exchange when transferring
              funds, please try to ensure that the deposited amount and the
              amount received are as close as possible.
            </p>
            <p
              style={{
                fontSize: "13.5px",
                lineHeight: "1.5",
                color: "#111827",
                fontWeight: "700",
                marginBottom: "22px",
                fontFamily: "inherit",
              }}
            >
              For example, if the transaction fee for the exchange transfer is 1
              USDT and the deposited amount is 100.23 USDT, the transfer amount
              to the exchange should be 101.23 USDT.
            </p>

            <button
              type="button"
              onClick={() => setShowModal(false)}
              style={{
                backgroundColor: "#111827",
                color: "#ffffff",
                border: "none",
                borderRadius: "999px",
                padding: "9px 38px",
                fontSize: "14px",
                fontWeight: "600",
                cursor: "pointer",
                marginBottom: "16px",
                display: "inline-block",
                outline: "none",
              }}
            >
              Ok
            </button>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  cursor: "pointer",
                  fontSize: "12px",
                  color: "#9ca3af",
                  userSelect: "none",
                }}
              >
                <input
                  type="checkbox"
                  checked={dontRemind}
                  onChange={handleDontRemindChange}
                  style={{
                    marginRight: "6px",
                    accentColor: "#111827",
                    cursor: "pointer",
                    width: "14px",
                    height: "14px",
                  }}
                />
                I already know, next time don't remind.
              </label>
            </div>
          </div>
        </div>
      )}
    </div >
  );
}

// Network-specific center emblem for the deposit QR code (ETH diamond for ERC20, Tether T for TRC20).
function QrCenterIcon({ network }) {
  if ((network || "").toUpperCase() === "ERC20") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" style={{ display: "block" }}>
        <path d="M12 3.8L6.8 12.1L12 15.1L17.2 12.1L12 3.8Z" fill="#ffffff" />
        <path d="M12 16.3L6.8 13.3L12 20.2L17.2 13.3L12 16.3Z" fill="rgba(255, 255, 255, 0.78)" />
      </svg>
    );
  }

  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" style={{ display: "block" }}>
      <path
        d="M13.5 10.3V8.7H17.6V6H6.4V8.7H10.5V10.3C7.2 10.48 4.8 11.18 4.8 12.05C4.8 12.92 7.2 13.62 10.5 13.8V19H13.5V13.8C16.8 13.62 19.2 12.92 19.2 12.05C19.2 11.18 16.8 10.48 13.5 10.3ZM12 13.22C8.75 13.22 6.3 12.7 6.3 12.05C6.3 11.46 8.58 10.97 11.6 10.9V12.58C11.73 12.59 11.86 12.59 12 12.59C12.14 12.59 12.27 12.59 12.4 12.58V10.9C15.42 10.97 17.7 11.46 17.7 12.05C17.7 12.7 15.25 13.22 12 13.22Z"
        fill="#ffffff"
      />
    </svg>
  );
}

