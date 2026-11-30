'use client';
import React, { useState, useRef, useEffect, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { useToast } from '@/app/components/ToastProvider';
import { LoginAccountSkeleton } from '../components/Skeletons';
import GradientPillButton from '../components/GradientPillButton';
import { readJson, networkMessage, serverMessage, REQUEST_TIMEOUT_MS } from '@/lib/apiMessages';

function LoginAccountContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const [fullName, setFullName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [showOtp, setShowOtp] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [otpSent, setOtpSent] = useState(false);
  const [loadingOtp, setLoadingOtp] = useState(false);
  const [loadingVerify, setLoadingVerify] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [cooldown, setCooldown] = useState(0);

  const otpInputRef = useRef(null);

  // 10-digit Indian mobile starting with 6-9
  const isValidMobile = (value) => /^[6-9]\d{9}$/.test(value);

  // Auth guard: redirect already logged-in users
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) router.replace('/home');
  }, [router]);

  // Auto-hide messages
  useEffect(() => {
    if (error || message) {
      const timer = setTimeout(() => {
        setError('');
        setMessage('');
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [error, message]);

  // Capture referral code from URL
  useEffect(() => {
    const refCode = searchParams.get('ref');
    if (refCode) {
      localStorage.setItem('referralCode', refCode);
    }
    setInviteCode(refCode || localStorage.getItem('referralCode') || '');
  }, [searchParams]);

  // Load saved mobile + OTP cooldown
  useEffect(() => {
    const savedMobile = localStorage.getItem('mobile');
    if (savedMobile) setMobile(savedMobile);

    const expiry = localStorage.getItem('otpCooldownExpiry');
    if (expiry) {
      const remaining = Math.floor((+expiry - Date.now()) / 1000);
      if (remaining > 0) {
        setCooldown(remaining);
        setOtpSent(true);
      }
    }
  }, []);

  // Save mobile in localStorage
  useEffect(() => {
    if (mobile) localStorage.setItem('mobile', mobile);
  }, [mobile]);

  // Cooldown timer
  useEffect(() => {
    if (cooldown > 0) {
      const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
      return () => clearTimeout(timer);
    } else {
      localStorage.removeItem('otpCooldownExpiry');
    }
  }, [cooldown]);

  const handleSendOtp = async () => {
    if (!isValidMobile(mobile)) return setError('Please enter a valid 10-digit mobile number');

    setError('');
    setMessage('');
    setLoadingOtp(true);

    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile, code: inviteCode.trim() || undefined }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      const data = await readJson(res);

      if (res.ok) {
        setOtpSent(true);
        setMessage('✅ OTP sent! Check your SMS.');
        otpInputRef.current?.focus();

        const expiry = Date.now() + 30 * 1000;
        localStorage.setItem('otpCooldownExpiry', expiry);
        setCooldown(30);
      } else {
        const err = serverMessage(res, data, 'Failed to send OTP');
        showToast(err, 'error');
        setError(err);
      }
    } catch (err) {
      console.error('send-otp failed:', err);
      const msg = networkMessage(err);
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setLoadingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!agreeTerms) {
      setError('Please agree to the privacy policy to continue');
      return;
    }
    if (!isValidMobile(mobile)) {
      setError('Please enter a valid 10-digit mobile number');
      return;
    }
    if (!otp) {
      setError('Please enter the OTP');
      return;
    }

    setError('');
    setMessage('');
    setLoadingVerify(true);

    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile,
          otp: otp.trim(),
          referralCode: inviteCode.trim() || null,
          fullName: fullName.trim() || null,
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      const data = await readJson(res);

      if (res.ok) {
        if (data.token) {
          localStorage.setItem('token', data.token);
        }
        localStorage.removeItem('referralCode');

        if (data.codeIgnored) showToast('You already have an account, so the code was not applied.', 'info');
        setMessage('OTP verified! Logging In...');
        setTimeout(() => {
          router.replace(data.redirectTo || '/home');
        }, 500);
      } else {
        const err = serverMessage(res, data, 'Could not verify OTP');
        showToast(err, 'error');
        setError(err);
      }
    } catch (err) {
      console.error('verify-otp failed:', err);
      const msg = networkMessage(err);
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setLoadingVerify(false);
    }
  };

  return (
    <div className="login-screen-wrapper">
      <main className="login-card-container">
        {/* Top Header: Brand Logo & 3D Artwork Illustration */}
        <div className="login-top-row">
          <div className="login-brand">
            <div className="brand-logo-mark">
              <Image
                src="/images/coinswitch_icon.svg"
                alt="CoinSwitch"
                width={26}
                height={26}
                priority
              />
            </div>
            <div className="brand-name-group">
              <span className="brand-title">CoinSwitch</span>
            </div>
          </div>

          <div className="login-illustration-wrap">
            <Image
              src="/images/login-hero-phone.png"
              alt="CoinSwitch Exchange"
              width={120}
              height={120}
              style={{
                position: "absolute",
                color: "transparent",
                right: "-12px",
                bottom: "-34px",
                objectFit: "contain",
              }}
              className="wallet-hero-img"
              priority
            />
          </div>
        </div>

        {/* Hero Headings */}
        <div className="login-hero-titles">
          <h1 className="hero-heading">Expert-approved<br />exchange with instant rewards</h1>
          <p className="hero-subheading">Exchange. Earn. Grow.</p>
        </div>

        {/* Form Fields Section */}
        <div className="login-inputs-area">
          {/* Full Name Input */}
          <div className="custom-input-card">
            <span className="input-left-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                <circle cx="12" cy="7" r="4"></circle>
              </svg>
            </span>
            <input
              type="text"
              id="fullName"
              autoComplete="name"
              placeholder="Enter your name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="styled-text-input"
            />
          </div>

          {/* Mobile / Account Input */}
          <div className="custom-input-card">
            <span className="input-left-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
              </svg>
            </span>
            <span className="country-prefix">+91</span>
            <input
              type="tel"
              id="mobile"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="Enter mobile number"
              value={mobile}
              onChange={(e) =>
                setMobile(
                  e.target.value
                    .replace(/\D/g, '')
                    .replace(/^(91|0)(?=\d{10}$)/, '')
                    .slice(0, 10)
                )
              }
              className="styled-text-input"
            />
          </div>

          {/* Agent or invite code */}
          <div className="custom-input-card">
            <span className="input-left-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2H2v10l9.29 9.29a1 1 0 0 0 1.41 0l8.59-8.59a1 1 0 0 0 0-1.41L12 2z"></path>
                <circle cx="7" cy="7" r="1"></circle>
              </svg>
            </span>
            <input
              type="text"
              id="inviteCode"
              autoComplete="off"
              autoCapitalize="characters"
              placeholder="Agent or invite code (optional)"
              aria-label="Agent or invite code (optional)"
              maxLength={20}
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              className="styled-text-input"
            />
          </div>

          {/* OTP / Secret Field */}
          <div className="custom-input-card">
            <span className="input-left-icon">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
              </svg>
            </span>
            <input
              type={showOtp ? 'text' : 'password'}
              id="otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="Enter 6-digit OTP"
              value={otp}
              ref={otpInputRef}
              onChange={(e) => setOtp(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleVerifyOtp();
              }}
              className="styled-text-input"
            />

            <div className="input-actions-right">
              {/* Eye toggle to reveal masked OTP */}
              <button
                type="button"
                className="icon-action-btn"
                title={showOtp ? 'Hide OTP' : 'Show OTP'}
                onClick={() => setShowOtp(!showOtp)}
              >
                {showOtp ? (
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                    <circle cx="12" cy="12" r="3"></circle>
                  </svg>
                ) : (
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                    <line x1="1" y1="1" x2="23" y2="23"></line>
                  </svg>
                )}
              </button>

              {/* Get OTP Button */}
              <button
                type="button"
                className="send-otp-chip-btn"
                onClick={handleSendOtp}
                disabled={loadingOtp || cooldown > 0}
              >
                {loadingOtp
                  ? 'Sending...'
                  : cooldown > 0
                    ? `${cooldown}s`
                    : otpSent
                      ? 'Resend'
                      : 'Get OTP'}
              </button>
            </div>
          </div>

          {/* Feedback messages */}
          {error && <div className="feedback-message error-msg">{error}</div>}
          {message && <div className="feedback-message success-msg">{message}</div>}

          {/* Terms Agreement Checkbox */}
          <label className="terms-agreement-row">
            <input
              type="checkbox"
              checked={agreeTerms}
              onChange={(e) => setAgreeTerms(e.target.checked)}
              className="styled-checkbox"
            />
            <span className="terms-text">
              I have read and agree to{' '}
              <span className="terms-link">
                privacy policy
              </span>
            </span>
          </label>

          {/* Login Action Button */}
          <GradientPillButton
            label="Login"
            onClick={handleVerifyOtp}
            loading={loadingVerify}
            disabled={loadingVerify}
          />
        </div>
      </main>
    </div>
  );
}

export default function LoginAccount() {
  return (
    <Suspense
      fallback={
        <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          Loading...
        </div>
      }
    >
      <LoginAccountContent />
    </Suspense>
  );
}
