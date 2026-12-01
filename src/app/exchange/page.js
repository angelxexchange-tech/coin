"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import useSettings from "../components/useSettings";
import { effectiveRate, inrPayout } from "../lib/rates";
import { ExchangeSkeleton } from "../components/Skeletons";
import { getJson, postJson } from "@/lib/apiMessages";
import { useToast } from "../components/ToastProvider";
import {
  ArrowLeftRight,
  Clock,
  User,
  Plus,
  Copy,
  Check,
  CreditCard,
  CheckCircle2,
  Landmark,
  Wallet,
  TrendingUp,
  Zap,
  ShieldCheck,
  Headphones,
  ChevronDown
} from "lucide-react";

const maskMobile = (mobile) => {
  if (!mobile) return "**********";
  const digits = String(mobile).replace(/\D/g, "").slice(-10);
  if (digits.length >= 5) {
    return `${digits.slice(0, 3)}****${digits.slice(-3)}`;
  }
  return mobile;
};

const EXCHANGE_PAGE_CSS = `
  html, body {
    overflow-y: auto !important;
    -webkit-overflow-scrolling: touch !important;
    height: auto !important;
    background: #f6f8fb;
    font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
  }

  .exchange-page-wrapper,
  .exchange-page-wrapper * {
    font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    box-sizing: border-box;
  }

  .exchange-page-wrapper {
    max-width: 375px;
    width: 100%;
    margin: 0 auto;
    min-height: 100vh;
    background: #f6f8fb;
    position: relative;
    overflow-x: hidden;
  }

  .exchange-header-sticky {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 12px 12px;
    background: #ffffff;
    position: sticky;
    top: 0;
    z-index: 20;
    max-width: 375px;
    width: 100%;
    margin: 0 auto;
    box-sizing: border-box;
  }

  .exchange-redesign-container {
    color: #111827;
    max-width: 375px;
    width: 100%;
    margin: 0 auto;
    padding: 0;
    box-sizing: border-box;
    font-weight: 500;
  }

  /* Hero Banner */
  .hero-banner-wrapper {
    margin-bottom: 14px;
    width: 100%;
    border-radius: 8px;
    overflow: hidden;
    position: relative;
  }

  .hero-banner-img {
    width: 100%;
    height: auto;
    display: block;
    object-fit: cover;
  }

  /* Tabs Switcher */
  .exchange-tabs-bar {
    display: flex;
    align-items: stretch;
    background: #f1f5f9;
    border-radius: 18px 18px 0 0;
    padding: 0;
    position: relative;
    overflow: hidden;
  }

  .exchange-tab-btn {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 12px 16px;
    border: none;
    cursor: pointer;
    font-size: 15px;
    font-weight: 700;
    transition: all 0.2s ease;
    text-decoration: none;
    position: relative;
  }

  .exchange-tab-btn.active {
    background: linear-gradient(180deg, #00d07d 0%, #00a863 50%, #00874e 100%);
    color: #ffffff;
    border-top-left-radius: 18px;
    border-top-right-radius: 28px;
    z-index: 1;
    clip-path: polygon(0 0, calc(100% - 15px) 0, 100% 100%, 0 100%);
  }

  .exchange-tab-btn.inactive {
    background: #f1f5f9;
    color: #64748b;
    border-top-right-radius: 18px;
    z-index: 0;
  }

  .exchange-tab-btn.inactive:hover {
    color: #0f172a;
    background: #e9edf2;
  }

  /* Main Card Box */
  .exchange-main-card {
    background: #ffffff;
    padding: 10px;
    margin-bottom: 20px;
    position: relative;
    z-index: 2;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.04);
  }

  /* Section Headers */
  .section-label-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12px;
  }

  .section-label-left {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .section-label-title {
    font-size: 14px;
    font-weight: 600;
    color: #111827;
    margin: 0;
  }

  .add-payee-btn {
    width: 28px;
    height: 28px;
    border-radius: 6px;
    background: transparent;
    color: #000000;
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    cursor: pointer;
    transition: transform 0.15s ease, opacity 0.15s;
    text-decoration: none;
    flex-shrink: 0;
  }

  .add-payee-btn:hover {
    opacity: 0.8;
    transform: scale(1.06);
  }

  /* Payee Details Box */
  .payee-details-box {
    background: #f4f7f9;
    border: 1px solid #eef2f6;
    border-radius: 14px;
    padding: 0px 10px;
    margin-bottom: 18px;
  }

  .payee-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 5px 0;
    font-size: 13.5px;
  }

  .payee-row-label {
    color: #64748b;
    font-weight: 500;
  }

  .payee-row-val {
    color: #111827;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .copy-acc-btn {
    background: transparent;
    border: none;
    color: #111827;
    cursor: pointer;
    padding: 2px 4px;
    border-radius: 4px;
    display: inline-flex;
    align-items: center;
    transition: opacity 0.15s;
  }

  .copy-acc-btn:hover {
    opacity: 0.7;
  }

  .bank-selector-inline {
    background: transparent;
    border: none;
    font-size: 12px;
    font-weight: 500;
    color: #00a86b;
    cursor: pointer;
    outline: none;
    padding: 0;
  }

  /* Payment Method Row */
  .payment-method-options {
    display: flex;
    gap: 12px;
    margin-bottom: 20px;
  }

  .pm-option-btn {
    flex: 1;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 6px 12px;
    border-radius: 10px;
    font-size: 15px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.15s ease;
    border: 2px solid transparent;
    background: #f2f3f5;
    color: #111827;
  }

  .pm-option-btn.active {
    background: #ffffff;
    border-color: #00c076;
    color: #111827;
  }

  .pm-option-btn .y-icon-badge {
    position: absolute;
    right: 0;
    bottom: 0;
    width: 24px;
    height: 22px;
    background: #00c076;
    border-top-left-radius: 14px;
    border-bottom-right-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
  }

  .fast-badge {
    position: absolute;
    top: -9px;
    right: 8px;
    background: #ffcc00;
    color: #000000;
    font-size: 11px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 9999px;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
    letter-spacing: 0.1px;
    z-index: 2;
  }

  /* Amount Input */
  .usdt-input-container {
    display: flex;
    align-items: center;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 4px 6px;
    margin-bottom: 14px;
    transition: border-color 0.15s, box-shadow 0.15s;
  }

  .usdt-input-container:focus-within {
    border-color: #10b981;
    box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.1);
  }

  .usdt-input-field {
    flex: 1;
    border: none !important;
    outline: none !important;
    box-shadow: none !important;
    font-size: 16px;
    font-weight: 500;
    color: #0f172a;
    background: transparent !important;
    padding: 6px 0 !important;
    margin: 0 !important;
    margin-bottom: 0 !important;
    width: 100%;
    -moz-appearance: textfield !important;
    appearance: textfield !important;
  }

  .usdt-input-field::-webkit-outer-spin-button,
  .usdt-input-field::-webkit-inner-spin-button {
    -webkit-appearance: none !important;
    margin: 0 !important;
    display: none !important;
  }

  .exchange-page-wrapper input::-webkit-outer-spin-button,
  .exchange-page-wrapper input::-webkit-inner-spin-button {
    -webkit-appearance: none !important;
    margin: 0 !important;
    display: none !important;
  }

  .exchange-page-wrapper input[type=number] {
    -moz-appearance: textfield !important;
    appearance: textfield !important;
  }

  .usdt-input-field:focus {
    border: none !important;
    outline: none !important;
    box-shadow: none !important;
  }

  .usdt-input-field::placeholder {
    color: #94a3b8;
    font-weight: 400;
  }

  .usdt-badge-pill {
    display: flex;
    align-items: center;
    gap: 6px;
    padding-left: 0;
    border-left: none;
    font-size: 15px;
    font-weight: 700;
    color: #111827;
    cursor: default;
    user-select: none;
  }

  /* Quick Amount Preset Buttons */
  .percent-buttons-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    margin-bottom: 14px;
  }

  .percent-btn {
    background: #f1fbf6;
    border: 1px solid #c9f0dc;
    border-radius: 10px;
    padding: 7px 0;
    font-size: 13.5px;
    font-weight: 600;
    color: #111827;
    cursor: pointer;
    text-align: center;
    transition: all 0.15s ease;
  }

  .percent-btn:active {
    background: #dcf5e7;
    transform: scale(0.97);
  }

  /* Dual Balance & Rate Cards */
  .balance-rate-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin-bottom: 14px;
  }

  .stat-card-mint {
    background: #f0fbf6;
    border: 1px solid #d0f4e3;
    border-radius: 14px;
    padding: 6px 14px;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  .stat-card-header {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 6px;
    font-size: 12.5px;
    font-weight: 600;
    color: #111827;
  }

  .stat-card-value {
    font-size: 18px;
    font-weight: 600;
    color: #007a4d;
    letter-spacing: -0.3px;
  }

  /* You Will Receive Box */
  .receive-highlight-card {
    background: linear-gradient(180deg, #fffcf6 0%, #fffbf2 100%);
    border: 1px solid #fae8c8;
    border-radius: 14px;
    padding: 13px 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 18px;
    box-shadow: 0 3px 10px rgba(245, 158, 11, 0.05);
  }

  .receive-left-col {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .receive-coin-img {
    width: 44px;
    height: 44px;
    object-fit: contain;
    flex-shrink: 0;
  }

  .receive-info-col {
    display: flex;
    flex-direction: column;
  }

  .receive-label {
    font-size: 12.5px;
    font-weight: 600;
    color: #111827;
    margin-bottom: 2px;
  }

  .receive-amount-value {
    font-size: 22px;
    font-weight: 600;
    color: #007a4d;
    line-height: 1.1;
    letter-spacing: -0.5px;
  }

  .receive-divider-line {
    width: 1px;
    height: 42px;
    background: #f3e5c8;
    margin: 0 8px;
  }

  .receive-right-col {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .quick-transfer-badge {
    background: #00633d;
    color: #ffffff;
    font-size: 11.5px;
    font-weight: 700;
    padding: 5px 12px;
    border-radius: 9999px;
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }

  .quick-transfer-time {
    font-size: 12px;
    font-weight: 600;
    color: #111827;
    margin-top: 4px;
  }

  /* Action Button - 3D Glossy Gel Pill */
  .confirm-exchange-btn {
    width: 100%;
    padding: 10px 20px;
    border-radius: 9999px;
    border: none;
    background: linear-gradient(180deg, #00d07d 0%, #00a863 50%, #00874e 100%);
    color: #ffffff;
    font-size: 16px;
    font-weight: 700;
    letter-spacing: -0.2px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    cursor: pointer;
    margin-bottom: 18px;
    transition: transform 0.15s ease, box-shadow 0.15s ease;
  }

  .confirm-exchange-btn:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 8px 22px rgba(0, 168, 99, 0.45), inset 0 2.5px 2px rgba(255, 255, 255, 0.8), inset 0 -3px 3px rgba(0, 70, 30, 0.45);
  }

  .confirm-exchange-btn:active:not(:disabled) {
    transform: translateY(0);
  }

  .confirm-exchange-btn:disabled {
    background: #94a3b8;
    box-shadow: none;
    cursor: not-allowed;
    opacity: 0.85;
  }

  /* Trust Badges (Horizontal Pill Style) */
  .trust-pill-card {
    background-color: #ffffff;
    border-radius: 9999px;
    padding: 5px 7px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border: 1px solid #eef2f6;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.03);
    width: 100%;
    box-sizing: border-box;
    overflow: hidden;
  }

  .trust-pill-item {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
  }

  .trust-pill-title {
    font-size: 9.5px;
    font-weight: 600;
    color: #0f172a;
    letter-spacing: -0.2px;
    line-height: 1.15;
    text-align: left;
  }

  .trust-pill-divider {
    width: 1px;
    height: 18px;
    background-color: #e2e8f0;
    margin: 0 3px;
    flex-shrink: 0;
  }

  @media (max-width: 360px) {
    .trust-pill-card {
      padding: 6px 8px;
    }
    .trust-pill-title {
      font-size: 8.5px;
    }
    .trust-pill-divider {
      margin: 0 2px;
    }
  }
`;

