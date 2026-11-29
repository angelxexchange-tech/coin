"use client";
export const dynamic = "force-dynamic";
import React, { useEffect, useState } from "react";
import { getJson, postJson } from "@/lib/apiMessages";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { handleBack } from "../lib/navigation";
import { DepositAmountSkeleton } from "../components/Skeletons";

export default function DepositAmount() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const amount = searchParams.get("amount");
  const network = searchParams.get("network");
  const [showModal, setShowModal] = useState(false);
  const [dontRemind, setDontRemind] = useState(false);
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const skipReminder = localStorage.getItem("skipFeeReminder") === "true";
    setDontRemind(skipReminder);
    if (!skipReminder) {
      setShowModal(true);
    }
  }, []);

  const handleOpenWarningModal = () => {
    const skipReminder = localStorage.getItem("skipFeeReminder") === "true";
    setDontRemind(skipReminder);
    setShowModal(true);
  };

  const handleDontRemindChange = (e) => {
    const isChecked = e.target.checked;
    setDontRemind(isChecked);
    if (isChecked) {
      localStorage.setItem("skipFeeReminder", "true");
    } else {
      localStorage.removeItem("skipFeeReminder");
    }
  };

  const [qrCodes, setQrCodes] = useState({ TRC20: "", ERC20: "" });
  const [depositAddresses, setDepositAddresses] = useState({ TRC20: "", ERC20: "" });
  const [depositPaused, setDepositPaused] = useState(false);
  const [pauseNotice, setPauseNotice] = useState("");

  useEffect(() => {
    const fetchSettings = async () => {
      const result = await getJson('/api/settings', { fallback: "Could not load the deposit address" });
      const settings = result.ok ? result.data.settings : null;

      if (settings) {
        setDepositPaused(Boolean(settings.depositPaused || settings.walletTampered));
        setPauseNotice(settings.tamperMessage || "Deposits are temporarily suspended for security verification.");
        setQrCodes({
          TRC20: settings.trc20QrUrl || "",
          ERC20: settings.erc20QrUrl || "",
        });
        setDepositAddresses({
          TRC20: settings.trc20Address || "",
          ERC20: settings.erc20Address || "",
        });
      } else {
        // Without an address there is nowhere to send the USDT, so the page stays locked.
        // Say it could not load rather than implying the platform suspended deposits.
        setDepositPaused(true);
        setPauseNotice(`${result.error || "Could not load the deposit address"} Please reload the page.`);
      }
      setLoading(false);
    };
    fetchSettings();
  }, []);

  // Timer state
  const [timeLeft, setTimeLeft] = useState(0);

  // One countdown per deposit (amount + network), so a new deposit doesn't inherit an old timer
  const expiryKey = `depositExpiryTime:${network}:${amount}`;

  useEffect(() => {
    const duration = 60 * 60 * 1000; // 1 hour in ms
    localStorage.removeItem("depositExpiryTime"); // legacy shared key
    let expiryTime = parseInt(localStorage.getItem(expiryKey), 10);

    if (!expiryTime || expiryTime <= Date.now()) {
      expiryTime = Date.now() + duration;
      localStorage.setItem(expiryKey, expiryTime.toString());
    }

    const updateTimer = () => {
      const remaining = Math.floor((expiryTime - Date.now()) / 1000);
      setTimeLeft(remaining > 0 ? remaining : 0);

      if (remaining <= 0) {
        localStorage.removeItem(expiryKey);
      }
    };

    updateTimer(); // run immediately
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [expiryKey]);

  // Format timer
  const formatTime = (seconds) => {
    const h = String(Math.floor(seconds / 3600)).padStart(2, "0");
    const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
    const s = String(seconds % 60).padStart(2, "0");
    return { h, m, s };
  };

  const { h, m, s } = formatTime(timeLeft);

  // Persistent Txid input
  const [txid, setTxid] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("txid");
    if (saved) setTxid(saved);
  }, []);

  const handleTxidChange = (e) => {
    setTxid(e.target.value);
    localStorage.setItem("txid", e.target.value);
  };

  // Generate deposit ID and create time
  const [depositId, setDepositId] = useState("");
  // Guards against a double tap sending the same deposit ID twice: the second request is
  // refused as a duplicate, which would show an error for a deposit that did go through
  const [submitting, setSubmitting] = useState(false);
  const [createTime, setCreateTime] = useState("");

  useEffect(() => {
    const random14 = Math.floor(10000000000000 + Math.random() * 90000000000000).toString();
    const id = `DEP${random14}`;




    setDepositId(id);

    const now = new Date();
    setCreateTime(now.toLocaleString());
  }, []);

  // Submit handler
  const handleSubmit = async () => {
    if (submitting) return;
    if (depositPaused || !depositAddresses[network]) {
      setMessage({ type: "error", text: pauseNotice || "Deposits are temporarily suspended for security verification." });
      return;
    }

    const value = parseFloat(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setMessage({ type: "error", text: "Enter the amount you sent" });
      return;
    }

    setSubmitting(true);
    const result = await postJson(
      "/api/admin/deposit",
      { amount: value, network, depositId, createTime, txid, address: depositAddresses[network] },
      { token: localStorage.getItem("token"), fallback: "Could not submit the deposit" }
    );

    if (result.ok) {
      setMessage({ type: "success", text: "Deposit submitted ✅" });

      // reset
      localStorage.removeItem("txid");
      localStorage.removeItem(expiryKey);
      setTxid("");

      // redirect after 2 sec
      setTimeout(() => {
        window.location.href = "/exchange";
      }, 1000);
      return;
    }

    setSubmitting(false);
    setMessage({ type: "error", text: result.error });
  };


  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text)
      .then(() => {
        setMessage({ type: "success", text: "Copied to clipboard ✅" });
      })
      .catch(() => {
        setMessage({ type: "error", text: "Failed to copy ❌" });
      });
  };


  return (
    <div>
      <main>
        <div className="page-wrappers no-empty-page deposit-amount-page">
          <header className="header">
            <div className="brdc">
              <div
                className="back-btn"
                onClick={() => handleBack(router, "/exchange")}
                style={{ cursor: "pointer", display: "flex", alignItems: "center" }}
              >
                <img src="/images/back-btn.png" alt="Back" style={{ width: "20px", height: "auto", display: "block" }} />
              </div>
              <h3>Deposit USDT</h3>
            </div>
            <div className="right d-flex" style={{ alignItems: "center" }}>
              <img
                src="images/gray-warn.png"
                alt="Fee Notice"
                onClick={handleOpenWarningModal}
                style={{ cursor: "pointer" }}
              />
              <Link href="/deposit-history" style={{ display: "inline-flex", marginLeft: "10px" }}>
                <img src="images/undo.png" alt="history" style={{ cursor: "pointer" }} />
              </Link>
            </div>
          </header>

          <div className="page-wrapper">
            {depositPaused && (
              <div style={{ backgroundColor: '#fef2f2', border: '1px solid #f87171', color: '#991b1b', padding: '12px 16px', borderRadius: '8px', margin: '16px 12px 0 12px', fontSize: '13px', textAlign: 'center' }}>
                ⚠️ <strong>Notice:</strong> {pauseNotice}
              </div>
            )}
            <section className="section-1 text-center">
              <p className="title">
                <b>Scan the QR code and pay</b>
              </p>

              {/* Dynamic QR */}
              {qrCodes[network] && (
                <div className="image">
                  <img src={qrCodes[network]} className="icon" style={{ height: '100px' }} />
                </div>
              )}

              {/* Timer */}
              <div className="rem-time">
                <span className="num">{h[0]}</span>
                <span className="num">{h[1]}</span>{" "}
                <span className="sep">:</span>
                <span className="num">{m[0]}</span>
                <span className="num">{m[1]}</span>{" "}
                <span className="sep">:</span>
                <span className="num">{s[0]}</span>
                <span className="num">{s[1]}</span> remaining
              </div>

              <p>
                <b>
                  If have transaction fee, don't forget to add it. The transfer
                  amount must match the deposit amount.
                </b>
              </p>

                <style>{`
        .page-wrappers.deposit-amount-page section.section-1 .select-amt.select-amt1 {
    background: transparent;
    gap: 6px;
    margin-top: 10px;
    display: grid;
    grid-template-columns: 1fr;
    padding: 0;
}

.page-wrappers.deposit-amount-page section.section-1 .select-amt input[type="text"] {
    padding: 10px;
    background: #fff !important;
    display: inline-block !important;
    padding: 14px 20px !important;
    border-radius: 10px;
    box-sizing: border-box;
    border: 2px solid #dddddd !important;
}

.select-amt.select-amt1 {}

.select-amt.select-amt1 > p {
    text-align: left;
}

.select-amt.select-amt1 .submit button.button-style.button-style1 {
    width: 100%;
    max-width: 100%;
    padding: 13px 0 !important;
}

.select-amt.select-amt1 .submit {
    width: 100%;
}
      `}</style>

                <p style={{ textAlign: "left", marginTop: 20 }}>
  <b>Transaction hash (TXID)</b>
</p>

  
                
              <div className="select-amt select-amt1">
  <input
    type="text"

    style={{
      width: "100%",
      paddingRight: "50px",
      border: "none",
      outline: "none",
      fontSize: "14px",
      color: "#111",
      background: "transparent",
    }}
  />

    <p
  style={{
    textAlign: "left",
    marginTop: 0,
    fontSize: 12,
    marginBottom: 7,
    paddingLeft: 3
  }}
>
  64 characters, from your wallet's transfer details
</p>

    
  <div className="submit">
    <button
      type="button"
      className="button-style button-style1"
      onClick={handleSubmit}
    >
      I have paid, submit for verification
    </button>
  </div>
</div>
                
              {/* Txid input 
              <div className="select-amt">
                <input
                  type="text"
                  value={txid}
                  onChange={handleTxidChange}
                  placeholder="Please Submit Your TxID"
                  name="txid"
                  style={{
                    width: "100%",
                    paddingRight: "50px",
                    border: "none",
                    outline: "none",
                    fontSize: "14px",
                    color: "#111",
                    background: "transparent",
                  }}
                />
                <div className="submit">
                  <button
                    className="button-style"
                    onClick={handleSubmit}
                    disabled={submitting || timeLeft <= 0 || depositPaused || !depositAddresses[network]} // disable while sending, or if expired or paused
                  >
                    {submitting ? "Submitting…" : "Submit"}
                  </button>
                </div>
              </div>*/}

{/*<p style={{ textAlign: "left", paddingTop: 20, opacity: ".4" }}>
                <b>
                  Your deposit USDT will be immediately to your wallet once
                  enter Txid
                </b>
              </p>*/}
            </section>

            {message && (
              <div
                style={{
                  backgroundColor:
                    message.type === "success" ? "#4caf50" : "#f44336",
                  color: "white",
                  padding: "10px",
                  marginBottom: "12px",
                  borderRadius: "6px",
                  textAlign: "center",
                }}
              >
                {message.text}
              </div>
            )}

            <section className="section-2 inner-space">
              <div className="inside">
                <div className="rw">
                  <p className="title">Deposit Amount</p>
                  <div className="amt">
                    <img src="images/uic.png" className="icon" />{" "}
                    <h3>{amount}</h3>
                  </div>
                </div>

                <div className="rw">
                  <p className="title">Deposit Address</p>
                  <div className="address">
                    {depositAddresses[network]}
                    <span
                      className="copy"
                      onClick={() => handleCopy(depositAddresses[network])}
                      style={{ cursor: "pointer" }}
                    >
                      <img src="images/copy.png" className="icon" />
                    </span>
                  </div>
                </div>

                <div className="warning" style={{ margin: "7px 0" }}>
                  <div className="inside">
                    <img src="images/warn.png" className="icon" />A Only support{" "}
                    <span className="red">{network}-USDT</span>, Any losses
                    caused by your improper operation will be borne by yourself.
                    Please operate with caution and double-check the recharge
                    address carefully
                  </div>
                </div>

                <div className="rw">
                  <p className="title">Deposit ID</p>
                  <div className="address">
                    {depositId}
                    <span
                      className="copy"
                      onClick={() => handleCopy(depositId)}
                      style={{ cursor: "pointer" }}
                    >
                      <img src="images/copy.png" className="icon" />
                    </span>
                  </div>
                </div>

                <div className="rw">
                  <p className="title">Network</p>
                  <div className="amt no-weight">
                    <img
                      src={
                        network === "TRC20"
                          ? "images/tb-ic1.png"
                          : "images/tb-ic2.png"
                      }
                      className="icon"
                    />
                    USDT-{network}
                  </div>
                </div>

                <div className="rw">
                  <p className="title">Create Time</p>
                  <div className="amt no-weight">{createTime}</div>
                </div>

                <div className="rw">
                  <p className="title">Remark</p>
                </div>

                <div className="rw nobrd anc">
                  <p className="title">
                    <a href="#">
                      <b>.</b> {network}-USDT only
                    </a>
                  </p>
                </div>
              </div>
            </section>
          </div>
        </div >
      </main >
      {showModal && (
        <div
          onClick={() => setShowModal(false)}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            backgroundColor: "rgba(0, 0, 0, 0.45)",
            zIndex: 99999,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "20px",
            boxSizing: "border-box",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "16px",
              padding: "24px 20px 20px 20px",
              maxWidth: "340px",
              width: "100%",
              textAlign: "center",
              boxShadow: "0 10px 25px rgba(0, 0, 0, 0.2)",
              fontFamily: '"Mona Sans", sans-serif',
              boxSizing: "border-box",
            }}
          >
            <p
              style={{
                fontSize: "13.5px",
                lineHeight: "1.5",
                color: "#4b5563",
                marginBottom: "16px",
                fontFamily: "inherit",
              }}
            >
              Due to transaction fees charged by the exchange when transferring
              funds, please try to ensure that the deposited amount and the
              amount received are as close as possible.
            </p>
            <p
              style={{
                fontSize: "13.5px",
                lineHeight: "1.5",
                color: "#111827",
                fontWeight: "700",
                marginBottom: "22px",
                fontFamily: "inherit",
              }}
            >
              For example, if the transaction fee for the exchange transfer is 1
              USDT and the deposited amount is 100.23 USDT, the transfer amount
              to the exchange should be 101.23 USDT.
            </p>

            <button
              type="button"
              onClick={() => setShowModal(false)}
              style={{
                backgroundColor: "#111827",
                color: "#ffffff",
                border: "none",
                borderRadius: "999px",
                padding: "9px 38px",
                fontSize: "14px",
                fontWeight: "600",
                cursor: "pointer",
                marginBottom: "16px",
                display: "inline-block",
                outline: "none",
              }}
            >
              Ok
            </button>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  cursor: "pointer",
                  fontSize: "12px",
                  color: "#9ca3af",
                  userSelect: "none",
                }}
              >
                <input
                  type="checkbox"
                  checked={dontRemind}
                  onChange={handleDontRemindChange}
                  style={{
                    marginRight: "6px",
                    accentColor: "#111827",
                    cursor: "pointer",
                    width: "14px",
                    height: "14px",
                  }}
                />
                I already know, next time don't remind.
              </label>
            </div>
          </div>
        </div>
      )}
    </div >
  );
}

