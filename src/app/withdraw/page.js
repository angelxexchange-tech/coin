"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { WithdrawSkeleton } from "../components/Skeletons";
import TrustSupportBanner from "../components/TrustSupportBanner";
import useSettings from "../components/useSettings";
import UsdtIcon from "../components/UsdtIcon";
import { handleBack } from "../lib/navigation";
import { getJson, postJson } from "@/lib/apiMessages";
import { Check, ChevronDown, CircleHelp, Copy, Info } from "lucide-react";

const WITHDRAW_PAGE_CSS = `
  @import url("https://fonts.googleapis.com/css2?family=Mona+Sans:ital,wght@0,200..900;1,200..900&display=swap");

  .withdraw-container {
    background-color: #ffffff;
    min-height: 100vh;
    color: #111;
    font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    max-width: 375px;
    margin: 0 auto;
    position: relative;
    box-sizing: border-box;
  }

  .withdraw-container *,
  .withdraw-container input,
  .withdraw-container button,
  .withdraw-container select,
  .withdraw-container textarea {
    font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    box-sizing: border-box;
  }

  .withdraw-container .custom-page-header {
    display: flex !important;
    align-items: center !important;
    justify-content: space-between !important;
    height: 46px !important;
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

  .withdraw-container .custom-header-back {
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

  .withdraw-container .custom-header-back img {
    width: 18px !important;
    height: 18px !important;
    object-fit: contain !important;
    display: block !important;
  }

  .withdraw-container .custom-header-title {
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

  .withdraw-container .custom-header-spacer {
    width: 32px !important;
    height: 32px !important;
    flex-shrink: 0 !important;
    display: flex !important;
    align-items: center !important;
    justify-content: flex-end !important;
  }

  .withdraw-container .pro-banners {
    width: 100%;
    overflow: hidden;
    line-height: 0;
  }

  .withdraw-container .pro-info {
    display: flex;
    align-items: center;
  }

  .withdraw-container .pro-info img.avatars {
    width: 100%;
    display: block;
  }

  .withdraw-container .main-content {
    padding: 24px 14px 90px;
  }

  .withdraw-container .content-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 24px;
  }

  .withdraw-container .select-address-header {
    border-top: 0px solid #e3e3e3;
    border-bottom: 1px solid #e3e3e3;
    padding: 0px 0 12px;
    margin-bottom: 16px;
  }

  .withdraw-container .label-bold {
    font-size: 14px;
    font-weight: 700;
    margin: 0;
    color: #111;
    font-family: "Mona Sans", sans-serif;
  }

  .withdraw-container .add-icon {
    width: 44px;
    height: auto;
    display: block;
    cursor: pointer;
  }

  .withdraw-container .content-row.currency-row {
    margin-bottom: 20px;
  }

  .withdraw-container .field-label {
    font-size: 14px;
    color: #393939;
    margin-bottom: 12px;
    display: block;
    font-family: "Mona Sans", sans-serif;
    font-weight: 400;
  }

  .withdraw-container .currency-badges {
    display: flex;
    gap: 10px;
  }

  .withdraw-container .badge {
    display: flex;
    align-items: center;
    padding: 6px 12px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 700;
    border: 1px solid #e5e5e5;
    position: relative;
    cursor: pointer;
    color: #111;
    background-color: #fff;
    font-family: "Mona Sans", sans-serif;
    user-select: none;
  }

  .withdraw-container .badge img {
    width: 14px;
    height: 14px;
    margin-right: 6px;
    display: inline-block;
    vertical-align: middle;
  }

  .withdraw-container .badge.active {
    background-color: #ffffff;
    border: 1px solid #00a863;
  }

  .withdraw-container .badge .y-icon-badge {
    display: none;
    position: absolute;
    right: 0;
    bottom: 0;
    width: 18px;
    height: 16px;
    background: linear-gradient(180deg, #00d07d 0%, #00a863 50%, #00874e 100%);
    border-top-left-radius: 9px;
    border-bottom-right-radius: 3px;
    align-items: center;
    justify-content: center;
    pointer-events: none;
  }

  .withdraw-container .badge.active .y-icon-badge {
    display: flex;
  }

  .withdraw-container .network-info {
    display: flex;
    width: 100%;
    justify-content: space-between;
    align-items: center;
    border-top: 1px solid #e3e3e3;
    padding-top: 15px;
    padding-bottom: 15px;
    border-bottom: 1px solid #e3e3e3;
    margin-bottom: 15px;
    margin-top: 0px;
    font-family: "Mona Sans", sans-serif;
  }

  .withdraw-container .network-info .left {
    font-size: 14px;
    color: #393939;
    font-family: "Mona Sans", sans-serif;
  }

  .withdraw-container .network-info .right {
    display: flex;
    align-items: center;
    font-size: 14px;
    color: #333;
    font-family: "Mona Sans", sans-serif;
  }

  .withdraw-container .network-info .right img.icon {
    max-width: 22px;
    margin-right: 3px;
    display: inline-block;
    vertical-align: middle;
  }

  .withdraw-container .wallet-display-section {
    margin-bottom: 24px;
  }

  .withdraw-container .wallet-section-heading,
  .withdraw-container .withdraw-amount-heading {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0 0 8px;
    color: #172033;
    font-weight: 700;
  }

  .withdraw-container .wallet-section-heading svg,
  .withdraw-container .withdraw-amount-heading svg {
    color: #00a863;
    flex-shrink: 0;
  }

  .withdraw-container .wallet-address-box,
  .withdraw-container .withdraw-amount-box {
    display: flex;
    align-items: center;
    width: 100%;
    min-height: 39px;
    gap: 12px;
    border: 1.5px solid #e5e7eb;
    border-radius:8px;
    background: #f9fafb;
    padding: 4px 10px;
    box-sizing: border-box;
  }

  .withdraw-container .address-rw {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .withdraw-container .address-rw .left {
    width: 90%;
  }

  .withdraw-container .wallet-address {
    font-size: 12px;
    font-weight: 500;
    overflow-wrap: anywhere;
    line-height: 1.35;
    color: #172033;
    font-family: "Mona Sans", sans-serif;
  }

  .withdraw-container .addr-link {
    display: flex;
    align-items: center;
    justify-content: center;
    color: #00a863;
    flex-shrink: 0;
    background: transparent;
    border: none;
    padding: 0;
    cursor: pointer;
    position: relative;
  }

  .withdraw-container .copy-toast {
    position: absolute;
    right: 0;
    bottom: calc(100% + 6px);
    background: #172033;
    color: #ffffff;
    font-size: 11px;
    font-weight: 600;
    padding: 3px 8px;
    border-radius: 6px;
    white-space: nowrap;
    pointer-events: none;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
  }

  .withdraw-container .addr-link img {
    width: 22px;
    height: auto;
    display: block;
  }

  .withdraw-container .wallet-address-box .addr-link svg {
    width: 22px;
    height: 22px;
  }

  .withdraw-container .wallet-address-box .left {
    flex: 1;
    min-width: 0;
  }

  .withdraw-container .withdraw-amount-box .amount-input {
    min-width: 0;
    padding: 5px 0 !important;
    margin: 0 !important;
    font-size: 15px !important;
    line-height: 1.25 !important;
  }

  .withdraw-container .withdraw-amount-box .amount-input::placeholder {
    color: #9ca3af !important;
    font-size: 15px !important;
  }

  .withdraw-container .withdraw-amount-box .usdt-suffix {
    gap: 8px;
    flex-shrink: 0;
    font-size: 14px;
  }

  .withdraw-container .withdraw-amount-box .usdt-suffix img {
    width: 26px;
    height: 26px;
    margin: 0;
    border-radius: 50%;
  }

  .withdraw-container .withdraw-amount-box .usdt-suffix svg {
    color: #145b43;
  }

  .withdraw-container .add-wallet > a {
    display: flex;
    justify-content: center;
    align-items: center;
    color: #000;
    border: 2px dotted #80e9bb;
    padding: 18px 0;
    border-radius: 5px;
    margin-top: 20px;
    font-weight: 600;
    gap: 4px;
    max-width: 100%;
    margin: 10px auto 10px;
    font-family: "Mona Sans", sans-serif;
    text-decoration: none;
  }

  .withdraw-container .add-wallet img.icon {
    width: 20px;
    margin-right: 6px;
  }

  .withdraw-container .amount-input-section {
    margin-bottom: 15px;
  }

  .withdraw-container .input-group {
    display: flex;
    align-items: center;
    border-bottom: 1px solid #e5eee9;
    padding-bottom: 10px;
  }

  .withdraw-container .input-group.withdraw-amount-box {
    border: 1.5px solid #e5e7eb;
    border-radius: 8px;
    background: #f9fafb;
    padding: 4px 10px;
    box-shadow: none;
  }

  .withdraw-container .amount-input {
    flex: 1;
    border: none !important;
    outline: none !important;
    box-shadow: none !important;
    font-size: 14px !important;
    font-weight: 400 !important;
    font-family: "Mona Sans", sans-serif !important;
    background-color: transparent !important;
    padding: 8px 0 !important;
    color: #111 !important;
  }

  .withdraw-container .amount-input::placeholder {
    color: #d1d1d1 !important;
    font-size: 14px !important;
    font-family: "Mona Sans", sans-serif !important;
  }

  .withdraw-container .usdt-suffix {
    display: flex;
    align-items: center;
    font-weight: 700;
    font-size: 14px;
    color: #111;
    font-family: "Mona Sans", sans-serif;
  }

  .withdraw-container .usdt-suffix img {
    width: 16px;
    height: 16px;
    margin-right: 6px;
  }

  .withdraw-container .input-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    padding: 4px 10px;
    border-radius: 18px;
    background: #e6f8f1;
    font-size: 14px;
    font-family: "Mona Sans", sans-serif;
    box-sizing: border-box;
  }

  .withdraw-container .available-text {
    color: #172033;
    font-weight: 500;
    display: flex;
    align-items: center;
    font-size: 13px;
    font-family: "Mona Sans", sans-serif;
    cursor: pointer;
    gap: 5px;
    white-space: nowrap;
  }

  .withdraw-container .available-text .available-info-icon {
    color: #ffffff;
    background: #2874df;
    border-radius: 50%;
    padding: 2px;
    box-sizing: content-box;
  }

  .withdraw-container .available-text strong {
    color: #00874e;
    font-size: 14px;
    font-weight: 700;
  }

  .withdraw-container .available-text .available-help-icon {
    color: #ffffff;
    background: #18b982;
    border-radius: 50%;
    margin-left: -2px;
  }

  .withdraw-container .mini-icon {
    width: 13px;
    height: 13px;
    margin-left: 4px;
  }

  .withdraw-container .fee-text {
    color: #172033;
    font-size: 13px;
    font-family: "Mona Sans", sans-serif;
    display: flex;
    align-items: center;
    gap: 5px;
    white-space: nowrap;
  }

  .withdraw-container .fee-text svg {
    color: #74808a;
    flex-shrink: 0;
  }

  .withdraw-container .input-footer-divider {
    width: 2px;
    height: 25px;
    background: #22b982;
    flex-shrink: 0;
  }

  .withdraw-container .confirm-btn {
    width: 100%;
    height: 48px;
    padding: 0 18px;
    border-radius: 9999px;
    border: none;
    background: linear-gradient(180deg, #00d07d 0%, #00a863 50%, #00874e 100%);
    color: #ffffff;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    font-family: "Mona Sans", sans-serif;
    transition: all 0.2s ease;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    box-shadow: 0 6px 18px rgba(0, 168, 99, 0.32);
  }

  .withdraw-container .confirm-btn .confirm-btn-label {
    display: inline-flex;
    align-items: center;
    gap: 10px;
  }

  .withdraw-container .confirm-btn .confirm-btn-arrow {
    position: absolute;
    right: 4px;
    top: 4px;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: rgba(0, 104, 60, 0.55);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .withdraw-container .confirm-btn:disabled {
    opacity: 0.65;
    cursor: not-allowed;
  }
`;

function WithdrawContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const settings = useSettings();
  const supportUrl = settings?.supportUrl;
  const currencyParam = searchParams?.get("currency");
  const [currency, setCurrency] = useState(currencyParam === "PAYX" ? "PAYX" : "USDT");
  const [wallets, setWallets] = useState([]);
  const [selectedWallet, setSelectedWallet] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(true);
  const [balance, setBalance] = useState(0);
  const [copied, setCopied] = useState(false);

  const fetchWallets = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) return;
    const result = await getJson("/api/crypto-wallets", { token });

    // Only a successful empty list means the user has no wallets. A failed read used to
    // fall through here and clear the wallet they had chosen.
    if (result.ok) {
      const wallets = result.data.wallets || [];
      if (wallets.length > 0) {
        setWallets(wallets.map((w) => ({ ...w, currency: w.currency || "USDT" })));
      } else {
        setWallets([]);
        setSelectedWallet(null);
        localStorage.removeItem("selectedWallet");
      }
    }
    setLoading(false);
  }, []);

  const fetchBalance = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) return;
    const result = await getJson("/api/wallet", { token });
    if (result.ok) setBalance(result.data.usdtAvailable || 0);
  }, []);

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      router.replace("/login");
    }
    fetchWallets();
    fetchBalance();
  }, [router, fetchWallets, fetchBalance]);

  useEffect(() => {
    if (wallets.length > 0) {
      let found = null;
      const saved = localStorage.getItem("selectedWallet");
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (parsed && parsed.id && parsed.id !== "default") {
            found = wallets.find((w) => w.id === parsed.id);
          } else {
            localStorage.removeItem("selectedWallet");
          }
        } catch (e) {
          localStorage.removeItem("selectedWallet");
        }
      }

      if (found) {
        setSelectedWallet(found);
        if ((found.currency || "USDT") !== currency) {
          setCurrency(found.currency || "USDT");
        }
      } else {
        const matchCurr = wallets.find((w) => (w.currency || "USDT") === currency);
        setSelectedWallet(matchCurr || null);
        if (matchCurr) {
          localStorage.setItem("selectedWallet", JSON.stringify(matchCurr));
        } else {
          localStorage.removeItem("selectedWallet");
        }
      }
    } else {
      setSelectedWallet(null);
      localStorage.removeItem("selectedWallet");
    }
  }, [wallets]);

  const handleCurrencyChange = (curr) => {
    setCurrency(curr);
    if (wallets.length > 0) {
      const found = wallets.find((w) => (w.currency || "USDT") === curr);
      setSelectedWallet(found || null);
      if (found) {
        localStorage.setItem("selectedWallet", JSON.stringify(found));
      } else {
        localStorage.removeItem("selectedWallet");
      }
    } else {
      setSelectedWallet(null);
      localStorage.removeItem("selectedWallet");
    }
  };

  const handleCopyAddress = async (e) => {
    e.stopPropagation();
    const addr = selectedWallet?.address;
    if (!addr) return;
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(addr);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const area = document.createElement("textarea");
        area.value = addr;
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
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleConfirm = async () => {
    if (!amount || !selectedWallet) return;
    setSubmitting(true);
    const token = localStorage.getItem("token");
    try {
      const result = await postJson(
        "/api/sell-usdt",
        {
          amount: parseFloat(amount),
          walletId: selectedWallet.id && selectedWallet.id !== "default" ? selectedWallet.id : undefined,
          address: selectedWallet.address,
          currency,
          network: selectedWallet.network || "TRC20",
        },
        { token, fallback: "Failed to submit withdrawal" }
      );

      const data = result.data;
      if (result.ok) {
        setAmount("");
        fetchBalance();
        router.push("/withdraw-history");
        return;
      }
      // A timed-out request may still have been placed, so send the user to check
      alert(result.status === 0 ? `${result.error} Check your withdrawal history before trying again.` : result.error);
      fetchBalance();
    } finally {
      setSubmitting(false);
    }
  };

  const isWalletActiveForCurrency = Boolean(
    selectedWallet &&
    selectedWallet.address &&
    (selectedWallet.currency || "USDT") === currency
  );

  return (
    <div className="withdraw-container page-wrappers page-wrapper-ex home-wrapperss setting-wrapper">
      <style dangerouslySetInnerHTML={{ __html: WITHDRAW_PAGE_CSS }} />

      <header className="custom-page-header">
        <button
          type="button"
          onClick={() => handleBack(router, "/home")}
          className="custom-header-back"
          aria-label="Back"
        >
          <img src="/images/back-btn.png" alt="back" />
        </button>
        <h1 className="custom-header-title">Withdraw USDT</h1>
        <Link href="/withdraw-history" className="custom-header-spacer" style={{ textDecoration: "none" }}>
          <img src="/images/undo.png" alt="history" style={{ width: "20px", height: "20px", objectFit: "contain" }} />
        </Link>
      </header>

      <div className="pro-banners">
        <div className="pro-info">
          <img src="/images/top-bnr.png" alt="pro" style={{ width: "100%" }} className="avatars" />
        </div>
      </div>

      <div className="main-content">
        <div className="content-row select-address-header">
          <h4
            className="label-bold"
            style={{ cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "6px" }}
            onClick={() => router.push(`/wallet?currency=${currency}`)}
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 64 64"
              fill="none"
              aria-hidden="true"
              style={{ width: "22px", height: "22px", flexShrink: 0 }}
            >
              <defs>
                <linearGradient id="selectAddressDepositTheme" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#00d07d" />
                  <stop offset="50%" stopColor="#00a863" />
                  <stop offset="100%" stopColor="#00874e" />
                </linearGradient>
              </defs>
              {/* Bills sticking out of wallet */}
              <polygon points="18,18 42,4 46,9 26,18" fill="url(#selectAddressDepositTheme)" />
              <polygon points="27,18 50,7 56,18 49,18 46,13 34,18" fill="url(#selectAddressDepositTheme)" />
              {/* Wallet body */}
              <rect x="11" y="19" width="49" height="36" rx="7" fill="url(#selectAddressDepositTheme)" />
              {/* Wallet clasp */}
              <rect
                x="42"
                y="31"
                width="19"
                height="12"
                rx="6"
                fill="url(#selectAddressDepositTheme)"
                stroke="#ffffff"
                strokeWidth="2.5"
              />
              <circle cx="48" cy="37" r="2.3" fill="#ffffff" />
              {/* Coin stack */}
              <ellipse cx="11" cy="54" rx="9.5" ry="4" fill="#00d07d" stroke="#ffffff" strokeWidth="2" />
              <ellipse cx="11" cy="49" rx="9.5" ry="4" fill="#00d07d" stroke="#ffffff" strokeWidth="2" />
              <ellipse cx="11" cy="44" rx="9.5" ry="4" fill="#00d07d" stroke="#ffffff" strokeWidth="2" />
              <ellipse cx="11" cy="39" rx="9.5" ry="4" fill="#00d07d" stroke="#ffffff" strokeWidth="2" />
              <ellipse cx="11" cy="34" rx="9.5" ry="4" fill="#18c98b" stroke="#ffffff" strokeWidth="2" />
              {/* Front dollar coin */}
              <circle cx="24" cy="48" r="12.5" fill="#00d07d" stroke="#ffffff" strokeWidth="2.5" />
              <path d="M24 40.5V55.5" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
              <path
                d="M27.2 44.2C27.2 42.6 25.8 41.8 24 41.8C22.2 41.8 20.8 42.7 20.8 44.2C20.8 45.8 22.2 46.5 24 47.1C25.8 47.7 27.4 48.5 27.4 50.3C27.4 52 25.9 53 24 53C22.1 53 20.7 52 20.7 50.4"
                stroke="#ffffff"
                strokeWidth="2.2"
                strokeLinecap="round"
                fill="none"
              />
            </svg>
            Select address
          </h4>
          <Link href={`/wallet?currency=${currency}`}>
            <img src="/images/add-wallet-icon.jpg" alt="add" className="add-icon" />
          </Link>
        </div>

        <div className="content-row currency-row">
          <span style={{ margin: 0 }} className="field-label">
            Currency
          </span>
          <div className="currency-badges">
            <div
              onClick={() => handleCurrencyChange("PAYX")}
              className={`badge badge-PAYX tb ${currency === "PAYX" ? "active" : ""}`}
            >
              <img src="/images/payx.jpg" alt="payx" /> PAYX
              <span className="y-icon-badge" aria-hidden="true">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </span>
            </div>
            <div
              onClick={() => handleCurrencyChange("USDT")}
              className={`badge badge-USDT tb ${currency === "USDT" ? "active" : ""}`}
            >
              <UsdtIcon size={14} style={{ marginRight: "6px" }} /> USDT
              <span className="y-icon-badge" aria-hidden="true">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </span>
            </div>
          </div>
        </div>

        {isWalletActiveForCurrency ? (
          <>
            <div className="network-info dflex">
              <div className="left">Network</div>
              <div className="right">
                <img src="/images/tb-ic1.png" className="icon" alt="" /> {selectedWallet.network || "TRC20"}{" "}
                {selectedWallet.label && `(${selectedWallet.label})`}
              </div>
            </div>
            <div className="wallet-display-section">
              <div className="wallet-section-heading">
                <svg width="24" height="24" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                  <path d="M7 11V7.5A3.5 3.5 0 0 1 10.5 4H23a3 3 0 0 1 3 3v4" stroke="#00874e" strokeWidth="2.8" strokeLinecap="round" />
                  <path d="M4 11.5A3.5 3.5 0 0 1 7.5 8H25a3 3 0 0 1 3 3v13a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-12.5Z" fill="#18c98b" />
                  <path d="M21 16h6a3 3 0 0 1 0 6h-6a3 3 0 0 1 0-6Z" fill="#00874e" />
                  <circle cx="23" cy="19" r="1" fill="#ffffff" />
                </svg>
                <span>Wallet Address</span>
              </div>
              <div
                className="d-flex address-rw wallet-address-box"
                onClick={() => router.push(`/wallet?currency=${currency}`)}
                style={{ cursor: "pointer"  }}
              >
                <div className="left">
                  <div className="wallet-address">{selectedWallet.address}</div>
                </div>
                <div className="right">
                  <button
                    type="button"
                    className="addr-link"
                    onClick={handleCopyAddress}
                    aria-label="Copy wallet address"
                    title="Copy wallet address"
                  >
                    {copied ? (
                      <>
                        <Check size={28} aria-hidden="true" />
                        <span className="copy-toast">Copied!</span>
                      </>
                    ) : (
                      <Copy size={28} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="add-wallet">
            <Link href={`/wallet/add?currency=${currency}`} className="addr-link">
              <img src="/images/add-btn.jpg" className="icon" alt="" />
              Add wallet address
            </Link>
          </div>
        )}

        <div className="amount-input-section">
          <div className="withdraw-amount-heading">
            <svg width="24" height="24" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <ellipse cx="13" cy="7" rx="11" ry="4" fill="#18c98b" />
              <path d="M2 7v5c0 2.2 4.9 4 11 4 2.6 0 5-.4 7-1v-5c0 2.2-4.9 4-11 4S2 12.2 2 10V7Z" fill="#00a863" />
              <path d="M2 15v5c0 2.2 4.9 4 11 4 1.7 0 3.3-.2 4.7-.5a8 8 0 0 1-.7-3.3c0-1.6.5-3.1 1.3-4.3-1.8.7-4.2 1.1-7.3 1.1-6.1 0-11-1.8-11-4Z" fill="#00874e" />
              <path d="M2 23v3c0 2.2 4.9 4 11 4 2.1 0 4.1-.3 5.7-.8a8 8 0 0 1-2.5-4.9c-1 .5-2.2.7-3.2.7-6.1 0-11-1.8-11-4Z" fill="#00a863" />
              <circle cx="24" cy="22" r="7" fill="#18c98b" />
              <circle cx="24" cy="22" r="2" fill="#ffffff" />
            </svg>
            <span>Withdraw Amount</span>
          </div>
          <div className="input-group withdraw-amount-box">
            <input
              type="text"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="amount-input"
              aria-label="Withdraw amount"
            />
            <div className="usdt-suffix sss">
              {currency === "PAYX" ? (
                <img src="/images/payx.jpg" alt={currency} />
              ) : (
                <UsdtIcon size={24} />
              )}{" "}
              {currency}
              <ChevronDown size={20} strokeWidth={2.5} aria-hidden="true" />
            </div>
          </div>
          <div className="input-footer">
            <span
              className="available-text"
              onClick={() => balance > 0 && setAmount(String(balance))}
              style={{ cursor: "pointer" }}
            >
              <Info className="available-info-icon" size={16} aria-hidden="true" />
              <span>Available:</span>
              <strong>{balance.toFixed(2)}</strong>
              <CircleHelp className="available-help-icon" size={18} fill="#18b982" aria-hidden="true" />
            </span>
            <span className="input-footer-divider" aria-hidden="true" />
            <span className="fee-text">
              <svg width="24" height="24" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                <ellipse cx="12" cy="8" rx="9" ry="3.5" fill="#8b9298" />
                <path d="M3 8v4c0 2 4 3.5 9 3.5 2.1 0 4-.3 5.6-.8a7 7 0 0 1 2.3-3.2V8c0 2-4 3.5-9 3.5S3 10 3 8Z" fill="#7b838a" />
                <path d="M3 15v4c0 2 4 3.5 9 3.5 1.4 0 2.7-.1 3.8-.4.1-1.1.5-2.1 1-3-.8.2-2.4.4-4.8.4-5 0-9-1.5-9-3.5V15Z" fill="#686f75" />
                <path d="M3 22v2c0 2 4 3.5 9 3.5 1.5 0 3-.2 4.2-.5a7 7 0 0 1-1.4-2.6c-.9.2-1.8.3-2.8.3-5 0-9-1.5-9-3.5Z" fill="#7b838a" />
                <circle cx="23" cy="22" r="7" fill="#7b838a" />
                <circle cx="23" cy="22" r="2" fill="#ffffff" />
              </svg>
              Refund Fee: 1 USDT
            </span>
          </div>
        </div>

        <button
          disabled={!amount || !selectedWallet || submitting}
          onClick={handleConfirm}
          className="confirm-btn"
        >
          <span className="confirm-btn-label">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 16V4" />
              <path d="m7 9 5-5 5 5" />
              <path d="M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5" />
            </svg>
            <span style={{ fontSize: "16px", fontWeight: "600", color: "rgb(255, 255, 255)", textDecoration: "none", letterSpacing: "-0.2px", lineHeight: "1" }}>
              {submitting ? "Submitting..." : "Confirm"}
            </span>
          </span>
          <span className="confirm-btn-arrow" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14" />
              <path d="m13 6 6 6-6 6" />
            </svg>
          </span>
        </button>
        <TrustSupportBanner supportUrl={supportUrl} />
      </div>
    </div>
  );
}

export default function Withdraw() {
  return (
    <Suspense fallback={<WithdrawSkeleton />}>
      <WithdrawContent />
    </Suspense>
  );
}