/** Vector Tether (USDT) coin badge */
function UsdtCoinSvg({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }} aria-hidden="true">
      <defs>
        <linearGradient id="usdtThemeGrad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00d07d" />
          <stop offset="55%" stopColor="#00a863" />
          <stop offset="100%" stopColor="#00874e" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="11" fill="url(#usdtThemeGrad)" />
      <path
        d="M13.3 10.6V9.2H16.8V6.8H7.2V9.2H10.7V10.6C7.9 10.75 5.8 11.35 5.8 12.1C5.8 12.85 7.9 13.45 10.7 13.6V18.2H13.3V13.6C16.1 13.45 18.2 12.85 18.2 12.1C18.2 11.35 16.1 10.75 13.3 10.6ZM12 13.1C9.2 13.1 7.1 12.65 7.1 12.1C7.1 11.6 9.05 11.18 11.65 11.12V12.55C11.77 12.56 11.88 12.56 12 12.56C12.12 12.56 12.23 12.56 12.35 12.55V11.12C14.95 11.18 16.9 11.6 16.9 12.1C16.9 12.65 14.8 13.1 12 13.1Z"
        fill="#ffffff"
      />
    </svg>
  );
}

/** Circular badge with white classical bank building (green for NEFT, red for IMPS) */
function BankBadgeSvg({ color = "#00a863", size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }} aria-hidden="true">
      <circle cx="12" cy="12" r="11.5" fill={color} />
      <path d="M12 5.2L6.2 8.4H17.8L12 5.2Z" fill="#ffffff" />
      <circle cx="12" cy="7.1" r="0.65" fill={color} />
      <rect x="5.8" y="8.9" width="12.4" height="1.2" rx="0.3" fill="#ffffff" />
      <rect x="6.8" y="10.7" width="1.6" height="5.4" rx="0.2" fill="#ffffff" />
      <rect x="9.7" y="10.7" width="1.6" height="5.4" rx="0.2" fill="#ffffff" />
      <rect x="12.7" y="10.7" width="1.6" height="5.4" rx="0.2" fill="#ffffff" />
      <rect x="15.6" y="10.7" width="1.6" height="5.4" rx="0.2" fill="#ffffff" />
      <rect x="5.5" y="16.7" width="13" height="1.3" rx="0.4" fill="#ffffff" />
    </svg>
  );
}

