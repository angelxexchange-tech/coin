"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { WalletSkeleton } from "../components/Skeletons";
import UsdtIcon from "../components/UsdtIcon";
import { useConfirm } from "../components/ConfirmProvider";
import { useToast } from "../components/ToastProvider";
import { handleBack } from "../lib/navigation";
import { getJson, deleteJson } from "@/lib/apiMessages";
import { clearSession } from "@/lib/session";

const WALLET_PAGE_CSS = `
  @import url("https://fonts.googleapis.com/css2?family=Mona+Sans:ital,wght@0,200..900;1,200..900&display=swap");

  .wallet-page.phone-container {
    width: 100%;
    max-width: 375px;
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    position: relative;
    box-sizing: border-box;
    -webkit-tap-highlight-color: transparent;
    padding: 0 0 70px;
    background-color: #f7f7f7;
    font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    margin: 0 auto;
  }

  .wallet-page.phone-container * {
    font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    box-sizing: border-box;
  }

  .wallet-page .custom-page-header {
    display: flex !important;
    align-items: center !important;
    justify-content: space-between !important;
    height: 56px !important;
    padding: 0 16px !important;
    background-color: #ffffff !important;
    position: sticky !important;
    top: 0 !important;
    z-index: 100 !important;
    border-bottom: 1px solid #f1f1f1 !important;
    width: 100% !important;
    max-width: 375px !important;
    margin: 0 auto !important;
    box-sizing: border-box !important;
  }

  .wallet-page .custom-header-back {
    width: 32px !important;
    height: 32px !important;
    display: flex !important;
    align-items: center !important;
    justify-content: flex-start !important;
    cursor: pointer !important;
    text-decoration: none !important;
    background: transparent !important;
    border: none !important;
    padding: 0 !important;
    flex-shrink: 0 !important;
  }

  .wallet-page .custom-header-back img {
    width: 18px !important;
    height: 18px !important;
    object-fit: contain !important;
    display: block !important;
  }

  .wallet-page .custom-header-title {
    position: absolute !important;
    left: 0 !important;
    right: 0 !important;
    top: 0 !important;
    bottom: 0 !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    text-align: center !important;
    font-size: 17px !important;
    font-weight: 600 !important;
    color: #111111 !important;
    margin: 0 auto !important;
    padding: 0 !important;
    font-family: "Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    letter-spacing: -0.2px !important;
    white-space: nowrap !important;
    pointer-events: none !important;
  }

  .wallet-page .custom-header-back {
    position: relative !important;
    z-index: 2 !important;
  }

  .wallet-page .custom-header-spacer {
    position: relative !important;
    z-index: 2 !important;
  }

  .wallet-page .custom-header-spacer {
    width: 32px !important;
    height: 32px !important;
    flex-shrink: 0 !important;
    display: flex !important;
    align-items: center !important;
    justify-content: flex-end !important;
  }

  .wallet-page .listContent {
    padding: 16px;
    flex: 1 1;
    background-color: #fcfcfc;
  }

  .wallet-page .walletCard {
    border: 1.5px solid #f0f0f0;
    border-radius: 12px;
    padding: 16px;
    margin-bottom: 16px;
    background: #fff;
    position: relative;
    cursor: pointer;
  }

  .wallet-page .cardMain {
    display: flex;
    align-items: flex-start;
    margin-bottom: 14px;
    padding-right: 0;
  }

  .wallet-page .tokenIcon {
    width: 38px;
    height: 38px;
    margin-right: 12px;
    object-fit: contain;
  }

  .wallet-page .details {
    flex: 1 1;
  }

  .wallet-page .tokenName {
    font-weight: 800;
    font-size: 16px;
    display: flex;
    align-items: center;
    margin-bottom: 6px;
    color: #000;
  }

  .wallet-page .usdtSmall {
    width: 18px;
    height: 18px;
    margin-left: 6px;
    object-fit: contain;
  }

  .wallet-page .addressText {
    font-size: 13px;
    color: #222;
    word-break: break-all;
    line-height: 1.5;
    font-weight: 400;
    position: relative;
    width: 100%;
  }

  .wallet-page .checkIcon {
    width: 18px;
    height: 18px;
    position: absolute;
    right: 0;
    top: 0;
  }

  .wallet-page .flexitem {
    width: 90%;
  }

  .wallet-page .cardFooter {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-top: 1px solid #f8f8f8;
    padding-top: 12px;
  }

  .wallet-page .timeLabel {
    color: #111;
    font-size: 12px;
  }

  .wallet-page .deleteBtn {
    width: 20px;
    height: 20px;
    opacity: 0.3;
    cursor: pointer;
    transition: opacity 0.2s;
  }

  .wallet-page .deleteBtn:hover {
    opacity: 0.6;
  }

  .wallet-page .noData {
    text-align: center;
    color: #ccc;
    font-size: 14px;
    margin: 40px 0;
    font-weight: 600;
  }

  .wallet-page .bottomAction {
    margin-top: 10px;
  }

  .wallet-page .addBtn {
    width: 100%;
    background: linear-gradient(180deg, #00d07d 0%, #00a863 50%, #00874e 100%);
    color: #fff;
    border: none;
    padding: 14px 10px;
    border-radius: 9999px;
    font-size: 16px;
    font-weight: 600;
    cursor: pointer;
    box-shadow: 0 6px 18px rgba(0, 168, 99, 0.3);
    transition: transform 0.1s;
  }

  .wallet-page .addBtn:active {
    transform: scale(0.98);
  }
`;

