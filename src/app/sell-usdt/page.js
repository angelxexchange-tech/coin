"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import useSettings from "../components/useSettings";
import UsdtIcon from "../components/UsdtIcon";
import { inrPayout } from "../lib/rates";
import { SellUsdtSkeleton } from "../components/Skeletons";
import { handleBack } from "../lib/navigation";
import { getJson, postJson } from "@/lib/apiMessages";

export default function AddBank() {
  const router = useRouter();

  const [banks, setBanks] = useState([]);
  const [selectedBankId, setSelectedBankId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [amount, setAmount] = useState("");
  const [balance, setBalance] = useState(0);
  const settings = useSettings();
  const rate = settings?.rate;
  const withdrawMin = settings?.withdrawMin;
  const withdrawMax = settings?.withdrawMax;
  const withdrawFee = settings?.withdrawFee;
  const withdrawFeePercent = settings?.withdrawFeePercent;
  const rateTiers = settings?.rateTiers || [];

  const selectedBank = banks.find((b) => b.id === selectedBankId);

  // ✅ Auth guard
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) router.replace("/login");
  }, [router]);

  useEffect(() => {
    // Show the bank picked on the bank page right away (read after mount to avoid a
    // hydration mismatch), then refresh from the server in case it was deleted
    let storedBank = null;
    try {
      storedBank = JSON.parse(localStorage.getItem("selectedBank"));
    } catch { }
    if (storedBank) {
      setBanks([storedBank]);
      setSelectedBankId(storedBank.id);
      setLoading(false);
    }
    fetchBanks();
    fetchBalance();
  }, []);

  const fetchBanks = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/login");
      return;
    }

    const result = await getJson("/api/bank-card", { token, fallback: "Could not load your bank accounts" });

    if (result.status === 401) {
      router.replace("/login");
      return;
    }

    if (result.ok) {
      const list = result.data.banks || [];
      setBanks(list);
      // Keep the current choice if it still exists, otherwise fall back to the saved default
      setSelectedBankId((prev) =>
        list.some((b) => b.id === prev) ? prev : (list.find((b) => b.isSelected)?.id || null)
      );
    } else {
      setMessage(result.error);
    }
    setLoading(false);
  };

  const fetchBalance = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/login");
      return;
    }

    const result = await getJson("/api/wallet", { token });

    if (result.status === 401) {
      router.replace("/login");
      return;
    }

    if (result.ok) setBalance(result.data.usdtAvailable || 0);
  };

  const handleConfirm = async () => {
    const amt = parseFloat(amount);

    if (!amount || isNaN(amt)) {
      setMessage("Please enter an amount.");
      setSuccessMessage(""); // clear success
      return;
    }
    if (withdrawMin > 0 && withdrawMin > amt) {
      setMessage(`❌ Minimum ${withdrawMin} USDT.`);
      setSuccessMessage("");
      return;
    }
    if (withdrawMax > 0 && amt > withdrawMax) {
      setMessage(`❌ Maximum ${withdrawMax} USDT.`);
      setSuccessMessage("");
      return;
    }
    if (amt > balance) {
      setMessage(`❌ Insufficient balance. You have ${balance} USDT. Please add funds.`);
      setSuccessMessage("");
      return;
    }
    if (!selectedBank) {
      setMessage("Please select a bank account.");
      setSuccessMessage("");
      return;
    }

    setMessage("");
    setSuccessMessage(""); // clear previous success

    const result = await postJson(
      "/api/admin/selling-request",
      { bank: selectedBank, amount: amt },
      { token: localStorage.getItem("token"), fallback: "Failed to send selling request" }
    );

    if (result.ok) {
      setSuccessMessage("✅ Selling request sent for the confirmation!. please wait....");
      setAmount(""); // reset input
      setMessage("");
      setTimeout(() => setSuccessMessage(""), 5000); // hide after 5s
    } else {
      // A timed-out request may still have been placed, so don't invite a blind retry
      setMessage(result.status === 0 ? `${result.error} Check your history before trying again.` : result.error);
    }
  };

  if (loading) {
    return <SellUsdtSkeleton />;
  }

  const selectedBankCardStyle = {
    borderTop: "1px solid #ccc",
    borderBottom: "1px solid #ccc",
  };

  return (
    <div>
      <main>
        <div className="page-wrappers no-empty-page deposit-amount-page add-bank-page">
          {/* HEADER */}
          <header className="header">
            <div className="brdc">
              <div
                className="back-btn"
                onClick={() => handleBack(router, "/exchange")}
                style={{ cursor: "pointer", display: "flex", alignItems: "center" }}
              >
                <img src="/images/back-btn.png" alt="Back" style={{ width: "20px", height: "auto", display: "block" }} />
              </div>
              <h3>Exchange</h3>
            </div>
            <div className="right">
              <img src="images/undo.png" />
            </div>
          </header>

          {/* CONTENT */}
          <div className="page-wrapper page-wrapper-ex">
            <div className="bnr"><img src="images/top-bnr.png" style={{ width: "100%", float: "left" }} /></div>
            {/* BANK SELECTION */}
            <section className="section-1 text-center">
              <div className="dflex border-btm">
                <p className="title" style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <img
                    src="/images/select-payee-link.png"
                    alt=""
                    aria-hidden="true"
                    width={18}
                    height={18}
                    style={{ width: "18px", height: "18px", objectFit: "contain", flexShrink: 0 }}
                  />
                  <b>Select payee</b>
                </p>
                <div className="image">
                  <Link href="/bank">
                    <img src="images/add-u-icon.png" className="icon" />
                  </Link>
                </div>
              </div>

              {selectedBank ? (
                <div style={selectedBankCardStyle}>
                  <div
                    style={{
                      borderBottom: "1px solid #ddd",
                      padding: "10px 0",
                      fontSize: "12px",
                      color: "gray",
                      display: "flex",
                      justifyContent: "space-between",
                    }}
                  >
                    <span>Account No.</span>
                    <span>{selectedBank.accountNo}</span>
                  </div>

                  <div
                    style={{
                      borderBottom: "1px solid #ddd",
                      padding: "10px 0",
                      fontSize: "12px",
                      color: "gray",
                      display: "flex",
                      justifyContent: "space-between",
                    }}
                  >
                    <span>IFSC</span>
                    <span style={{ color: "black" }}>{selectedBank.ifsc}</span>
                  </div>

                  <div
                    style={{
                      padding: "10px 0",
                      fontSize: "12px",
                      color: "gray",
                      display: "flex",
                      justifyContent: "space-between",
                    }}
                  >
                    <span>Payee Name</span>
                    <span style={{ color: "black" }}>{selectedBank.payeeName}</span>
                  </div>
                </div>
              ) : (
                <div className="add-bank">
                  <Link href="/bind-bank-card" className="button-style">
                    <img src="images/addicon.png" className="icon" /> Add bank account
                  </Link>
                </div>
              )}
            </section>

            {/* SELL AMOUNT */}
            <section className="section-2 inner-space">
              <div className="inside">
                <div className="btm">
                  <p className="title">Sell USDT</p>
                  <div className="select-amt" style={{ position: "relative", border: '1px solid #ddd', padding: '6px' }}>
                    <input
                      type="number"
                      placeholder="Please enter the amount"
                      name="amt"
                      id="rrd"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      style={{
                        width: "100%",
                        paddingRight: "50px",
                        border: "none",
                        outline: "none",
                        fontSize: "12px",
                        color: "#111",
                        background: "transparent",
                        zIndex: 2,
                        position: "relative",
                      }}
                    />
                    <div
                      className="amt"
                      style={{
                        position: "absolute",
                        right: "10px",
                        top: "50%",
                        transform: "translateY(-50%)",
                        pointerEvents: "none",
                      }}
                    >
                      <UsdtIcon size={20} className="icon" style={{ marginRight: "6px", verticalAlign: "middle" }} /> USDT
                    </div>

                    <style jsx>{`
                      input::-webkit-outer-spin-button,
                      input::-webkit-inner-spin-button {
                        -webkit-appearance: none;
                        margin: 0;
                      }
                      input[type="number"] {
                        -moz-appearance: textfield;
                      }
                      ::placeholder {
                        color: gray;
                        font-size: 12px;
                      }
                    `}</style>
                  </div>
                </div>

                {/* ❌ Error message */}
                {message && <p className="error" style={{ padding: "10px", fontSize: "12px", color: "red", fontWeight: "500" }}>{message}</p>}

                {/* ✅ Success message */}
                {successMessage && <p className="success" style={{ padding: "10px", fontSize: "12px", color: "green", fontWeight: "500" }}>{successMessage}</p>}

                {/* EXTRA INFO */}
                <div className="dflex avail">
                  <p className="title clrgren" style={{ fontSize: "10px", fontWeight: "600" }}>
                    Available($) {balance}{" "}
                    <UsdtIcon size={13} className="icon" style={{ verticalAlign: "middle" }} />
                  </p>
                  <p style={{ fontSize: "11px", fontWeight: "600" }}>1USDT=₹{rate}</p>
                </div>

                {/* ✅ Conversion Message */}
                {amount && rate && (
                  <p style={{ fontSize: "12px", color: "black", fontWeight: "bold" }}>
                    You will receive Rs. {inrPayout(parseFloat(amount) || 0, settings).toLocaleString("en-IN")}
                  </p>
                )}
              </div>
            </section>

            {rateTiers.length > 0 && (
              <section className="table-section">
                <div className="pricerefBx">
                  <table width="100%">
                    <thead>
                      <tr>
                        <th>Exchanges($)</th>
                        <th>Prices(₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rateTiers.map((tier, idx) => {
                        const next = rateTiers[idx + 1];
                        return (
                          <tr key={idx}>
                            <td>
                              &gt;={tier.minAmount}{next && <> and &lt;{next.minAmount}</>}
                            </td>
                            <td>
                              {rate}+ <span className="red">{tier.bonus}</span>
                            </td>
                          </tr>
                        );
                      })}
                      <tr>
                        <td colSpan={2}>
                          Larger exchanges get a bonus on top of the platform rate.
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* FOOTER */}
            <div className="warning inner-space">
              <div className="login-bx" style={{ borderRadius: "9999px" }}>
                <button style={{ marginBottom: '0' }} className="login-btn" onClick={handleConfirm}>
                  Confirm
                </button>

              </div>
              <div className="inside">
                In order to get your funds back better, faster and more conveniently,
                your exchange order may be split into multiple parts
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
