/** Vector layered gold INR coin for You Will Receive card */
function GoldRupeeCoinSvg({ size = 42 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" fill="none" className="receive-coin-img" aria-hidden="true">
      <defs>
        <linearGradient id="goldCoinOuter" x1="6" y1="4" x2="38" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id="goldCoinInner" x1="10" y1="8" x2="34" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
      </defs>
      <circle cx="22" cy="22" r="20" fill="url(#goldCoinOuter)" />
      <circle cx="22" cy="22" r="16" fill="url(#goldCoinInner)" stroke="#fef9c3" strokeWidth="1.2" />
      <path d="M16.5 14.5H27.5M16.5 19H27.5M22.2 14.5C24.5 14.5 25.8 16 25.8 18C25.8 20.5 23.9 22 20.8 22H17.5L25.5 30" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Exchange() {
  const router = useRouter();
  const { showToast } = useToast() || {};
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(false);
  const [user, setUser] = useState(null);

  const settings = useSettings();
  const {
    rate,
    withdrawMin,
    withdrawMax,
    supportUrl,
  } = settings || {};

  const [activeTab, setActiveTab] = useState("exchange");
  const [usdtAmount, setUsdtAmount] = useState("");
  const [inrAmount, setInrAmount] = useState("");
  const [banks, setBanks] = useState([]);
  const [selectedBankId, setSelectedBankId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CMD"); // "CMD" or "IMPS"
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [balance, setBalance] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      setIsLoggedIn(true);
      fetchBanks(token);
      fetchBalance(token);

      getJson("/api/auth/me", { token }).then((result) => {
        if (result.ok) {
          setUser(result.data.user);
        }
      });
    }
    setCheckingAuth(false);
  }, []);

  const fetchBanks = async (token) => {
    const result = await getJson("/api/bank-card", { token });
    if (!result.ok) return;

    const bankList = result.data.banks || [];
    setBanks(bankList);
    if (bankList.length > 0) {
      const saved = bankList.find((b) => b.isSelected);
      setSelectedBankId((saved || bankList[0]).id);
    }
  };

  const fetchBalance = async (token) => {
    const result = await getJson("/api/wallet", { token });
    if (result.ok) setBalance(result.data.usdtAvailable || 0);
  };

  const handleUsdtChange = (e) => {
    const val = e.target.value;
    setUsdtAmount(val);
    if (val && !isNaN(val) && rate) {
      setInrAmount(inrPayout(parseFloat(val), settings).toFixed(2));
    } else {
      setInrAmount("");
    }
  };

  const handlePercentageSelect = (percent) => {
    if (!balance || balance <= 0) {
      setUsdtAmount("0");
      setInrAmount("0.00");
      return;
    }
    const calculated = (balance * percent) / 100;
    const cleanUsdt =
      calculated % 1 === 0 ? calculated.toString() : calculated.toFixed(2);
    setUsdtAmount(cleanUsdt);
    if (rate) {
      setInrAmount(inrPayout(parseFloat(cleanUsdt), settings).toFixed(2));
    }
  };

  const handleCopy = (text) => {
    if (!text) return;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
      setCopied(true);
      if (showToast) showToast("Account number copied!", "success");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSell = async () => {
    if (!isLoggedIn) {
      router.push("/login");
      return;
    }
    if (!usdtAmount || parseFloat(usdtAmount) <= 0) {
      const err = "Please enter a valid amount.";
      setMessage(err);
      if (showToast) showToast(err, "error");
      return;
    }
    if (withdrawMin > 0 && parseFloat(usdtAmount) < withdrawMin) {
      const err = `Minimum sell amount is ${withdrawMin} USDT.`;
      setMessage(err);
      if (showToast) showToast(err, "error");
      return;
    }
    if (withdrawMax > 0 && parseFloat(usdtAmount) > withdrawMax) {
      const err = `Maximum sell amount is ${withdrawMax} USDT.`;
      setMessage(err);
      if (showToast) showToast(err, "error");
      return;
    }
    if (parseFloat(usdtAmount) > balance) {
      const err = `Insufficient balance. Available: ${balance.toFixed(2)} USDT.`;
      setMessage(err);
      if (showToast) showToast(err, "error");
      return;
    }
    let selectedBank = banks.find((b) => b.id === selectedBankId) || banks[0];
    if (!selectedBank) {
      const err = "Please add a bank account before confirming exchange.";
      setMessage(err);
      if (showToast) showToast(err, "error");
      router.push("/bind-bank-card");
      return;
    }

    setLoading(true);
    setMessage("");

    const token = localStorage.getItem("token");

    const result = await postJson(
      "/api/admin/selling-request",
      {
        bank: selectedBank,
        amount: parseFloat(usdtAmount),
        paymentMethod,
      },
      { token, fallback: "Failed to submit exchange request" }
    );

    if (result.ok) {
      const successMsg = "✅ Selling request submitted successfully!";
      setMessage(successMsg);
      if (showToast) showToast(successMsg, "success");
      setUsdtAmount("");
      setInrAmount("");
      fetchBalance(token);
    } else {
      const errorMsg =
        result.status === 0
          ? `${result.error} Check your history before trying again.`
          : result.error;
      setMessage(errorMsg);
      if (showToast) showToast(errorMsg, "error");
      fetchBalance(token);
    }
    setLoading(false);
  };

  if (checkingAuth) return <ExchangeSkeleton />;

  const currentBank = banks.find((b) => b.id === selectedBankId) || banks[0];
  const displayAccountNo = currentBank?.accountNo || "1775101010255";
  const displayIfsc = currentBank?.ifsc || "CNRB0001775";
  const displayPayeeName = currentBank?.payeeName || currentBank?.bankName || "Munish Jangra";

  return (
    <div className="exchange-page-wrapper">
      <style dangerouslySetInnerHTML={{ __html: EXCHANGE_PAGE_CSS }} />

      {/* Persistent Header */}
      <header className="exchange-header-sticky">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <div
            style={{
              width: "38px",
              height: "38px",
              borderRadius: "50%",
              overflow: "hidden",
              border: "2px solid rgba(17, 24, 39, 0.12)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "#fff",
              flexShrink: 0,
            }}
          >
            <img
              src={user?.avatar || "/image/user-pic1.png"}
              alt="profile"
              width={38}
              height={38}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                display: "block",
              }}
            />
          </div>
          <div style={{ display: "flex", flexDirection: "column", lineHeight: "1.2" }}>
            <span
              style={{
                fontSize: "14px",
                fontWeight: "700",
                color: "#111827",
                letterSpacing: "0.02em",
              }}
            >
              +91 {user?.mobile ? maskMobile(user.mobile) : "**********"}
            </span>
            <span
              style={{
                fontSize: "12px",
                fontWeight: "700",
                color: "#4b5563",
                marginTop: "2px",
              }}
            >
              ${(user?.wallet?.available || 0).toFixed(2)}
            </span>
          </div>
        </div>

        <a
          href={supportUrl || "#"}
          target={supportUrl ? "_blank" : "_self"}
          rel="noopener noreferrer"
          onClick={(e) => {
            if (!supportUrl) {
              e.preventDefault();
              alert("Chat support is currently offline or link is being configured.");
            }
          }}
          aria-label="Customer Support"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "36px",
            height: "36px",
            cursor: "pointer",
            textDecoration: "none",
            flexShrink: 0,
          }}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-label="Customer Support">
            <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
            <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
            <path d="M8 21h3" />
            <circle cx="12" cy="21" r="1" fill="#00a863" stroke="none" />
          </svg>
        </a>
      </header>

      {/* Main Container */}
      <main className="exchange-redesign-container">
        {/* Top Hero Banner */}
        <div className="hero-banner-wrapper">
          <img
            src="/image/exchange-banner-card.png"
            alt="USDT to INR - Fast, Secure, Reliable"
            className="hero-banner-img"
          />
        </div>

        {/* Tab Switcher (Exchange / History) */}
        <div className="exchange-tabs-bar">
          <button
            type="button"
            className={`exchange-tab-btn ${activeTab === "exchange" ? "active" : "inactive"}`}
            onClick={() => setActiveTab("exchange")}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 4l-4 4 4 4" />
              <path d="M4 8h16" />
              <path d="M16 12l4 4-4 4" />
              <path d="M20 16H4" />
            </svg>
            <span>Exchange</span>
          </button>
          <button
            type="button"
            className="exchange-tab-btn inactive"
            onClick={() => router.push("/history")}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
              <path d="M12 7v5l3 2" />
            </svg>
            <span>History</span>
          </button>
        </div>

        {/* Main Card */}
        <div className="exchange-main-card">
          {/* 1. SELECT PAYEE SECTION */}
          <div className="section-label-row">
            <div className="section-label-left">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }} aria-hidden="true">
                <defs>
                  <linearGradient id="payeeCardHandGrad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#00d07d" />
                    <stop offset="50%" stopColor="#00a863" />
                    <stop offset="100%" stopColor="#00874e" />
                  </linearGradient>
                </defs>
                {/* Top card strip */}
                <path d="M6.8 5.2C6.8 3.98 7.78 3 9 3H19.5C20.72 3 21.7 3.98 21.7 5.2V6.1H6.8V5.2Z" fill="url(#payeeCardHandGrad)" />
                {/* Card body with thumb cutout */}
                <path
                  d="M6.8 7.5H21.7V13.3C21.7 14.52 20.72 15.5 19.5 15.5H13.4C14.1 14.2 14.2 12.6 13.4 11.4C12.5 10.1 10.8 9.8 9.4 10.6L6.8 12.1V7.5Z"
                  fill="url(#payeeCardHandGrad)"
                />
                {/* Hand & thumb */}
                <path
                  d="M5.4 7.7C3.8 8.3 2.3 9.7 2.3 11.5V19.6C2.3 20.4 2.95 21 3.75 21H6.9L11.8 14.6C12.45 13.8 12.4 12.65 11.7 12C11.1 11.4 10.15 11.35 9.45 11.8L6.1 14C5.75 14.22 5.4 13.97 5.4 13.55V7.7Z"
                  fill="url(#payeeCardHandGrad)"
                />
                {/* Lower palm edge */}
                <path d="M8.6 21H10.9C11.9 21 12.9 20.5 13.6 19.7L16.1 16.9H11.8L8.6 21Z" fill="url(#payeeCardHandGrad)" />
              </svg>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <h2 className="section-label-title">Select Payee</h2>
                <span style={{ fontSize: "11.5px", color: "#64748b", fontWeight: 400, lineHeight: 1.25, marginTop: "1px", whiteSpace: "nowrap" }}>
                  Select bank account to receive Indian rupees.
                </span>
              </div>
            </div>
            <Link
              href="/bind-bank-card"
              className="add-payee-btn"
              title="Add New Payee Account"
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <defs>
                  <linearGradient id="addCardBtnGrad" x1="2" y1="3" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#00d07d" />
                    <stop offset="50%" stopColor="#00a863" />
                    <stop offset="100%" stopColor="#00874e" />
                  </linearGradient>
                </defs>
                <path d="M2 5.5C2 4.11929 3.11929 3 4.5 3H17.5C18.8807 3 20 4.11929 20 5.5V7H2V5.5Z" fill="url(#addCardBtnGrad)" />
                <path d="M2 9.5H20V11.8C19.2 11.3 18.2 11 17 11C13.6863 11 11 13.6863 11 17C11 17.7 11.12 18.38 11.34 19H4.5C3.11929 19 2 17.8807 2 16.5V9.5Z" fill="url(#addCardBtnGrad)" />
                <circle cx="17" cy="17" r="5" fill="url(#addCardBtnGrad)" />
                <path d="M17 14.5V19.5M14.5 17H19.5" stroke="#ffffff" strokeWidth="1.9" strokeLinecap="round" />
              </svg>
            </Link>
          </div>

          {/* Payee Details Box */}
          <div className="payee-details-box">
            <div className="payee-row">
              <span className="payee-row-label">Account No.</span>
              <span className="payee-row-val">
                <span style={{ letterSpacing: "0.2px" }}>{displayAccountNo}</span>
                <button
                  type="button"
                  className="copy-acc-btn"
                  onClick={() => handleCopy(displayAccountNo)}
                  title="Copy Account Number"
                >
                  {copied ? (
                    <Check size={14} color="#00a86b" />
                  ) : (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                  )}
                </button>
              </span>
            </div>
            <div className="payee-row">
              <span className="payee-row-label">IFSC Code </span>
              <span className="payee-row-val">{displayIfsc}</span>
            </div>
            <div className="payee-row">
              <span className="payee-row-label">Payee Name</span>
              <span className="payee-row-val">{displayPayeeName}</span>
            </div>
            {banks.length > 1 && (
              <div
                style={{
                  borderTop: "1px dashed #e2e8f0",
                  marginTop: "6px",
                  paddingTop: "6px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span style={{ fontSize: "11px", color: "#64748b" }}>Switch Bank:</span>
                <select
                  value={selectedBankId}
                  onChange={(e) => setSelectedBankId(e.target.value)}
                  className="bank-selector-inline"
                >
                  {banks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bankName || "Bank"} ({b.accountNo?.slice(-4)})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* 2. PAYMENT METHOD SECTION */}
          <div className="section-label-row">
            <div className="section-label-left">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }} aria-hidden="true">
                <defs>
                  <linearGradient id="pmCardGrad" x1="2" y1="4" x2="22" y2="20" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#00d07d" />
                    <stop offset="55%" stopColor="#00a863" />
                    <stop offset="100%" stopColor="#00874e" />
                  </linearGradient>
                </defs>
                <rect x="2" y="4.5" width="20" height="15" rx="3" fill="url(#pmCardGrad)" />
                <rect x="2" y="8" width="20" height="2.8" fill="#00683c" opacity="0.45" />
                <rect x="4.5" y="12.8" width="4.2" height="3" rx="0.8" fill="#fef08a" />
                <rect x="10.5" y="13.6" width="5" height="1.6" rx="0.8" fill="#ffffff" opacity="0.9" />
                <rect x="16.8" y="13.6" width="2.8" height="1.6" rx="0.8" fill="#ffffff" opacity="0.9" />
              </svg>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <h2 className="section-label-title">Payment Method</h2>
                <span style={{ fontSize: "11.5px", color: "#64748b", fontWeight: 400, lineHeight: 1.25, marginTop: "1px", whiteSpace: "nowrap" }}>
                  Select your preferred payment option.
                </span>
              </div>
            </div>
          </div>

          <div className="payment-method-options">
            <button
              type="button"
              className={`pm-option-btn ${paymentMethod === "CMD" ? "active" : ""}`}
              onClick={() => setPaymentMethod("CMD")}
            >
              <BankBadgeSvg color="#00a863" size={20} />
              <span style={{ fontWeight: 600, fontSize: "15px", color: "#111827" }}>NEFT</span>
              {paymentMethod === "CMD" && (
                <span className="y-icon-badge" aria-hidden="true">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </span>
              )}
            </button>

            <button
              type="button"
              className={`pm-option-btn ${paymentMethod === "IMPS" ? "active" : ""}`}
              onClick={() => setPaymentMethod("IMPS")}
            >
              <span className="fast-badge">Fast</span>
              <BankBadgeSvg color="#dc2626" size={20} />
              <span style={{ fontWeight: 600, fontSize: "15px", color: "#111827" }}>IMPS</span>
              {paymentMethod === "IMPS" && (
                <span className="y-icon-badge" aria-hidden="true">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </span>
              )}
            </button>
          </div>

          {/* 3. ENTER USDT AMOUNT SECTION */}
          <div className="section-label-row">
            <div className="section-label-left">
              <UsdtCoinSvg size={24} />
              <div style={{ display: "flex", flexDirection: "column" }}>
                <h2 className="section-label-title">Enter USDT Amount</h2>
                <span style={{ fontSize: "11.5px", color: "#64748b", fontWeight: 400, lineHeight: 1.25, marginTop: "1px", whiteSpace: "nowrap" }}>
                  Choose amount to convert to Indian rupees.
                </span>
              </div>
            </div>
          </div>

          <div className="usdt-input-container">
            <input
              type="number"
              placeholder="Enter amount"
              value={usdtAmount}
              onChange={handleUsdtChange}
              className="usdt-input-field"
              min="0"
              step="any"
            />
            <div className="usdt-badge-pill">
              <UsdtCoinSvg size={24} />
              <span style={{ fontWeight: 600, color: "#111827", fontSize: "14px" }}>USDT</span>
              <ChevronDown size={14} color="#111827" strokeWidth={2.5} />
            </div>
          </div>

          {/* Quick Percentage Buttons */}
          <div className="percent-buttons-grid">
            {[25, 50, 75, 100].map((pct) => (
              <button
                key={pct}
                type="button"
                className="percent-btn"
                onClick={() => handlePercentageSelect(pct)}
              >
                {pct}%
              </button>
            ))}
          </div>

          {/* Dual Balance & Rate Stat Cards */}
          <div className="balance-rate-grid">
            <div className="stat-card-mint">
              <div className="stat-card-header">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }} aria-hidden="true">
                  <path d="M19 7H5C3.89543 7 3 7.89543 3 9V18C3 19.1046 3.89543 20 5 20H19C20.1046 20 21 19.1046 21 18V9C21 7.89543 20.1046 7 19 7Z" fill="#00874e" />
                  <path d="M16 4H6C4.89543 4 4 4.89543 4 6V7H18V6C18 4.89543 17.1046 4 16 4Z" fill="#00d07d" />
                  <rect x="15.5" y="11.5" width="5.5" height="4" rx="2" fill="#dff9ee" />
                  <circle cx="17.5" cy="13.5" r="1" fill="#00874e" />
                </svg>
                <span>Available Balance</span>
              </div>
              <div className="stat-card-value">{balance.toFixed(2)} USDT</div>
            </div>

            <div className="stat-card-mint">
              <div className="stat-card-header">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <defs>
                    <linearGradient id="rateTrendGrad" x1="1" y1="6" x2="23" y2="18" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#00d07d" />
                      <stop offset="50%" stopColor="#00a863" />
                      <stop offset="100%" stopColor="#00874e" />
                    </linearGradient>
                  </defs>
                  <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" stroke="url(#rateTrendGrad)" />
                  <polyline points="17 6 23 6 23 12" stroke="url(#rateTrendGrad)" />
                </svg>
                <span>Exchange Rate</span>
              </div>
              <div className="stat-card-value">1 USDT = ₹{rate ?? "112"}</div>
            </div>
          </div>

          {/* 4. YOU WILL RECEIVE HIGHLIGHT BOX */}
          <div className="receive-highlight-card">
            <div className="receive-left-col">
              <GoldRupeeCoinSvg size={42} />
              <div className="receive-info-col">
                <span className="receive-label">You Will Receive</span>
                <span className="receive-amount-value">
                  ₹{inrAmount ? parseFloat(inrAmount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "0.00"}
                </span>
              </div>
            </div>

            <div className="receive-divider-line" />

            <div className="receive-right-col">
              <span className="quick-transfer-badge">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="#facc15" stroke="#facc15">
                  <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                </svg>
                <span>Quick Transfer</span>
              </span>
              <span className="quick-transfer-time">~ 40-60 Min</span>
            </div>
          </div>

          {/* Inline Message Feedback */}
          {message && (
            <p
              style={{
                color: message.includes("✅") ? "#059669" : "#dc2626",
                fontSize: "13px",
                fontWeight: "400",
                marginBottom: "12px",
                textAlign: "center",
                background: message.includes("✅") ? "#ecfdf5" : "#fef2f2",
                padding: "8px 12px",
                borderRadius: "10px",
                border: message.includes("✅") ? "1px solid #a7f3d0" : "1px solid #fecaca",
              }}
            >
              {message}
            </p>
          )}

          {/* 5. CONFIRM EXCHANGE BUTTON */}
          <button
            type="button"
            className="confirm-exchange-btn"
            onClick={handleSell}
            disabled={loading}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 4l-4 4 4 4" />
              <path d="M4 8h16" />
              <path d="M16 12l4 4-4 4" />
              <path d="M20 16H4" />
            </svg>
            <span>{loading ? "Processing..." : "Confirm Exchange"}</span>
          </button>

          {/* 6. TRUST & SECURITY HIGHLIGHTS BAR */}
          <div className="trust-pill-card">
            <div className="trust-pill-item">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
                <path d="M12 2L4 5.5V11.5C4 16.5 7.5 21 12 22C16.5 21 20 16.5 20 11.5V5.5L12 2Z" fill="#00c076" />
                <path d="M8.5 12L11 14.5L15.5 9.5" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="trust-pill-title">100% Secure</span>
            </div>

            <div className="trust-pill-divider" />

            <div className="trust-pill-item">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="#00c076" style={{ flexShrink: 0 }}>
                <path d="M13 2L3 14H12L11 22L21 10H12L13 2Z" />
              </svg>
              <span className="trust-pill-title">
                Fast<br />Processing
              </span>
            </div>

            <div className="trust-pill-divider" />

            <div className="trust-pill-item">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#00c076" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                <path d="M3 10h18" />
                <path d="M5 10v7" />
                <path d="M9.5 10v7" />
                <path d="M14.5 10v7" />
                <path d="M19 10v7" />
                <path d="M3 20h18" />
                <path d="M12 3L3 8h18L12 3z" fill="#00c076" />
              </svg>
              <span className="trust-pill-title">
                Direct Bank<br />Transfer
              </span>
            </div>

            <div className="trust-pill-divider" />

            <div className="trust-pill-item">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#00c076" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
                <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
                <path d="M8 21h3" />
                <circle cx="12" cy="21" r="1" fill="#00c076" stroke="none" />
              </svg>
              <span className="trust-pill-title">
                24/7<br />Support
              </span>
            </div>
          </div>
        </div>

        {/* Scroll spacer to guarantee clear visibility above bottom bar */}
        <div style={{ height: "40px", width: "100%" }} aria-hidden="true" />
      </main>
    </div>
  );
}