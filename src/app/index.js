'use client'
import React, { useEffect, useState } from 'react';
import Image from "next/image";
import Link from 'next/link';

//import Slider from "react-slick";

//import "slick-carousel/slick/slick.css";
//import "slick-carousel/slick/slick-theme.css";

import useSettings from './components/useSettings';
import UsdtIcon from './components/UsdtIcon';
import { LandingSkeleton } from './components/Skeletons';
import { getJson } from "@/lib/apiMessages";
import { clearSession } from "@/lib/session";

/*const settings = {
   dots: false,
   arrows: false,
   autoplay: true,
   infinite: true,
   speed: 800,
   slidesToShow: 1,
   slidesToScroll: 1,
   variableWidth: false,
 };

 const settings1 = {
   vertical: true,
   arrows: false,
   autoplay: true,
   autoplaySpeed: 3500,
   speed: 800,
   infinite: true,
   pauseOnHover: false,
 };*/

// Home page carousel. Images live in public/images; edit this list to change them.
const BANNERS = [
  { image: '/images/banner-rate.png', alt: 'Highest USDT Rate Live Now: 1 USDT = ₹115', link: '' },
  { image: '/images/banner-team.png', alt: 'Build Your Team and Boost Your Commission Earnings', link: '' },
  { image: '/images/witching-banner.png', alt: 'Stay Alert Don\'t Get Scammed', link: '' },
];

const TICKER_ICON_MAP = {
  ETH: '/images/eth.png',
  BTC: '/images/btc.png',
  ADA: '/images/ada.png',
  AVAX: '/images/avax.png',
  BNB: '/images/bnb.png',
  DOGE: '/images/doge.png',
  DOT: '/images/dot.png',
  EOS: '/images/eos.png',
  FIL: '/images/fil.png',
  FTM: '/images/ftm.png',
  MATIC: '/images/matic.png',
  SHIB: '/images/shib.png',
  SOL: '/images/sol.png',
  TON: '/images/ton.png',
  TRX: '/images/trx.png',
  XRP: '/images/xrp.png',
};

const DEFAULT_CRYPTO_RATES = [
  { pair: 'BTC USDT', price: '91,240.50', change: '+2.45%' },
  { pair: 'ETH USDT', price: '3,115.80', change: '+1.85%' },
  { pair: 'SOL USDT', price: '198.40', change: '+4.12%' },
];

const SPARKLINE_PATHS = [
  {
    line: "M0,24 Q6,20 12,21 T24,21 T36,18 T48,19 T60,15 T72,16 T84,10 T94,6 L100,3",
    area: "M0,24 Q6,20 12,21 T24,21 T36,18 T48,19 T60,15 T72,16 T84,10 T94,6 L100,3 L100,28 L0,28 Z",
  },
  {
    line: "M0,24 Q6,21 13,22 T25,20 T37,19 T49,17 T61,18 T73,12 T85,11 T94,5 L100,2",
    area: "M0,24 Q6,21 13,22 T25,20 T37,19 T49,17 T61,18 T73,12 T85,11 T94,5 L100,2 L100,28 L0,28 Z",
  },
  {
    line: "M0,24 Q6,21 12,21 T24,22 T36,17 T48,19 T60,14 T72,15 T84,9 T94,5 L100,2",
    area: "M0,24 Q6,21 12,21 T24,22 T36,17 T48,19 T60,14 T72,15 T84,9 T94,5 L100,2 L100,28 L0,28 Z",
  },
];

