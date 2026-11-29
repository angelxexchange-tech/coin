"use client";
import { useState, useEffect } from "react";
import Icon from '../components/Icon';
import { useRouter } from "next/navigation";
import { AdminLoginSkeleton } from "@/app/components/Skeletons";
import { postJson } from "@/lib/apiMessages";

export default function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const checkAdmin = async () => {
      try {
        const res = await fetch("/api/admin/check-session");
        if (res.ok) router.replace("/admin/dashboard");
      } catch (err) {
        // no cookie
      }
    };
    checkAdmin();
  }, [router]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const result = await postJson(
      "/api/admin/login",
      { email, password, code: needsCode ? code : undefined },
      { fallback: "Invalid credentials" }
    );

    // The step-up prompt comes back on both the success and the failure path
    if (result.data.twoFactorRequired) {
      setNeedsCode(true);
      setCode("");
      if (!result.ok) setError(result.data.error || "That code is not valid");
    } else if (result.ok) {
      router.replace("/admin/dashboard");
      return;
    } else {
      setError(result.error);
    }
    setLoading(false);
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap');

        .admin-login-root {
          position: relative;
          min-height: 100vh;
          width: 100%;
          background: #020617;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 32px 16px;
          overflow: hidden;
          font-family: 'Poppins', ui-sans-serif, system-ui, sans-serif;
          box-sizing: border-box;
        }
        .admin-login-root *, .admin-login-root *::before, .admin-login-root *::after { box-sizing: border-box; }

        /* Ambient glows */
        .glow-a, .glow-b { position: absolute; border-radius: 50%; pointer-events: none; }
        .glow-a {
          top: 25%; left: 50%; transform: translate(-50%, -50%);
          width: 600px; height: 600px; filter: blur(120px);
          background: linear-gradient(45deg, rgba(49, 169, 246, 0.2), rgba(32, 153, 243, 0.1), rgba(147, 51, 234, 0.1));
        }
        .glow-b {
          bottom: 40px; right: 40px; width: 350px; height: 350px; filter: blur(90px);
          background: linear-gradient(135deg, rgba(245, 179, 1, 0.1), rgba(49, 169, 246, 0.1), #0f172a);
        }

        /* Glass card */
        .login-card {
          position: relative; z-index: 10;
          width: 100%; max-width: 460px;
          background: rgba(15, 23, 42, 0.8);
          backdrop-filter: blur(24px); -webkit-backdrop-filter: blur(24px);
          border: 1px solid #1e293b;
          border-radius: 24px;
          padding: 40px;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5);
          display: flex; flex-direction: column; align-items: center;
        }

        .login-head { display: flex; flex-direction: column; align-items: center; text-align: center; margin-bottom: 32px; }
        .logo-wrap { position: relative; margin-bottom: 12px; }
        .logo-ring {
          width: 64px; height: 64px; border-radius: 16px; padding: 2px;
          background: linear-gradient(45deg, #3CB3FA, #31A9F6, #2099F3);
          box-shadow: 0 8px 25px rgba(49, 169, 246, 0.4);
        }
        .logo-inner {
          width: 100%; height: 100%; border-radius: 14px; background: #020617;
          display: flex; align-items: center; justify-content: center;
          color: #31A9F6; font-size: 28px;
        }
        .live-dot { position: absolute; top: -4px; right: -4px; width: 16px; height: 16px; }
        .live-dot::before, .live-dot::after { content: ''; position: absolute; inset: 0; border-radius: 50%; }
        .live-dot::before { background: #34d399; opacity: 0.75; animation: ping 1.2s cubic-bezier(0, 0, 0.2, 1) infinite; }
        .live-dot::after { background: #10b981; border: 2px solid #020617; }
        @keyframes ping { 75%, 100% { transform: scale(2); opacity: 0; } }

        .portal-badge {
          display: inline-flex; align-items: center; gap: 8px;
          background: rgba(30, 41, 59, 0.8); border: 1px solid rgba(51, 65, 85, 0.6);
          padding: 4px 12px; border-radius: 9999px; margin-bottom: 8px;
          font-size: 11px; font-weight: 600; letter-spacing: 0.05em; color: #cbd5e1; text-transform: uppercase;
        }
        .portal-badge i { color: #F5B301; font-size: 11px; }
        .login-title { font-size: 30px; font-weight: 800; color: #ffffff; letter-spacing: -0.5px; margin: 0; }
        .login-sub { font-size: 12px; color: #94a3b8; margin: 4px 0 0; }

        .login-form { width: 100%; display: flex; flex-direction: column; gap: 20px; }
        .field-label { display: block; font-size: 12px; font-weight: 600; color: #cbd5e1; margin: 0 0 6px 4px; }
        .field-wrap { position: relative; display: flex; align-items: center; }
        .field-prefix { position: absolute; left: 14px; color: #94a3b8; font-size: 15px; pointer-events: none; }
        .field-input {
          width: 100%; height: 48px;
          background: rgba(2, 6, 23, 0.7) !important;
          border: 1px solid #1e293b !important;
          border-radius: 12px;
          padding: 0 16px 0 44px;
          font-size: 14px; font-family: inherit;
          color: #ffffff !important;
          outline: none; margin: 0 !important;
          transition: border-color 0.2s, box-shadow 0.2s;
        }
        .field-input::placeholder { color: #64748b; }
        .field-input:focus { border-color: #31A9F6 !important; box-shadow: 0 0 0 1px #31A9F6; }
        .field-input:-webkit-autofill {
          -webkit-box-shadow: 0 0 0 1000px #020617 inset !important;
          -webkit-text-fill-color: #ffffff !important;
        }
        .field-suffix {
          position: absolute; right: 14px; background: none; border: none; padding: 0;
          color: #94a3b8; cursor: pointer; font-size: 14px; transition: color 0.2s;
        }
        .field-suffix:hover { color: #e2e8f0; }

        .error-box {
          padding: 12px; border-radius: 12px; text-align: center;
          background: rgba(69, 10, 10, 0.6); border: 1px solid rgba(153, 27, 27, 0.8);
          color: #fca5a5; font-size: 12px; font-weight: 500;
        }

        .submit-btn {
          width: 100%; height: 48px; margin-top: 8px;
          border: none; border-radius: 12px; cursor: pointer;
          background: linear-gradient(90deg, #3CB3FA, #31A9F6, #2099F3);
          color: #ffffff; font-family: inherit; font-size: 16px; font-weight: 700; letter-spacing: 0.02em;
          box-shadow: 0 6px 25px rgba(49, 169, 246, 0.35);
          display: flex; align-items: center; justify-content: center; gap: 8px;
          transition: opacity 0.2s, transform 0.1s;
        }
        .submit-btn:hover:not(:disabled) { opacity: 0.95; }
        .submit-btn:active:not(:disabled) { transform: scale(0.99); }
        .submit-btn:disabled { opacity: 0.75; cursor: not-allowed; }
        .btn-spinner {
          width: 18px; height: 18px; border-radius: 50%;
          border: 2px solid rgba(255, 255, 255, 0.35); border-top-color: #ffffff;
          animation: spin 0.8s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        .code-back { background: none; border: none; padding: 0; color: #31A9F6; font: inherit; cursor: pointer; }
        .login-foot { margin-top: 32px; padding-top: 20px; width: 100%; border-top: 1px solid rgba(30, 41, 59, 0.8); text-align: center; }
        .login-foot p { font-size: 11px; color: #64748b; margin: 0; }

        @media (max-width: 480px) {
          .login-card { padding: 32px 24px; }
          .login-title { font-size: 24px; }
        }
      `}</style>

      <div className="admin-login-root">
        <div className="glow-a" />
        <div className="glow-b" />

        <div className="login-card">
          <div className="login-head">
            <div className="logo-wrap">
              <div className="logo-ring">
                <div className="logo-inner"><Icon name="shield-alt" /></div>
              </div>
              <span className="live-dot" />
            </div>
            <div className="portal-badge">
              <Icon name="star" />
              CoinSwitch Enterprise Security
            </div>
            <h1 className="login-title">Admin Portal</h1>
            <p className="login-sub">Access platform governance, analytics & operations</p>
          </div>

          <form onSubmit={handleLogin} className="login-form">
            {needsCode ? (
              <div>
                <label className="field-label" htmlFor="admin-code">Authenticator code</label>
                <div className="field-wrap">
                  <span className="field-prefix"><Icon name="mobile-alt" /></span>
                  <input
                    id="admin-code"
                    className="field-input"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="6-digit code or a recovery code"
                    required
                    autoFocus
                    autoComplete="one-time-code"
                  />
                </div>
                <p className="login-sub" style={{ marginLeft: 4 }}>
                  Open your authenticator app, or use one of your recovery codes.{" "}
                  <button type="button" className="code-back" onClick={() => { setNeedsCode(false); setError(""); }}>Back</button>
                </p>
              </div>
            ) : (
            <>
            <div>
              <label className="field-label" htmlFor="admin-email">Email Address</label>
              <div className="field-wrap">
                <span className="field-prefix"><Icon name="user" /></span>
                <input
                  id="admin-email"
                  type="email"
                  className="field-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter admin email"
                  required
                  autoComplete="email"
                />
              </div>
            </div>

            <div>
              <label className="field-label" htmlFor="admin-password">Security Password</label>
              <div className="field-wrap">
                <span className="field-prefix"><Icon name="lock" /></span>
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  className="field-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter security password"
                  required
                  autoComplete="current-password"
                  style={{ paddingRight: "44px" }}
                />
                <button
                  type="button"
                  className="field-suffix"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Toggle password visibility"
                >
                  <Icon name={showPassword ? "eye" : "eye-slash"} />
                </button>
              </div>
            </div>
            </>
            )}

            {error && (
              <div className="error-box" role="alert">{error}</div>
            )}

            <button type="submit" className="submit-btn" disabled={loading} id="admin-login-btn">
              {loading ? (
                <>
                  <span className="btn-spinner" />
                  Authenticating...
                </>
              ) : (
                <>
                  {needsCode ? "Verify and Sign In" : "Sign In to Dashboard"}
                  <Icon name="arrow-right" style={{ fontSize: "14px" }} />
                </>
              )}
            </button>
          </form>

          <div className="login-foot">
            <p>Protected by encrypted admin session authorization.</p>
          </div>
        </div>
      </div>
    </>
  );
}
