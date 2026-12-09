"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, CheckCircle2, AlertCircle } from "lucide-react";
import { WalletAddSkeleton } from "../../components/Skeletons";
import { handleBack } from "../../lib/navigation";
import { postJson } from "@/lib/apiMessages";

const WALLET_ADD_PAGE_CSS = `
  @import url("https://fonts.googleapis.com/css2?family=Mona+Sans:ital,wght@0,200..900;1,200..900&display=swap");

  .wallet-add-page.phone-container {
    width: 100%;
    max-width: 375px;
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    -webkit-font-smoothing: antialiased;
    padding: 0 0 70px;
    background-color: #f7f7f7;
    color: #1a1a1a;
    margin: 0 auto;
    font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
  }

  .wallet-add-page.phone-container * {
    font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    box-sizing: border-box;
  }

  .wallet-add-page .custom-page-header {
    display: flex !important;
    align-items: center !important;
    justify-content: space-between !important;
    height: 56px !important;
    padding: 0 16px !important;
    background-color: #ffffff !important;
    position: sticky !important;
    top: 0 !important;
    z-index: 100 !important;
    border-bottom: 1px solid #f1f1f1 !important;
    width: 100% !important;
    max-width: 375px !important;
    margin: 0 auto !important;
    box-sizing: border-box !important;
  }

  .wallet-add-page .custom-header-back {
    width: 32px !important;
    height: 32px !important;
    display: flex !important;
    align-items: center !important;
    justify-content: flex-start !important;
    cursor: pointer !important;
    text-decoration: none !important;
    background: transparent !important;
    border: none !important;
    padding: 0 !important;
    flex-shrink: 0 !important;
  }

  .wallet-add-page .custom-header-back img {
    width: 18px !important;
    height: 18px !important;
    object-fit: contain !important;
    display: block !important;
  }

  .wallet-add-page .custom-header-title {
    flex: 1 1 auto !important;
    text-align: center !important;
    font-size: 17px !important;
    font-weight: 600 !important;
    color: #111111 !important;
    margin: 0 !important;
    padding: 0 !important;
    font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    letter-spacing: -0.2px !important;
    white-space: nowrap !important;
  }

  .wallet-add-page .custom-header-spacer {
    width: 32px !important;
    height: 32px !important;
    flex-shrink: 0 !important;
    display: flex !important;
    align-items: center !important;
    justify-content: flex-end !important;
  }

  .wallet-add-page .form-content {
    flex: 1 1;
  }

  .wallet-add-page .form-rowrap {
    background: #fff;
    margin-top: 10px;
  }

  .wallet-add-page .form-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 20px 16px;
    border-bottom: 1px solid #f2f2f2;
  }

  .wallet-add-page .label {
    font-size: 14px;
    font-weight: 400;
    color: #000;
    width: 100px;
  }

  .wallet-add-page .network-display {
    display: flex;
    align-items: center;
    font-weight: 400;
    font-size: 14px;
    color: #111;
  }

  .wallet-add-page .network-logo {
    width: 20px;
    height: 20px;
    margin-right: 8px;
    object-fit: contain;
  }

  .wallet-add-page .address-input {
    flex: 1 1;
    border: none;
    outline: none;
    font-family: "Mona Sans", sans-serif;
    font-size: 15px;
    color: #333;
    padding: 0;
  }

  .wallet-add-page .address-input::placeholder {
    color: #d1d1d1;
    font-weight: 400;
  }

  .wallet-add-page .action-container {
    padding: 30px 20px 0;
  }

  .wallet-add-page .commit-btn {
    width: 100%;
    padding: 12px 15px;
    border-radius: 30px;
    border: none;
    background-color: #e5e5e5;
    color: #fff;
    font-size: 17px;
    font-weight: 600;
    cursor: not-allowed;
    transition: all 0.2s ease;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }

  .wallet-add-page .commit-btn.commit-btn-enabled {
    background: linear-gradient(180deg, #00d07d 0%, #00a863 50%, #00874e 100%);
    color: #fff;
    box-shadow: 0 6px 18px rgba(0, 168, 99, 0.3);
    cursor: pointer;
  }

  .wallet-add-page .warning-box {
    background-color: #f7f7f7;
    padding: 25px 20px;
    flex-grow: 1;
  }

  .wallet-add-page .warning-text {
    color: #a1a1a1;
    font-size: 14px;
    line-height: 1.6;
    font-weight: 600;
    margin: 0;
  }

  .wallet-add-page .status-banner.error {
    display: flex;
    align-items: flex-start;
    gap: 9px;
    background-color: #fef2f2;
    border: 1px solid #fecaca;
    color: #b91c1c;
    padding: 11px 13px;
    border-radius: 12px;
    font-size: 13px;
    font-weight: 500;
    line-height: 1.45;
    margin-bottom: 14px;
  }

  .wallet-add-page .success-overlay {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.45);
    backdrop-filter: blur(2px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    z-index: 9998;
    animation: walletFadeIn 0.18s ease-out;
  }

  .wallet-add-page .success-modal {
    width: min(320px, calc(100vw - 32px));
    background: #ffffff;
    border-radius: 20px;
    padding: 26px 22px 22px;
    text-align: center;
    box-shadow: 0 20px 40px -12px rgba(0, 0, 0, 0.22);
    animation: walletScaleIn 0.2s ease-out;
  }

  .wallet-add-page .success-icon-wrap {
    width: 54px;
    height: 54px;
    border-radius: 50%;
    background: #ecfdf5;
    color: #10b981;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0 auto 14px;
    box-shadow: 0 0 0 6px #f0fdf4;
  }

  .wallet-add-page .success-title {
    margin: 0 0 6px;
    font-size: 17px;
    font-weight: 700;
    color: #0f172a;
    letter-spacing: -0.2px;
  }

  .wallet-add-page .success-subtitle {
    margin: 0;
    font-size: 13px;
    font-weight: 400;
    color: #64748b;
    line-height: 1.5;
  }

  @keyframes walletFadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  @keyframes walletScaleIn {
    from { opacity: 0; transform: scale(0.94); }
    to { opacity: 1; transform: scale(1); }
  }
`;

function WalletAddContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currencyParam = searchParams.get("currency");
  const currency = currencyParam === "PAYX" ? "PAYX" : "USDT";

  const [address, setAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [statusType, setStatusType] = useState("");
  const [checkingAuth, setCheckingAuth] = useState(true);
  const redirectTimerRef = useRef(null);

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      router.replace("/login");
    }
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, [router]);

  const handleCommit = async () => {
    if (!address) return;
    setSubmitting(true);
    setMessage("");
    setStatusType("");

    const result = await postJson(
      "/api/crypto-wallets",
      { address: address.trim(), network: "TRC20", currency, label: "" },
      { token: localStorage.getItem("token"), fallback: "Failed to add crypto wallet" }
    );

    if (result.ok) {
      setStatusType("success");
      setMessage("Wallet added successfully!");
      if (result.data.wallet) {
        localStorage.setItem("selectedWallet", JSON.stringify(result.data.wallet));
      }
      // Stays disabled through the redirect, so the wallet can't be added twice
      redirectTimerRef.current = setTimeout(() => {
        router.push(currency ? `/wallet?currency=${currency}` : "/wallet");
      }, 1500);
      return;
    }

    setStatusType("error");
    // When the server never answered, the wallet may have been saved anyway
    setMessage(result.status === 0 ? `${result.error} Check your wallets before adding it again.` : result.error);
    setSubmitting(false);
  };

  return (
    <div className="wallet-add-page phone-container">
      <style dangerouslySetInnerHTML={{ __html: WALLET_ADD_PAGE_CSS }} />

      <header className="custom-page-header">
        <button
          type="button"
          onClick={() => handleBack(router, currency ? `/wallet?currency=${currency}` : "/wallet")}
          className="custom-header-back"
          aria-label="Back"
        >
          <img src="/images/back-btn.png" alt="Back" />
        </button>
        <h1 className="custom-header-title">Bind wallet address</h1>
        <div className="custom-header-spacer" />
      </header>

      <div className="form-content">
        <div className="form-rowrap">
          <div className="form-row">
            <span className="label">Network</span>
            <div className="network-display">
              <img
                src={currency === "PAYX" ? "/images/payx.jpg" : "/images/tb-ic1.png"}
                alt={currency}
                className="network-logo"
              />
              TRC20–{currency}
            </div>
          </div>

          <div className="form-row" style={{ alignItems: "flex-start" }}>
            <span className="label">
              Wallet
              <br />
              address
            </span>
            <textarea
              className="address-input"
              placeholder="Please enter wallet address"
              rows={2}
              style={{ resize: "none", backgroundColor: "#ffffff" }}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>
        </div>

        <div className="action-container" style={{ paddingBottom: 0 }}>
          <button
            className={address ? "commit-btn commit-btn-enabled" : "commit-btn"}
            onClick={handleCommit}
            disabled={!address || submitting}
          >
            {submitting ? "Adding..." : <><Check size={19} strokeWidth={3} aria-hidden="true" /> Commit</>}
          </button>
        </div>

        <div className="warning-box">
          {statusType === "error" && message && (
            <div className="status-banner error" role="alert">
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: "1px" }} />
              <span>{message}</span>
            </div>
          )}
          <p className="warning-text">
            Please check the information carefully before submission. If transfer
            issues occur due to incorrect information provided by user, it is the
            user's own responsibility.
          </p>
        </div>
      </div>

      {statusType === "success" && (
        <div className="success-overlay" role="status" aria-live="polite">
          <div className="success-modal">
            <div className="success-icon-wrap">
              <CheckCircle2 size={28} strokeWidth={2.2} />
            </div>
            <h3 className="success-title">Wallet Added Successfully</h3>
            <p className="success-subtitle">
              Your TRC20–{currency} wallet address has been saved. Redirecting…
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function WalletAddPage() {
  return (
    <Suspense fallback={<WalletAddSkeleton />}>
      <WalletAddContent />
    </Suspense>
  );
}
