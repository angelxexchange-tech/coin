'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { CreditCard } from 'lucide-react';
import { BindBankCardSkeleton } from '../components/Skeletons';
import { handleBack } from '../lib/navigation';
import { postJson } from '@/lib/apiMessages';

const BIND_BANK_CARD_PAGE_CSS = `
  @import url("https://fonts.googleapis.com/css2?family=Mona+Sans:ital,wght@0,200..900;1,200..900&display=swap");

  .page-wrappers.bind-bank-card,
  .bind-bank-card,
  .bind-bank-card * {
    font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    box-sizing: border-box;
  }

  .page-wrappers.bind-bank-card .header .brdc h3,
  .bind-bank-card .header .brdc h3 {
    font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    font-size: 17px !important;
    font-weight: 600 !important;
    color: #111111 !important;
    letter-spacing: -0.2px !important;
  }

  .bind-bank-card .form-bx .form-rw label.text {
    font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    font-size: 13px !important;
    font-weight: 500 !important;
    color: #475569 !important;
    letter-spacing: -0.1px !important;
  }

  .bind-bank-card .form-bx input[type="text"],
  .bind-bank-card .form-bx input[type="number"],
  .bind-bank-card .form-bx input {
    font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    font-size: 15px !important;
    font-weight: 500 !important;
    color: #0f172a !important;
  }

  .bind-bank-card .form-bx input::placeholder {
    font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    font-size: 14px !important;
    font-weight: 400 !important;
    color: #94a3b8 !important;
  }

  .bind-bank-card .form-bx .pos input#ifsc {
    letter-spacing: 0.5px !important;
  }

  .bind-bank-card .form-bx .login-btn {
    font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    font-size: 16px !important;
    font-weight: 600 !important;
    letter-spacing: 0.3px !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    gap: 8px !important;
  }

  .bind-bank-card .bind-card-warning {
    font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    font-size: 13.5px !important;
    font-weight: 400 !important;
    line-height: 1.6 !important;
    color: #71717a !important;
    margin: 0 !important;
  }

  .bind-bank-card .form-message {
    font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    font-size: 14px !important;
    font-weight: 500 !important;
    text-align: center !important;
  }
`;

export default function AddBankCard() {
  const [accountNo, setAccountNo] = useState('');
  const [bankName, setBankName] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [payeeName, setPayeeName] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(''); 
  const [messageType, setMessageType] = useState(''); 
  const [checkingAuth, setCheckingAuth] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.replace('/login');
    } else {
      setCheckingAuth(false);
    }
  }, [router]);

  const handleSubmit = async () => {
    if (!accountNo || !bankName || !ifsc || !payeeName) {
      setMessageType('error');
      setMessage('Please fill all fields.');
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      setMessageType('error');
      setMessage('You must be logged in.');
      return;
    }

    setLoading(true);
    setMessage('');

    const result = await postJson(
      '/api/bank-card',
      { accountNo, bankName, ifsc, payeeName },
      { token, fallback: 'Failed to add bank card' }
    );

    if (result.ok) {
      // ✅ Show success message first
      setMessageType('success');
      setMessage('Bank card added successfully! Redirecting...');
      setAccountNo('');
      setBankName('');
      setIfsc('');
      setPayeeName('');

      // Redirect after 1.5 seconds
      setTimeout(() => {
        router.push('/bank');
      }, 1500);
      return;
    }

    // ❌ Failed: keep what the user typed so they can correct the field the message points to.
    // When the server never answered, the account may have been added anyway.
    setMessageType('error');
    setMessage(result.status === 0 ? `${result.error} Check your bank accounts before adding it again.` : result.error);
    setLoading(false);
  };

  if (checkingAuth) {
    return <BindBankCardSkeleton />;
  }

  return (
    <div>
      <style dangerouslySetInnerHTML={{ __html: BIND_BANK_CARD_PAGE_CSS }} />
      <main>
        <div className="page-wrappers bind-bank-card full-height">
          <header className="header">
            <div className="brdc">
              <div
                className="back-btn"
                onClick={() => handleBack(router, "/bank")}
                style={{ cursor: "pointer", display: "flex", alignItems: "center" }}
              >
                <Image src="/images/back-btn.png" width={24} height={24} alt="Back" />
              </div>
              <h3>Bind bank card</h3>
            </div>
            <div className="right"></div>
          </header>

          <div className="page-wrapperss page-wrapper-ex page-wrapper-login page-wrapper-loginacc form-wrapper">
            <section className="section-1">
              <div className="form-bx">
                <div className="form-rw">
                  <label className="text" htmlFor="account-no">AccNo.</label>
                  <input
                    type="text"
                    id="account-no"
                    placeholder="Please enter Account No."
                    value={accountNo}
                    onChange={(e) => setAccountNo(e.target.value.replace(/\D/g, ''))} // only digits
                  />
                </div>

                <div className="form-rw">
                  <label className="text" htmlFor="bank-name">BankName.</label>
                  <input
                    type="text"
                    id="bank-name"
                    placeholder="Please enter Bank Name."
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                  />
                </div>

                <div className="form-rw">
                  <label className="text" htmlFor="ifsc">IFSC</label>
                  <div className="pos">
                    <input
                      type="text"
                      id="ifsc"
                      placeholder="Please enter IFSC"
                      value={ifsc}
                      onChange={(e) => setIfsc(e.target.value.toUpperCase())} // auto-uppercase
                      maxLength={11} // standard IFSC length
                    />
                  </div>
                </div>

                <div className="form-rw">
                  <label className="text" htmlFor="payee-name">AccName.</label>
                  <input
                    type="text"
                    id="payee-name"
                    placeholder="Please enter Payee Name."
                    value={payeeName}
                    onChange={(e) => setPayeeName(e.target.value)}
                  />
                </div>

                <button
                  className="login-btn"
                  onClick={handleSubmit}
                  disabled={loading}
                >
                  {loading ? 'Submitting...' : <><CreditCard size={18} strokeWidth={2.2} aria-hidden="true" /> Commit</>}
                </button>

                {message && (
                  <p className="form-message" style={{ color: messageType === 'success' ? 'green' : 'red', marginTop: '10px' }}>
                    {message}
                  </p>
                )}
              </div>

              <br />
              <p className="bind-card-warning">
                Please check the information carefully before submission. If transfer
                issues occur due to incorrect information, it is the user's responsibility.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
