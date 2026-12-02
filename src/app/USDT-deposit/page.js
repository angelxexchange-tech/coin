'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import useSettings from '../components/useSettings';
import { handleBack } from '../lib/navigation';
import { getJson } from '@/lib/apiMessages';
import {
  ChevronDown,
  ChevronRight,
  Pencil
} from 'lucide-react';

const DEPOSIT_PAGE_CSS = `
  html, body {
    overflow-y: auto !important;
    -webkit-overflow-scrolling: touch !important;
    height: auto !important;
    font-family: "Mona Sans", sans-serif !important;
    background-color: #f9f9f9 !important;
  }

  .page-wrappers.no-empty-page {
    overflow: visible !important;
    height: auto !important;
    min-height: 100vh !important;
    padding-bottom: 90px !important;
    background: #f9f9f9 !important;
  }

  .page-wrapperss {
    overflow: visible !important;
    height: auto !important;
  }

  .deposit-redesign-container,
  .deposit-redesign-container *,
  .deposit-modal-container,
  .deposit-modal-container * {
    font-family: "Mona Sans", sans-serif !important;
  }

  .select-tbs {
    display: flex !important;
    align-items: center !important;
    justify-content: space-between !important;
    margin-bottom: 0 !important;
  }

  .select-tbs .tb {
    display: flex !important;
    align-items: center !important;
    position: relative !important;
    width: 48% !important;
    background: #f2f3f5 !important;
    padding: 6px 0 !important;
    box-sizing: border-box !important;
    text-align: center !important;
    justify-content: center !important;
    border-radius: 12px !important;
    overflow: hidden !important;
    border: 2px solid transparent !important;
    cursor: pointer !important;
    font-size: 15px !important;
    font-weight: 600 !important;
    color: #0f172a !important;
    transition: all 0.15s ease !important;
  }

  .select-tbs .tb.active {
    border: 2px solid #00c076 !important;
    background: #ffffff !important;
    color: #0f172a !important;
  }

  .select-tbs .tb img.icon {
    max-width: 24px !important;
    margin-right: 8px !important;
  }

  .select-tbs .tb .y-icon-badge {
    position: absolute !important;
    right: 0 !important;
    bottom: 0 !important;
    width: 24px !important;
    height: 22px !important;
    background: #00c076 !important;
    border-top-left-radius: 14px !important;
    display: none !important;
    align-items: center !important;
    justify-content: center !important;
    pointer-events: none !important;
  }

  .select-tbs .tb.active .y-icon-badge {
    display: flex !important;
  }

  .select-tbs .tb input[type="radio"] {
    position: absolute !important;
    width: 100% !important;
    height: 100% !important;
    cursor: pointer !important;
    opacity: 0 !important;
  }

  .deposit-btn-element {
    width: 100% !important;
    height: 46px !important;
    border-radius: 9999px !important;
    background: linear-gradient(180deg, #00d07d 0%, #00a863 50%, #00874e 100%) !important;
    display: flex !important;
    align-items: center !important;
    justify-content: space-between !important;
    padding: 0 9px 0 24px !important;
    text-decoration: none !important;
    color: #ffffff !important;
    margin: 4px 0 16px 0 !important;
    box-sizing: border-box !important;
    border: none !important;
    cursor: pointer !important;
    transition: transform 0.15s ease, box-shadow 0.15s ease !important;
  }

  .deposit-btn-element:hover:not(.disabled) {
    transform: translateY(-1px) !important;
    color: #ffffff !important;
    text-decoration: none !important;
  }

  .deposit-btn-element.disabled {
    cursor: not-allowed !important;
  }

  .deposit-btn-center {
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    gap: 9px !important;
    flex: 1 !important;
    margin-left: 38px !important;
  }

  .deposit-btn-text {
    font-size: 16px !important;
    font-weight: 600 !important;
    color: #ffffff !important;
    text-decoration: none !important;
    letter-spacing: -0.2px !important;
    line-height: 1 !important;
  }

  .deposit-btn-badge {
    width: 38px !important;
    height: 38px !important;
    border-radius: 50% !important;
    background: rgba(0, 50, 20, 0.28) !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    flex-shrink: 0 !important;
  }

  .deposit-btn-element a,
  .deposit-btn-element:visited,
  .deposit-btn-element:hover,
  .deposit-btn-element:active,
  .deposit-btn-element:focus {
    color: #ffffff !important;
    text-decoration: none !important;
  }

  .trust-pill-card {
    background-color: #ffffff !important;
    border-radius: 9999px !important;
    padding: 8px 14px !important;
    display: flex !important;
    align-items: center !important;
    justify-content: space-between !important;
    border: 1px solid #eef2f6 !important;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.03) !important;
    margin-top: 14px !important;
    width: 100% !important;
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
    padding: 6px 14px !important;
    text-decoration: none !important;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.03) !important;
    cursor: pointer !important;
    transition: all 0.15s ease !important;
    font-size: 12px !important;
    font-weight: 600 !important;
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
`;