function TickerIcon({ pair }) {
  const base = String(pair || '').trim().split(/[\s/_-]+/)[0]?.toUpperCase();
  const iconStyle = {
    width: '22px',
    height: '22px',
    display: 'block',
    margin: '0 auto 5px',
    objectFit: 'contain',
  };

  if (base === 'USD') {
    return (
      <svg
        viewBox="0 0 24 24"
        width="22"
        height="22"
        style={iconStyle}
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="11" fill="#16a34a" />
        <path
          d="M12 5.5v13M15.2 8.7c0-1.35-1.43-2.2-3.2-2.2s-3.2.85-3.2 2.2c0 1.4 1.35 1.95 3.2 2.35 1.85.4 3.2.95 3.2 2.35 0 1.35-1.43 2.25-3.2 2.25s-3.2-.9-3.2-2.25"
          fill="none"
          stroke="#ffffff"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (base === 'USDT' || !TICKER_ICON_MAP[base]) {
    return <UsdtIcon size={22} style={{ display: 'block', margin: '0 auto 5px' }} />;
  }

  const src = TICKER_ICON_MAP[base];
  return <img src={src} alt={base || pair} style={iconStyle} />;
}

export default function Index() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        setAuthChecking(false);
        setLoading(false);
        return;
      }

      const result = await getJson("/api/auth/me", { token });

      if (result.ok) {
        setUser(result.data.user);
      } else {
        // Only the server saying "no" ends the session. A timeout or a dropped connection
        // (status 0) must not sign the user out: the token is still good.
        if (result.status === 401 || result.status === 403) clearSession();
        setUser(null);
      }
      setAuthChecking(false);
      setLoading(false);
    };

    checkAuth();
  }, []);

  const [showAppLink, setShowAppLink] = useState(true);
  const [showBalance, setShowBalance] = useState(true);
  const settings = useSettings();

  const banners = BANNERS;

  const [currentSlide, setCurrentSlide] = useState(0);
  const [touchStartX, setTouchStartX] = useState(null);
  const [touchEndX, setTouchEndX] = useState(null);

  useEffect(() => {
    if (banners.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % banners.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [banners.length]);

  const handleTouchStart = (e) => {
    setTouchEndX(null);
    setTouchStartX(e.targetTouches[0].clientX);
  };

  const handleTouchMove = (e) => {
    setTouchEndX(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = () => {
    if (!touchStartX || !touchEndX) return;
    const diff = touchStartX - touchEndX;
    if (diff > 40) {
      setCurrentSlide((prev) => (prev + 1) % banners.length);
    } else if (diff < -40) {
      setCurrentSlide((prev) => (prev - 1 + banners.length) % banners.length);
    }
  };

  if (loading || authChecking) {
    return <LandingSkeleton />;
  }

  return (
    <div>
      <div className="page-wrappers" style={{ background: '#f9f9f9', height: '110vh' }}>




        {showAppLink && (
          <div className="applinkMainDiv" style={{ backgroundColor: '#ffffff' }}>
            <div className="applinkdownload">
              <div className="appimgtext">
                <img
                  src="/images/coinswitch_icon.svg"
                  alt="logo"
                />
                <div className="textlink">
                  <h4>CoinSwitch</h4>
                  <p>India’s #1 Trusted USDT Exchange Platform.</p>
                </div>
              </div>

              <Link
                href="/CoinSwitch.apk"
                className="downloadbutton"
                download
                style={{
                  color: '#ffffff',
                  border: 'none',
                  background: 'linear-gradient(180deg, #00d07d 0%, #00a863 50%, #00874e 100%)',
                  padding: '5px 11px',
                  fontSize: '11px',
                  fontWeight: 600,
                  borderRadius: '9999px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',

                  textDecoration: 'none',
                }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 3v12" />
                  <polyline points="7 10 12 15 17 10" />
                  <path d="M4 20h16" />
                </svg>
                <span>Download</span>
              </Link>
            </div>

            <button
              className="closeAppLink"
              onClick={() => setShowAppLink(false)}
            >
              X
            </button>
          </div>
        )}

        <header className="header" style={{ position: 'relative', background: '#ffffff', borderBottom: '1px solid #eee' }}>

          <img
            src="/images/coinswitch_black.svg"
            alt="logo"
            width="105"
            height="36"
          />

          <div className="right">
            {/* <Link href="#">
                <Image                
                src="/image/bell.png"
                alt="notification"
                width={24}
                height={24}
                priority
                /></Link> */}
            {settings?.supportUrl && (
              <Link href={settings.supportUrl} style={{ marginLeft: "10px" }}>
                <img
                  src="/image/customer-care-icon.png"
                  alt="earphone"
                  width="24"
                  height="24"
                  style={{ filter: 'none' }}
                /></Link>
            )}
          </div>
        </header>

        <div className="page-wrapper" style={{ paddingTop: '10px' }}>
          {/* Promotional Banner Carousel */}
          {banners.length > 0 && (
            <div
              className="home-banner-slider-wrapper"
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
            >
              <div className="home-banner-slider">
                <div
                  className="home-banner-track"
                  style={{ transform: `translateX(-${currentSlide * 100}%)` }}
                >
                  {banners.map((item, idx) => (
                    <div key={idx} className="home-banner-slide">
                      {item.link ? (
                        <a href={item.link}>
                          <img src={item.image} alt={item.alt || `Promo Banner ${idx + 1}`} />
                        </a>
                      ) : (
                        <img src={item.image} alt={item.alt || `Promo Banner ${idx + 1}`} />
                      )}
                    </div>
                  ))}
                </div>

                <div className="home-banner-dots-pill">
                  {banners.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className={`banner-indicator-dot ${currentSlide === idx ? 'active' : ''}`}
                      onClick={() => setCurrentSlide(idx)}
                      aria-label={`Go to slide ${idx + 1}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {user && (
            <div className="wallet-overview-card">
              {/* Available Balance Banner */}
              <div className="wallet-balance-banner">
                {/* Pure Code Decorative Background Waves */}
                <svg className="wallet-banner-wave-bg" viewBox="0 0 350 70" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M0,70 L350,70 L350,38 Q240,62 150,48 T0,36 Z" fill="rgba(0, 85, 38, 0.42)" />
                  <path d="M0,70 L350,70 L350,50 Q255,68 165,56 T0,48 Z" fill="rgba(0, 55, 24, 0.35)" />
                </svg>

                <div className="wallet-balance-left">
                  <div className="wallet-hero-art-wrapper">
                    <img
                      src="/image/exact_icons/wallet_3d.png"
                      alt="Wallet"
                      className="wallet-hero-art-img"
                    />
                  </div>
                  <div className="wallet-balance-info" style={{ marginLeft: "-8px" }}>
                    <div className="balance-label-row">
                      <span className="balance-badge-title">Available Balance</span>
                      <button
                        type="button"
                        onClick={() => setShowBalance(!showBalance)}
                        className="balance-eye-btn"
                        title={showBalance ? "Hide Balance" : "Show Balance"}
                      >
                        {showBalance ? (
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.95)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        ) : (
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.95)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                            <line x1="1" y1="1" x2="23" y2="23" />
                          </svg>
                        )}
                      </button>
                    </div>
                    <div className="balance-amount">
                      <span className="amount-val">
                        {showBalance ? (user.wallet?.available || 0).toFixed(2) : "••••"}
                      </span>
                      <span className="amount-unit">USDT</span>
                    </div>
                  </div>
                </div>

                <div className="balance-divider-v" />

                <Link href="/USDT-deposit" className="wallet-deposit-action-btn">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#007a44" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 3v13" />
                    <polyline points="7 11 12 16 17 11" />
                    <path d="M4 20h16" />
                  </svg>
                  <span>Deposit</span>
                </Link>
              </div>

              {/* Pending Status Row */}
              <div className="wallet-pending-row">
                <div className="pending-item-box">
                  <div className="pending-arrow-circle arrow-sell">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#00ba7c" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="12" y1="19" x2="12" y2="5" />
                      <polyline points="5 12 12 5 19 12" />
                    </svg>
                  </div>
                  <div className="pending-item-content">
                    <span className="pending-label">Sell Pending</span>
                    <strong className="pending-value">{(user.wallet?.sellPending || 0).toFixed(2)} USDT</strong>
                  </div>
                </div>

                <div className="pending-item-box">
                  <div className="pending-arrow-circle arrow-deposit">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#00ba7c" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <polyline points="19 12 12 19 5 12" />
                    </svg>
                  </div>
                  <div className="pending-item-content">
                    <span className="pending-label">Deposit Pending</span>
                    <strong className="pending-value">{(user.wallet?.depositPending || 0).toFixed(2)} USDT</strong>
                  </div>
                </div>
              </div>
            </div>
          )}

          {!user && !authChecking && (
            <div className="easyTradingSection">
              <svg
                className="easyTradingWave"
                viewBox="0 0 400 120"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M90,120 C150,120 175,78 230,78 C275,78 295,95 340,86 C370,80 385,72 400,66 L400,120 Z"
                  fill="#d4f6e4"
                  opacity="0.7"
                />
                <path
                  d="M170,120 C215,120 245,42 290,42 C335,42 360,82 400,64 L400,120 Z"
                  fill="#c2f1d8"
                  opacity="0.55"
                />
              </svg>
              <div className="texteasy">
                <h2>Easy trading, quick profits</h2>
                <p>Ensuring every user maximizer their <br /> investment return</p>
                <Link href="/login">
                  <button>
                    SignUp Now
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </button>
                </Link>
              </div>
              <img src="/image/easy-trading-usdt.jpg" alt="Easy trading quick profits" />
            </div>
          )}

          {/* Quick Action Pills: Deposit, Sell USDT, Bank Account */}
          <div className="home-quick-actions-row">
            <Link href="/USDT-deposit" className="home-action-pill-card deposit-card">
              <div className="home-action-pill-icon">
                <img src="/image/exact_icons/deposit_icon.png" alt="Deposit" />
              </div>
              <div className="home-action-pill-label">
                <span>Deposit</span>
              </div>
              <div className="home-action-pill-arrow">
                <svg width="6" height="11" viewBox="0 0 7 12" fill="none">
                  <path d="M1 1L5.5 6L1 11" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </Link>

            <Link href="/exchange" className="home-action-pill-card sell-card">
              <div className="home-action-pill-deposit">
                <UsdtIcon size={26} style={{ display: 'block', margin: '0 auto 5px' }} />
              </div>
              <div className="home-action-pill-label-deposit">
                <span>Sell USDT</span>
              </div>
              <div className="home-action-pill-arrow">
                <svg width="6" height="11" viewBox="0 0 7 12" fill="none">
                  <path d="M1 1L5.5 6L1 11" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </Link>

            <Link href="/bank" className="home-action-pill-card bank-card">
              <div className="home-action-pill-icon">
                <img src="/image/exact_icons/bank_icon.png" alt="Bank Account" />
              </div>
              <div className="home-action-pill-label">
                <span>Bank Account</span>
              </div>
              <div className="home-action-pill-arrow">
                <svg width="6" height="11" viewBox="0 0 7 12" fill="none">
                  <path d="M1 1L5.5 6L1 11" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </Link>
          </div>

          {/* Section Header: Live Crypto Rates */}
          <div className="home-crypto-rates-header">
            <div className="home-crypto-rates-header-left">
              <img src="/image/exact_icons/rates_icon.png" alt="rates" />
              <h2 className="home-crypto-rates-header-title">Live Crypto Rates</h2>
            </div>
          </div>

          {/* Live Crypto Cards Grid */}
          <div className="home-crypto-cards-grid">
            {(settings?.tickers?.length >= 3 ? settings.tickers : DEFAULT_CRYPTO_RATES).map((t, idx) => {
              const base = String(t.pair || '').trim().split(/[\s/_-]+/)[0]?.toUpperCase();
              const cardClass = base === 'BTC' ? 'btc-card' : base === 'ETH' ? 'eth-card' : base === 'SOL' ? 'sol-card' : '';
              const logoSrc = base === 'BTC'
                ? '/image/exact_icons/btc_logo.png'
                : base === 'ETH'
                  ? '/image/exact_icons/eth_logo.png'
                  : base === 'SOL'
                    ? '/image/exact_icons/sol_logo.png'
                    : TICKER_ICON_MAP[base];
              const useUsdtSvg = base === 'USDT' || !logoSrc;
              const spark = SPARKLINE_PATHS[idx % SPARKLINE_PATHS.length];
              const gradId = `spark-grad-${idx}`;
              const isNegative = String(t.change || '').trim().startsWith('-');
              const strokeColor = isNegative ? '#ef4444' : '#00c076';
              const badgeBg = isNegative ? '#fef2f2' : '#e8faf0';
              const badgeColor = isNegative ? '#ef4444' : '#00c076';

              return (
                <div key={idx} className={`home-crypto-rate-card ${cardClass}`}>
                  <div className="home-crypto-card-top-row">
                    <div className="home-crypto-card-icon-wrap">
                      {useUsdtSvg ? <UsdtIcon size={30} /> : <img src={logoSrc} alt={base || t.pair} />}
                    </div>
                    <div className="home-crypto-card-info-wrap">
                      <span className="home-crypto-card-pair-name">{t.pair}</span>
                      <strong className="home-crypto-card-price-value">{t.price}</strong>
                      <span
                        className="home-crypto-card-change-pill"
                        style={{ backgroundColor: badgeBg, color: badgeColor }}
                      >
                        {isNegative ? '▼' : '▲'} {t.change}
                      </span>
                    </div>
                  </div>

                  <svg
                    className="home-crypto-card-wave-svg"
                    viewBox="0 0 100 28"
                    preserveAspectRatio="none"
                  >
                    <defs>
                      <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={strokeColor} stopOpacity="0.45" />
                        <stop offset="60%" stopColor={strokeColor} stopOpacity="0.15" />
                        <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
                      </linearGradient>
                    </defs>
                    <path d={spark.area} fill={`url(#${gradId})`} />
                    <path
                      d={spark.line}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              );
            })}
          </div>

          {/* Promo Section: Invite Friends + Exchange + Make Money Banner */}
          <div className="home-promo-cards-row">
            {/* Card 1: Invite Friends */}
            <div className="home-promo-card invite-card">
              <div>
                <div className="home-promo-card-brand">CoinSwitch</div>
                <h2 className="home-promo-card-title-green">
                  Invite your <br /> friends
                </h2>
                <p className="home-promo-card-desc">
                  Earn your commissions
                </p>
              </div>
              <Link href="/invite" className="home-promo-btn">
                <span>Invite Now</span>
                <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </Link>
              <img
                src="/image/exact_icons/invite_gift_art.png"
                alt="Invite friends"
                className="home-promo-card-art-invite"
              />
            </div>

            {/* Card 2: Exchange on CoinSwitch */}
            <div className="home-promo-card exchange-card">
              <div>
                <h2 className="home-promo-card-title-dark">
                  Exchange on <br /> CoinSwitch
                </h2>
                <p className="home-promo-card-desc">
                  Change your life <br /> with your actions
                </p>
              </div>
              <Link href="/exchange" className="home-promo-btn">
                <span>Trade Now</span>
                <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </Link>
              <img
                src="/image/exact_icons/exchange_chart_art.png"
                alt="Exchange"
                className="home-promo-card-art-exchange"
              />
            </div>
          </div>

          {/* Bottom Banner: Make money together with CoinSwitch */}
          <Link href="/exchange" className="home-make-money-banner">
            <div className="home-make-money-banner-left">
              <span className="home-make-money-banner-title">Make money</span>
              <div className="home-make-money-banner-arrow">
                <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#00ba70" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </div>
              <span className="home-make-money-banner-sub">together with CoinSwitch</span>
            </div>
            <img
              src="/image/exact_icons/make_money_art.png"
              alt="Make money"
              className="home-make-money-banner-art"
            />
          </Link>
        </div>

      </div>
    </div>
  );
}





