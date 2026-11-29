'use client'
import React, { useState, useEffect } from 'react';
import { CompleteProfileSkeleton } from '../components/Skeletons';
import { handleBack } from '../lib/navigation';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { postJson } from '@/lib/apiMessages';

export default function CompleteProfile() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.replace('/login');
    } else {
      setCheckingAuth(false);
    }
  }, [router]);

  const handleCompleteProfile = async () => {
    if (!fullName.trim()) {
      setError('Please enter your full name');
      return;
    }
    setError('');
    setLoading(true);

    const token = localStorage.getItem('token');
    if (!token) {
      setError('Please log in again');
      setLoading(false);
      return;
    }

    const result = await postJson('/api/update-profile', { fullName, email }, { token, fallback: 'Failed to update profile' });

    if (result.ok) {
      router.push('/home');
      return;
    }

    setError(result.error);
    setLoading(false);
  };

  return (
    <div>
      <main>
        <div className="page-wrappers">
          <div className="page-wrapperss page-wrapper-login page-wrapper-ex page-wrapper-loginacc form-wrapper">
            <div
              className="back-btn"
              onClick={() => handleBack(router, "/login")}
              style={{ cursor: "pointer", display: "flex", alignItems: "center" }}
            >
              <img src="/images/back-btn.png" alt="Back" style={{ width: "20px", height: "auto", display: "block" }} />
            </div>
            <section className="section-1">
              <h3 className="title">
                <b>Welcome to CoinSwitch </b>
              </h3>
              <h4 style={{ fontWeight: 'normal', fontSize: '20px', paddingBottom: '10px', color: '#696969' }}>
                Exchange more, earn more, make your life better.
              </h4>

              <div className="form-bx">
                {error && <p style={{ color: 'red', marginBottom: '10px' }}>{error}</p>}

                <div className="form-rw">
                  <label className="text">Full Name</label>
                  <input
                    type="text"
                    id="ff"
                    placeholder="Full Name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>

                <div className="form-rw">
                  <label className="text">Email <span style={{ color: '#999', fontWeight: 'normal' }}>(optional)</span></label>
                  <div className="pos">
                    <input
                      type="email"
                      id="dd"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  className="login-btn"
                  onClick={handleCompleteProfile}
                  disabled={loading}
                >
                  {loading ? 'Saving...' : 'Complete Profile'}
                </button>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}