export default function USDTDeposit() {
  const [activeTab, setActiveTab] = useState('TRC20');
  const [amount, setAmount] = useState('');
  const [walletBalance, setWalletBalance] = useState(0);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  const settings = useSettings();
  const depositMin = settings?.depositMin;
  const depositPaused = Boolean(settings?.depositPaused || settings?.walletTampered);
  const supportUrl = settings?.supportUrl || 'https://t.me/CoinSwitchSupport24';
  const router = useRouter();

  const presets = ['50', '100', '500', '1000'];

  // Auth Guard
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.replace('/login');
    }
  }, [router]);

  // Fetch Wallet Balance
  useEffect(() => {
    const fetchWallet = async () => {
      const token = localStorage.getItem('token');
      if (!token) return;

      const result = await getJson('/api/wallet', { token });
      if (result.ok) {
        setWalletBalance(result.data.usdtAvailable || 0);
      } else if (result.status === 401) {
        window.location.href = '/login';
      }
    };

    fetchWallet();
  }, []);

  // Handle Amount Input Change
  const handleAmountChange = (e) => {
    const value = e.target.value;
    setAmount(value);
    if (value && depositMin && parseFloat(value) < depositMin) {
      setError(`Minimum deposit amount is ${depositMin} USDT.`);
    } else {
      setError('');
    }
  };

  // Quick Amount Presets
  const handlePresetClick = (val) => {
    setAmount(val);
    if (depositMin && parseFloat(val) < depositMin) {
      setError(`Minimum deposit amount is ${depositMin} USDT.`);
    } else {
      setError('');
    }
  };

  const handleCustomClick = () => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  // Deposit Button Disable Guard
  const isDepositDisabled = depositPaused || !amount || !depositMin || parseFloat(amount) < depositMin;

  return (
    <div>
      <style dangerouslySetInnerHTML={{ __html: DEPOSIT_PAGE_CSS }} />

      <main>
        <div
          className="page-wrappers no-empty-page"
          style={{
            minHeight: '100vh',
            height: 'auto',
            overflowY: 'visible',
            paddingBottom: '140px',
            boxSizing: 'border-box',
            backgroundColor: '#f9f9f9'
          }}
        >
          {/* Top CoinSwitch Header */}
          <header className="header">
            <div className="brdc">
              <div
                className="back-btn"
                onClick={() => handleBack(router, '/exchange')}
                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}
              >
                <img
                  src="/images/back-btn.png"
                  alt="Back"
                  style={{ width: '20px', height: 'auto', display: 'block' }}
                />
              </div>
              <h3>Deposit USDT</h3>
            </div>
            <div className="right">
              <Link href="/deposit-history">
                <img src="/images/undo.png" alt="History" />
              </Link>
            </div>
          </header>

          <div className="page-wrapperss" style={{ overflow: 'visible', height: 'auto' }}>
            {/* Top Banners */}
            <section className="section-1">
              <div className="bnr">
                <img src="/images/top-bnr.png" style={{ width: '100%', float: 'left' }} alt="Banner" />
              </div>
              <div className="btmbnr">
                <img src="/images/recharge-top-bg.png" style={{ width: '100%' }} alt="Background" />
              </div>
            </section>

            {/* REDESIGNED FORM SECTION */}
            <div
              className="deposit-redesign-container"
              style={{
                backgroundColor: '#ffffff',
                position: 'relative',
                padding: '14px 16px 140px 16px',
                marginTop: '-10px',
                zIndex: 10,
                boxSizing: 'border-box'
              }}
            >
              {/* CARD 1: NETWORK */}
              <section
                style={{
                  marginBottom: '14px',
                }}
              >
                <div className="top">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '14px' }}>
                    {/* Network Icon */}
                    <div style={{ width: '26px', height: '26px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <img src="/images/network-icon.png" alt="Network" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <h2 style={{ fontSize: '15px', fontWeight: 600, color: '#0f172a', margin: 0, lineHeight: 1.25, letterSpacing: '-0.2px' }}>
                        Network
                      </h2>
                      <p style={{ fontSize: '12px', color: '#64748b', margin: '2px 0 0 0', lineHeight: 1.2, fontWeight: 400 }}>
                        Select the Blockchain Network
                      </p>
                    </div>
                  </div>
                  <div className="select-tbs">
                    <div
                      className={`tb ${activeTab === 'TRC20' ? 'active' : ''}`}
                      onClick={() => setActiveTab('TRC20')}
                    >
                      <input
                        type="radio"
                        name="tab"
                        checked={activeTab === 'TRC20'}
                        onChange={() => setActiveTab('TRC20')}
                      />
                      <img src="/images/tb-ic1.png" className="icon" alt="TRC20" /> TRC20
                      <span className="y-icon-badge" aria-hidden="true">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      </span>
                    </div>
                    <div
                      className={`tb ${activeTab === 'ERC20' ? 'active' : ''}`}
                      onClick={() => setActiveTab('ERC20')}
                    >
                      <input
                        type="radio"
                        name="tab"
                        checked={activeTab === 'ERC20'}
                        onChange={() => setActiveTab('ERC20')}
                      />
                      <img src="/images/tb-ic2.png" className="icon" alt="ERC20" /> ERC20
                      <span className="y-icon-badge" aria-hidden="true">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {/* CARD 2: AMOUNT */}
              <section
                style={{

                  padding: '14px 0px',

                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {/* Wallet Icon */}
                    <div style={{ width: '26px', height: '26px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <img src="/images/amount-wallet-icon.png" alt="Amount" style={{ width: '100%', height: '100%', objectFit: 'contain', transform: 'scale(1.25)' }} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <h2 style={{ fontSize: '15px', fontWeight: 600, color: '#0f172a', margin: 0, lineHeight: 1.25, letterSpacing: '-0.2px' }}>
                        Amount
                      </h2>
                      <p style={{ fontSize: '12px', color: '#64748b', margin: '2px 0 0 0', lineHeight: 1.2, fontWeight: 400 }}>
                        Enter the amount you want to deposit
                      </p>
                    </div>
                  </div>
                </div>

                {/* Amount Input with Token Selector */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    backgroundColor: '#f4f6fb',
                    border: '1px solid #e2e8f0',
                    borderRadius: '14px',
                    padding: '4px 12px 4px 16px',
                    boxSizing: 'border-box'
                  }}
                >
                  <input
                    ref={inputRef}
                    type="number"
                    placeholder="Please enter the amount"
                    value={amount}
                    onChange={handleAmountChange}
                    style={{
                      flex: 1,
                      border: 'none',
                      outline: 'none',
                      backgroundColor: 'transparent',
                      fontSize: '15px',
                      fontWeight: 600,
                      color: '#0f172a',
                      padding: '5px 0',
                      marginBottom: '0 !important',
                      boxShadow: 'none !important',
                      minWidth: 0
                    }}
                  />
                  <div style={{ width: '1px', height: '26px', backgroundColor: '#dbe1ee', margin: '0 10px', flexShrink: 0 }} />
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', userSelect: 'none', flexShrink: 0 }}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
                      <defs>
                        <linearGradient id="usdtThemeGrad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                          <stop offset="0%" stopColor="#00d07d" />
                          <stop offset="55%" stopColor="#00a863" />
                          <stop offset="100%" stopColor="#00874e" />
                        </linearGradient>
                      </defs>
                      <circle cx="12" cy="12" r="11" fill="url(#usdtThemeGrad)" />
                      <path d="M13.3 10.6V9.2H16.8V6.8H7.2V9.2H10.7V10.6C7.9 10.75 5.8 11.35 5.8 12.1C5.8 12.85 7.9 13.45 10.7 13.6V18.2H13.3V13.6C16.1 13.45 18.2 12.85 18.2 12.1C18.2 11.35 16.1 10.75 13.3 10.6ZM12 13.1C9.2 13.1 7.1 12.65 7.1 12.1C7.1 11.6 9.05 11.18 11.65 11.12V12.55C11.77 12.56 11.88 12.56 12 12.56C12.12 12.56 12.23 12.56 12.35 12.55V11.12C14.95 11.18 16.9 11.6 16.9 12.1C16.9 12.65 14.8 13.1 12 13.1Z" fill="#ffffff" />
                    </svg>
                    <span style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a' }}>USDT</span>
                    <ChevronDown size={16} strokeWidth={2.5} style={{ color: '#0f172a', marginLeft: '1px' }} />
                  </div>
                </div>

                {/* Quick Presets Row */}
                <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
                  {presets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handlePresetClick(preset)}
                      style={{
                        flex: 1,
                        padding: '4px 0',
                        borderRadius: '12px',
                        backgroundColor: amount === preset ? '#e8faf0' : '#f4f6fb',
                        border: amount === preset ? '1.5px solid #00c076' : '1.5px solid transparent',
                        color: amount === preset ? '#00a863' : '#0f172a',
                        fontWeight: amount === preset ? 600 : 600,
                        fontSize: '12px',
                        cursor: 'pointer',
                        textAlign: 'center',
                        transition: 'all 0.15s ease',
                        boxSizing: 'border-box'
                      }}
                    >
                      {preset}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleCustomClick}
                    style={{
                      flex: 1,
                      padding: '4px 0',
                      borderRadius: '12px',
                      backgroundColor: !presets.includes(amount) && amount ? '#e8faf0' : '#f4f6fb',
                      border: !presets.includes(amount) && amount ? '1.5px solid #00c076' : '1.5px solid transparent',
                      color: !presets.includes(amount) && amount ? '#00a863' : '#0f172a',
                      fontWeight: !presets.includes(amount) && amount ? 600 : 600,
                      fontSize: '12px',
                      cursor: 'pointer',
                      textAlign: 'center',
                      transition: 'all 0.15s ease',
                      boxSizing: 'border-box',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '4px'
                    }}
                  >
                    <span>Custom</span>
                    <Pencil size={13} strokeWidth={2.4} style={{ color: 'currentColor' }} />
                  </button>
                </div>

                {error && (
                  <p style={{ color: '#dc2626', fontSize: '12px', marginTop: '8px', paddingLeft: '4px', fontWeight: 500 }}>
                    {error}
                  </p>
                )}

                {depositPaused && (
                  <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', padding: '10px 12px', borderRadius: '10px', fontSize: '12.5px', marginTop: '12px', lineHeight: '1.4', fontWeight: 500 }}>
                    ⚠️ USDT deposits are temporarily suspended for security verification. Please contact support.
                  </div>
                )}
              </section>

              {/* PRIMARY DEPOSIT BUTTON */}
              <Link
                href={
                  isDepositDisabled
                    ? '#'
                    : {
                      pathname: '/deposit-amount',
                      query: { amount, network: activeTab },
                    }
                }
                className={`deposit-btn-element ${isDepositDisabled ? 'disabled' : ''}`}
                onClick={(e) => isDepositDisabled && e.preventDefault()}
                style={{
                  width: '100%',
                  height: '56px',
                  borderRadius: '9999px',
                  background: 'linear-gradient(180deg, #00d07d 0%, #00a863 50%, #00874e 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0 9px 0 24px',
                  textDecoration: 'none',
                  color: '#ffffff',
                  margin: '4px 0 4px 0',
                  boxSizing: 'border-box',
                  border: 'none',
                  cursor: isDepositDisabled ? 'not-allowed' : 'pointer',
                  cursor: isDepositDisabled ? 'not-allowed' : 'pointer'
                }}
              >
                <div
                  className="deposit-btn-center"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '9px',
                    flex: 1,
                    marginLeft: '38px'
                  }}
                >
                  {/* Upload / Tray Arrow Icon */}
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
                    <path d="M4 17V19C4 20.1 4.9 21 6 21H18C19.1 21 20 20.1 20 19V17" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M12 3V15" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M7 8L12 3L17 8" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span
                    className="deposit-btn-text"
                    style={{
                      fontSize: '16px',
                      fontWeight: 600,
                      color: '#ffffff',
                      textDecoration: 'none',
                      letterSpacing: '-0.2px',
                      lineHeight: 1
                    }}
                  >
                    Deposit
                  </span>
                </div>
                <div
                  className="deposit-btn-badge"
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '50%',
                    backgroundColor: 'rgba(0, 50, 20, 0.28)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path d="M5 12H19" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M12 5L19 12L12 19" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              </Link>

              {/* CARD 3: SECURITY NOTICE */}
              <section
                style={{
                  backgroundColor: '#ffffff',
                  border: '1px solid #eef2f6',
                  borderRadius: '16px',
                  boxShadow: '0 4px 14px rgba(0, 0, 0, 0.03)',
                  padding: '14px 18px',
                  marginBottom: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  boxSizing: 'border-box'
                }}
              >
                <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {/* Glossy Shield with White Check */}
                  <svg width="44" height="44" viewBox="0 0 36 36" fill="none">
                    <defs>
                      <linearGradient id="shieldFillGrad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#00d07d" />
                        <stop offset="100%" stopColor="#00a863" />
                      </linearGradient>
                      <linearGradient id="shieldGlossGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.4" />
                        <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                      </linearGradient>
                      <filter id="shieldGlow" x="-15%" y="-15%" width="130%" height="130%">
                        <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#00c076" floodOpacity="0.25" />
                      </filter>
                    </defs>
                    <path
                      d="M18 3.5L6.5 8V16C6.5 23.5 11.5 29.8 18 32C24.5 29.8 29.5 23.5 29.5 16V8L18 3.5Z"
                      fill="url(#shieldFillGrad)"
                      filter="url(#shieldGlow)"
                    />
                    <path
                      d="M18 3.5L6.5 8V16C6.5 23.5 11.5 29.8 18 32C24.5 29.8 29.5 23.5 29.5 16V8L18 3.5Z"
                      fill="url(#shieldGlossGrad)"
                    />
                    <path
                      d="M13 17.5L16.5 21L23 14"
                      stroke="#ffffff"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <div style={{ width: '1px', height: '42px', backgroundColor: '#e2e8f0', margin: '0 16px', flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <h3 style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a', margin: '0 0 3px 0', letterSpacing: '-0.1px' }}>
                    Your Funds, Our Priority
                  </h3>
                  <p style={{ fontSize: '12px', lineHeight: 1.45, color: '#64748b', margin: 0, fontWeight: 400 }}>
                    Please double-check the recharge address for each order to avoid any risk.
                  </p>
                </div>
              </section>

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

              {/* 2. "NEED HELP? CONTACT SUPPORT" PILL BUTTON */}
              <div style={{ display: 'flex', justifyContent: 'center', marginTop: '10px' }}>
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
                  <span style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>
                    Need Help? Contact Support
                  </span>
                  <ChevronRight size={16} strokeWidth={2.8} style={{ color: '#94a3b8', marginLeft: '1px', flexShrink: 0 }} />
                </a>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