function formatWalletDate(dateStr) {
  if (!dateStr) return "";
  const a = new Date(dateStr);
  const day = a.getDate();
  const month = a.toLocaleString("en-US", { month: "short" });
  const year = a.getFullYear();
  const time = a.toLocaleTimeString("en-US", { hour12: false });
  return `Create time: ${day} ${month} ${year} at ${time}`;
}

function WalletContent() {
  const [wallets, setWallets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { confirm } = useConfirm();
  const { showToast } = useToast();
  const currencyParam = searchParams.get("currency");
  const currency = currencyParam === "PAYX" ? "PAYX" : "USDT";

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      router.replace("/login");
      return;
    }
    const saved = localStorage.getItem("selectedWallet");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.id && parsed.id !== "default") {
          setSelectedId(parsed.id);
        } else {
          localStorage.removeItem("selectedWallet");
        }
      } catch (e) {
        localStorage.removeItem("selectedWallet");
      }
    }
  }, [router]);

  useEffect(() => {
    const fetchWallets = async () => {
      const token = localStorage.getItem("token");
      if (!token) return router.push("/login");

      const result = await getJson("/api/crypto-wallets", { token, fallback: "Failed to fetch wallets" });

      // Only a rejection ends the session. A 404 means the route was not found, which is a
      // deployment problem, not an expired token, and must not log anyone out.
      if (result.status === 401 || result.status === 403) {
        clearSession();
        router.push("/login");
        return;
      }

      if (result.ok) setWallets(result.data.wallets || []);
      else setError(result.error);
      setLoading(false);
    };

    fetchWallets();
  }, [router]);

  const handleSelect = (wallet) => {
    setSelectedId(wallet.id);
    localStorage.setItem("selectedWallet", JSON.stringify(wallet));
    router.push("/withdraw");
  };

  const handleDelete = async (id, e) => {
    if (e) e.stopPropagation();
    const confirmed = await confirm({
      title: "Delete Wallet Address",
      message: "Are you sure you want to delete this wallet? This action cannot be undone.",
      confirmText: "Delete",
      cancelText: "Cancel",
      danger: true,
    });
    if (!confirmed) return;

    const token = localStorage.getItem("token");
    const result = await deleteJson(`/api/crypto-wallets/${id}`, undefined, { token, fallback: "Failed to delete wallet" });

    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }

    setWallets((prev) => prev.filter((w) => w.id !== id));
    const saved = localStorage.getItem("selectedWallet");
    if (saved) {
      try {
        if (JSON.parse(saved).id === id) {
          localStorage.removeItem("selectedWallet");
          setSelectedId(null);
        }
      } catch (e) { }
    }
    showToast("Wallet deleted.", "success");
  };

  return (
    <div className="wallet-page phone-container">
      <style dangerouslySetInnerHTML={{ __html: WALLET_PAGE_CSS }} />

      <header className="custom-page-header">
        <button
          type="button"
          onClick={() => handleBack(router, currency ? `/withdraw?currency=${currency}` : "/withdraw")}
          className="custom-header-back"
          aria-label="Back"
        >
          <img src="/images/back-btn.png" alt="Back" />
        </button>
        <h1 className="custom-header-title">Select wallet address</h1>
        <div className="custom-header-spacer" />
      </header>

      <div className="listContent">
        {loading ? (
          <WalletSkeleton />
        ) : error ? (
          <p style={{ color: "red", marginTop: "10px" }}>{error}</p>
        ) : wallets.length === 0 ? (
          <div className="noData">No more data</div>
        ) : (
          wallets.map((wallet) => (
            <div
              key={wallet.id}
              className="walletCard"
              onClick={() => handleSelect(wallet)}
            >
              <div className="cardMain">
                <img
                  src="/images/tb-ic1.png"
                  className="tokenIcon"
                  alt="TRC20 Logo"
                />
                <div className="details">
                  <div className="tokenName">
                    TRC20–{wallet.currency || "USDT"}
                    {wallet.currency === "PAYX" ? (
                      <img
                        src="/images/payx.jpg"
                        className="usdtSmall"
                        alt="PAYX"
                      />
                    ) : (
                      <UsdtIcon size={18} className="usdtSmall" />
                    )}
                  </div>
                  <div className="addressText">
                    <div className="flexitem"> {wallet.address}</div>
                    {selectedId === wallet.id && (
                      <svg
                        className="checkIcon"
                        viewBox="0 0 24 24"
                        fill="none"
                      >
                        <circle cx="12" cy="12" r="12" fill="#00c853" />
                        <path
                          d="M7 12l3 3 7-7"
                          stroke="#fff"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </div>
                </div>
              </div>

              <div className="cardFooter">
                <span className="timeLabel">
                  {wallet.createdAt ? formatWalletDate(wallet.createdAt) : ""}
                </span>
                <svg
                  className="deleteBtn"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#666"
                  strokeWidth="2"
                  onClick={(e) => handleDelete(wallet.id, e)}
                >
                  <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2M10 11v6M14 11v6" />
                </svg>
              </div>
            </div>
          ))
        )}

        <div className="bottomAction">
          <Link href={currency ? `/wallet/add?currency=${currency}` : "/wallet/add"}>
            <button className="addBtn">+Add wallet address</button>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function WalletPage() {
  return (
    <Suspense fallback={<WalletSkeleton />}>
      <WalletContent />
    </Suspense>
  );
}
