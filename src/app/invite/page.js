'use client'
import React, { useState, useEffect } from 'react';
import { InviteSkeleton } from '../components/Skeletons';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { handleBack } from '../lib/navigation';
import { getJson } from '@/lib/apiMessages';

export default function DemoPage() {
  const router = useRouter();
  const [rates, setRates] = useState(null);
  const [referralData, setReferralData] = useState(null);
  const [copied, setCopied] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Fetch commission rates (public endpoint)
    const fetchRates = async () => {
      const result = await getJson('/api/settings/referral');
      if (result.ok && result.data.rates) setRates(result.data.rates);
    };
    fetchRates();

    // Fetch user's referral data if logged in
    const token = localStorage.getItem('token');
    if (token) {
      const fetchReferralData = async () => {
        const result = await getJson('/api/referral/my-code', { token });
        if (result.ok) setReferralData(result.data);
      };
      fetchReferralData();
    }
  }, []);

  const handleInvite = async () => {
    if (!referralData?.referralLink) return;
    setIsModalOpen(true);
  };

  const copyToClipboard = (text) => {
    if (!text) return;
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
    } else {
      const textArea = document.createElement("textarea");
      textArea.value = text;
      textArea.style.position = "fixed";
      textArea.style.left = "-999999px";
      textArea.style.top = "-999999px";
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (err) {
        console.error('Fallback copy failed', err);
      }
      textArea.remove();
    }
  };

  return (
    <div className="page-wrappers invite-page-container">
      {/* Header */}
      <header className="invite-header-bar">
        <button
          type="button"
          onClick={() => handleBack(router, "/home")}
          className="invite-back-btn"
          style={{ background: "none", border: "none", cursor: "pointer", padding: 0 }}
          aria-label="Back"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6"></polyline>
          </svg>
        </button>
        <h2 className="invite-header-title">Invites</h2>
      </header>

      {/* Main Content Area */}
      <div className="invite-content">
        {/* Hero Section */}
        <section className="invite-hero-section">
          <div className="invite-hero-text">
            <h1>Invite friends and<br />make money together</h1>
            <p>Each accepted order of your subordinates will get you corresponding rewards.</p>
          </div>
          <div className="invite-hero-image">
            <img src="/image/invite-hero.png" alt="Invite illustration" />
          </div>
        </section>

        {/* Card 1: Referral Code & Total Referrals */}
        <div className="invite-stats-card">
          <div className="invite-code-col">
            <span className="invite-code-label">Your Referral Code</span>
            <div className="invite-code-row">
              <span className="invite-code-value">{referralData?.referralCode || '—'}</span>
              <button
                className="invite-copy-btn"
                onClick={() => copyToClipboard(referralData?.referralCode)}
                disabled={!referralData?.referralCode}
                title="Copy Referral Code"
                type="button"
              >
                {copied ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                  </svg>
                )}
              </button>
            </div>
          </div>

          <div className="invite-stats-divider"></div>

          <div className="invite-count-col">
            <div className="invite-count-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                <circle cx="9" cy="7" r="4"></circle>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
              </svg>
            </div>
            <div className="invite-count-text">
              <span className="invite-count-label">Total Referrals</span>
              <span className="invite-count-val">{referralData?.directReferrals ?? 0}</span>
            </div>
          </div>
        </div>

        {/* Card 2: Total Earnings */}
        <Link href="/statements" className="invite-earnings-card">
          <div className="invite-earnings-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <ellipse cx="12" cy="6" rx="8" ry="3"></ellipse>
              <path d="M4 6v5c0 1.66 3.58 3 8 3s8-1.34 8-3V6"></path>
              <path d="M4 11v5c0 1.66 3.58 3 8 3s8-1.34 8-3v-5"></path>
            </svg>
          </div>
          <div className="invite-earnings-content">
            <span className="invite-earnings-label">Total Earnings</span>
            <strong className="invite-earnings-value">{(referralData?.totalEarnings || 0).toFixed(4)} USDT</strong>
            <span className="invite-earnings-sub">Your earned rewards from valid referrals</span>
          </div>
          <div className="invite-earnings-chevron">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6"></polyline>
            </svg>
          </div>
        </Link>

        {/* Card 3: Commission Rules */}
        <div className="invite-rules-card">
          <div className="invite-rules-header">
            <div className="invite-rules-title-box">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="4" y="3" width="16" height="18" rx="3" ry="3"></rect>
                <line x1="8" y1="8" x2="16" y2="8"></line>
                <line x1="8" y1="12" x2="16" y2="12"></line>
                <line x1="8" y1="16" x2="13" y2="16"></line>
              </svg>
              <h3>Commission Rules</h3>
            </div>
            <Link href="/referals" className="invite-rules-learn-btn">
              <span>Learn More</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6"></polyline>
              </svg>
            </Link>
          </div>

          <div className="invite-rules-table-container">
            <table className="invite-rules-table">
              <thead>
                <tr>
                  <th>Subordinate Level</th>
                  <th>Commission</th>
                </tr>
              </thead>
              <tbody>
                {[1, 2, 3, 4, 5].map((level) => (
                  <tr key={level}>
                    <td>{level} Level</td>
                    <td>{rates ? `${rates[`level${level}`]}%` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Floating Action Button */}
      <div className="invite-action-container">
        <button className="invite-action-btn" onClick={handleInvite} type="button">
          <span>Invite Friends</span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="5" y1="12" x2="19" y2="12"></line>
            <polyline points="12 5 19 12 12 19"></polyline>
          </svg>
        </button>
      </div>

      {/* Modal for Sharing Invite Link */}
      {isModalOpen && (
        <>
          <div
            style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 999 }}
            onClick={() => setIsModalOpen(false)}
          ></div>
          <div style={{
            position: 'fixed',
            bottom: 0,
            left: '50%',
            transform: 'translateX(-50%)',
            width: '100%',
            maxWidth: '375px',
            backgroundColor: '#fff',
            borderTopLeftRadius: '20px',
            borderTopRightRadius: '20px',
            padding: '24px',
            zIndex: 1000,
            boxShadow: '0 -4px 12px rgba(0,0,0,0.1)',
            animation: 'slideUp 0.3s ease-out',
            boxSizing: 'border-box'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 'bold' }}>Share Invite Link</h3>
              <button onClick={() => setIsModalOpen(false)} style={{ background: 'none', border: 'none', fontSize: '24px', color: '#888', cursor: 'pointer', padding: 0 }}>&times;</button>
            </div>

            <div style={{
              backgroundColor: '#f8fafc',
              padding: '14px',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              wordBreak: 'break-all',
              fontSize: '13px',
              color: '#334155',
              marginBottom: '16px',
              lineHeight: '1.4'
            }}>
              {referralData?.referralLink}
            </div>

            <button
              onClick={() => copyToClipboard(referralData?.referralLink)}
              style={{
                width: '100%',
                padding: '14px',
                background: copied ? '#00a863' : 'linear-gradient(180deg, #00d07d 0%, #00a863 50%, #00874e 100%)',
                color: '#fff',
                border: 'none',
                borderRadius: '9999px',
                fontSize: '15px',
                fontWeight: '600',
                cursor: 'pointer',
                boxShadow: '0 6px 18px rgba(0, 168, 99, 0.3)',
                transition: 'transform 0.15s ease'
              }}
              type="button"
            >
              {copied ? '✅ Link Copied!' : 'Copy Link'}
            </button>
          </div>
          <style>{`
            @keyframes slideUp {
              from { transform: translate(-50%, 100%); }
              to { transform: translate(-50%, 0); }
            }
          `}</style>
        </>
      )}
    </div>
  );
}
