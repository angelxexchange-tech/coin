"use client";
import React from "react";

export function SkeletonBox({ width = "100%", height = "16px", borderRadius = "6px", style = {}, className = "" }) {
  return (
    <div
      className={`skeleton-box ${className}`}
      style={{
        width,
        height,
        borderRadius,
        ...style,
      }}
    />
  );
}

// 1. HOME SCREEN SKELETON
export function HomeSkeleton() {
  return (
    <div className="page-wrappers page-wrapper-ex home-wrappers fullheight" style={{ minHeight: "100vh" }}>
      {/* Header */}
      <header className="header" style={{ position: "relative", display: "flex", justifyContent: "flex-end", padding: "16px" }}>
        <SkeletonBox width="28px" height="28px" borderRadius="50%" />
      </header>

      <div className="page-wrapper page-wrapper-ex" style={{ padding: "0 16px" }}>
        {/* User Profile */}
        <section className="section-1" style={{ textAlign: "center", padding: "10px 0 20px" }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: "12px" }}>
            <SkeletonBox width="64px" height="64px" borderRadius="50%" />
          </div>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: "18px" }}>
            <SkeletonBox width="140px" height="20px" borderRadius="6px" />
          </div>

          {/* 3 Wallet Boxes */}
          <div className="tab-inl" style={{ display: "flex", gap: "10px", justifyContent: "space-between" }}>
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bx"
                style={{
                  flex: 1,
                  background: "#ffffff",
                  borderRadius: "12px",
                  padding: "12px 8px",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.03)",
                }}
              >
                <SkeletonBox width="60%" height="12px" style={{ margin: "0 auto 8px" }} />
                <SkeletonBox width="80%" height="18px" style={{ margin: "0 auto" }} />
              </div>
            ))}
          </div>
        </section>

        {/* USDT Exchange Banner Card */}
        <section className="section-2a" style={{ marginTop: "14px" }}>
          <div
            className="inside"
            style={{
              background: "#ffffff",
              borderRadius: "16px",
              padding: "16px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              boxShadow: "0 2px 8px rgba(0,0,0,0.03)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <SkeletonBox width="42px" height="42px" borderRadius="50%" />
              <div>
                <SkeletonBox width="110px" height="18px" style={{ marginBottom: "6px" }} />
                <SkeletonBox width="85px" height="12px" />
              </div>
            </div>
            <SkeletonBox width="80px" height="34px" borderRadius="8px" />
          </div>
        </section>

        {/* 9 Quick Action Cards Grid (3x3) */}
        <section className="section-3" style={{ marginTop: "20px" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: "12px",
            }}
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
              <div
                key={i}
                style={{
                  background: "#ffffff",
                  borderRadius: "16px",
                  padding: "16px 8px 14px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.03)",
                }}
              >
                <SkeletonBox width="38px" height="38px" borderRadius="10px" style={{ marginBottom: "10px" }} />
                <SkeletonBox width="70%" height="12px" borderRadius="4px" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

// 2. LANDING / INDEX SCREEN SKELETON
export function LandingSkeleton() {
  return (
    <div className="page-wrappers" style={{ background: "#f9f9f9", minHeight: "100vh", paddingBottom: "70px" }}>
      {/* Header */}
      <header
        className="header"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "14px 16px",
          background: "#ffffff",
          borderBottom: "1px solid #eee",
        }}
      >
        <SkeletonBox width="105px" height="32px" borderRadius="6px" />
        <SkeletonBox width="28px" height="28px" borderRadius="50%" />
      </header>

      <div className="page-wrapper" style={{ padding: "14px 16px" }}>
        {/* Carousel Banner */}
        <SkeletonBox width="100%" height="145px" borderRadius="14px" style={{ marginBottom: "14px" }} />

        {/* Notice Bar */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: "10px",
            padding: "10px 14px",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            marginBottom: "14px",
            border: "1px solid #f0f0f0",
          }}
        >
          <SkeletonBox width="18px" height="18px" borderRadius="4px" />
          <SkeletonBox width="80%" height="13px" borderRadius="4px" />
        </div>

        {/* Rate Banner */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: "14px",
            padding: "16px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "16px",
            border: "1px solid #f0f0f0",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <SkeletonBox width="40px" height="40px" borderRadius="50%" />
            <div>
              <SkeletonBox width="90px" height="16px" style={{ marginBottom: "6px" }} />
              <SkeletonBox width="70px" height="12px" />
            </div>
          </div>
          <SkeletonBox width="85px" height="34px" borderRadius="8px" />
        </div>

        {/* Quick Features 3 cards */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "10px", marginBottom: "16px" }}>
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              style={{
                background: "#ffffff",
                borderRadius: "12px",
                padding: "14px 8px",
                textAlign: "center",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                border: "1px solid #f0f0f0",
              }}
            >
              <SkeletonBox width="34px" height="34px" borderRadius="8px" style={{ marginBottom: "8px" }} />
              <SkeletonBox width="60%" height="11px" />
            </div>
          ))}
        </div>

        {/* Recent List / Cards */}
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {[1, 2].map((i) => (
            <div
              key={i}
              style={{
                background: "#ffffff",
                borderRadius: "12px",
                padding: "14px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                border: "1px solid #f0f0f0",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <SkeletonBox width="36px" height="36px" borderRadius="50%" />
                <div>
                  <SkeletonBox width="100px" height="14px" style={{ marginBottom: "6px" }} />
                  <SkeletonBox width="60px" height="11px" />
                </div>
              </div>
              <SkeletonBox width="65px" height="16px" borderRadius="4px" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// 3. LOGIN SCREEN SKELETON
export function LoginSkeleton() {
  return (
    <div className="page-wrappers full-height" style={{ minHeight: "100vh", background: "#f8f9fa" }}>
      <div className="page-wrapperss page-wrapper-ex page-wrapper-login" style={{ padding: "20px 16px" }}>
        {/* Banner Media */}
        <div style={{ textAlign: "center", marginBottom: "20px" }}>
          <SkeletonBox width="100%" height="220px" borderRadius="16px" />
        </div>

        {/* Welcome Text */}
        <div style={{ textAlign: "center", marginBottom: "24px" }}>
          <SkeletonBox width="190px" height="22px" style={{ margin: "0 auto 10px" }} />
          <SkeletonBox width="260px" height="13px" style={{ margin: "0 auto 6px" }} />
          <SkeletonBox width="200px" height="13px" style={{ margin: "0 auto" }} />
        </div>

        {/* Form Container */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: "16px",
            padding: "20px 16px",
            boxShadow: "0 2px 10px rgba(0,0,0,0.03)",
          }}
        >
          <SkeletonBox width="100%" height="48px" borderRadius="10px" style={{ marginBottom: "14px" }} />
          <SkeletonBox width="100%" height="46px" borderRadius="10px" />
        </div>
      </div>
    </div>
  );
}

// 4. EXCHANGE SCREEN SKELETON
export function ExchangeSkeleton() {
  return (
    <div className="page-wrappers" style={{ background: "#f6f7fa", minHeight: "100vh", paddingBottom: "70px" }}>
      {/* Header */}
      <header
        className="header"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "14px 16px",
          background: "#ffffff",
        }}
      >
        <SkeletonBox width="105px" height="32px" borderRadius="6px" />
        <SkeletonBox width="28px" height="28px" borderRadius="50%" />
      </header>

      <div className="page-wrapper page-wrapper-ex" style={{ padding: "14px 16px" }}>
        {/* 3 Rate Strips Skeleton */}
        <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "14px" }}>
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              style={{
                background: "#ffffff",
                borderRadius: "10px",
                padding: "10px 14px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                border: "1px solid #f0f0f0",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <SkeletonBox width="18px" height="18px" borderRadius="4px" />
                <SkeletonBox width="45px" height="14px" />
              </div>
              <SkeletonBox width="130px" height="12px" />
            </div>
          ))}
        </div>

        {/* Exchange Card */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: "16px",
            padding: "18px 16px",
            boxShadow: "0 2px 10px rgba(0,0,0,0.03)",
            marginBottom: "16px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "16px" }}>
            <SkeletonBox width="120px" height="18px" />
            <SkeletonBox width="70px" height="14px" />
          </div>

          {/* From USDT Box */}
          <div
            style={{
              background: "#f8f9fb",
              borderRadius: "12px",
              padding: "14px",
              marginBottom: "12px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div>
              <SkeletonBox width="60px" height="12px" style={{ marginBottom: "6px" }} />
              <SkeletonBox width="110px" height="20px" />
            </div>
            <SkeletonBox width="65px" height="28px" borderRadius="6px" />
          </div>

          {/* To INR Box */}
          <div
            style={{
              background: "#f8f9fb",
              borderRadius: "12px",
              padding: "14px",
              marginBottom: "18px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div>
              <SkeletonBox width="60px" height="12px" style={{ marginBottom: "6px" }} />
              <SkeletonBox width="110px" height="20px" />
            </div>
            <SkeletonBox width="65px" height="28px" borderRadius="6px" />
          </div>

          {/* Action Button */}
          <SkeletonBox width="100%" height="46px" borderRadius="10px" />
        </div>
      </div>
    </div>
  );
}

// 5. SELL USDT SKELETON
export function SellUsdtSkeleton() {
  return (
    <div className="page-wrappers no-empty-page deposit-amount-page add-bank-page" style={{ minHeight: "100vh" }}>
      <header className="header" style={{ display: "flex", alignItems: "center", padding: "16px" }}>
        <SkeletonBox width="24px" height="24px" borderRadius="4px" />
        <SkeletonBox width="120px" height="20px" style={{ margin: "0 auto" }} />
      </header>

      <div style={{ padding: "16px" }}>
        {/* Balance Card */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: "16px",
            padding: "16px",
            marginBottom: "14px",
            border: "1px solid #eee",
          }}
        >
          <SkeletonBox width="100px" height="13px" style={{ marginBottom: "8px" }} />
          <SkeletonBox width="140px" height="22px" />
        </div>

        {/* Amount Input Card */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: "16px",
            padding: "16px",
            marginBottom: "14px",
            border: "1px solid #eee",
          }}
        >
          <SkeletonBox width="120px" height="13px" style={{ marginBottom: "12px" }} />
          <SkeletonBox width="100%" height="46px" borderRadius="10px" style={{ marginBottom: "14px" }} />
          <div style={{ display: "flex", gap: "8px" }}>
            {[1, 2, 3, 4].map((i) => (
              <SkeletonBox key={i} width="25%" height="32px" borderRadius="8px" />
            ))}
          </div>
        </div>

        {/* Bank Selection Card */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: "16px",
            padding: "16px",
            marginBottom: "20px",
            border: "1px solid #eee",
          }}
        >
          <SkeletonBox width="110px" height="14px" style={{ marginBottom: "12px" }} />
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <SkeletonBox width="36px" height="36px" borderRadius="8px" />
            <div>
              <SkeletonBox width="130px" height="14px" style={{ marginBottom: "6px" }} />
              <SkeletonBox width="90px" height="12px" />
            </div>
          </div>
        </div>

        {/* Sell Button */}
        <SkeletonBox width="100%" height="48px" borderRadius="10px" />
      </div>
    </div>
  );
}

// 6. HISTORY CARDS SKELETON (Withdraw & Deposit History)
export function HistoryCardSkeleton({ count = 3 }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          style={{
            backgroundColor: "#ffffff",
            borderRadius: "16px",
            overflow: "hidden",
            boxShadow: "0 2px 8px rgba(0, 0, 0, 0.03)",
            border: "1px solid #e9edf5",
          }}
        >
          {/* Header Bar */}
          <div
            style={{
              backgroundColor: "#edf2fa",
              padding: "10px 14px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div>
              <SkeletonBox width="130px" height="14px" style={{ marginBottom: "4px" }} />
              <SkeletonBox width="90px" height="12px" />
            </div>
            <SkeletonBox width="64px" height="20px" borderRadius="10px" />
          </div>

          {/* Body Lines */}
          <div style={{ padding: "12px 14px 10px 14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
              <SkeletonBox width="90px" height="12px" />
              <SkeletonBox width="140px" height="12px" />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "10px" }}>
              <SkeletonBox width="80px" height="12px" />
              <SkeletonBox width="120px" height="12px" />
            </div>

            {/* Cream Highlight Box */}
            <div
              style={{
                backgroundColor: "#fbf8ea",
                borderRadius: "8px",
                padding: "10px 12px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "10px",
              }}
            >
              <div>
                <SkeletonBox width="60px" height="11px" style={{ marginBottom: "4px" }} />
                <SkeletonBox width="85px" height="14px" />
              </div>
              <div>
                <SkeletonBox width="65px" height="11px" style={{ marginBottom: "4px" }} />
                <SkeletonBox width="50px" height="14px" />
              </div>
              <div style={{ textAlign: "right" }}>
                <SkeletonBox width="50px" height="11px" style={{ marginBottom: "4px", marginLeft: "auto" }} />
                <SkeletonBox width="65px" height="16px" style={{ marginLeft: "auto" }} />
              </div>
            </div>

            {/* Dates Footer */}
            <div style={{ display: "flex", justifyContent: "space-between", paddingTop: "4px" }}>
              <div>
                <SkeletonBox width="110px" height="12px" style={{ marginBottom: "4px" }} />
                <SkeletonBox width="80px" height="10px" />
              </div>
              <div style={{ textAlign: "right" }}>
                <SkeletonBox width="110px" height="12px" style={{ marginBottom: "4px", marginLeft: "auto" }} />
                <SkeletonBox width="80px" height="10px" style={{ marginLeft: "auto" }} />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// 7. BANK CARD SKELETON
export function BankCardSkeleton({ count = 1 }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          style={{
            backgroundColor: "#ffffff",
            border: "1.5px solid #00c49f",
            borderRadius: "22px",
            padding: "16px 18px 14px 18px",
            boxShadow: "0 6px 18px rgba(0, 196, 159, 0.12)",
          }}
        >
          {/* Top Logo & EMV Chip */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
            <SkeletonBox width="38px" height="30px" borderRadius="6px" />
            <SkeletonBox width="90px" height="24px" borderRadius="4px" />
          </div>

          {/* Account Number */}
          <div style={{ marginBottom: "16px" }}>
            <SkeletonBox width="90px" height="11px" style={{ marginBottom: "8px" }} />
            <SkeletonBox width="200px" height="22px" borderRadius="4px" />
          </div>

          {/* Bank Details Rows */}
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <SkeletonBox width="18px" height="18px" borderRadius="4px" />
              <SkeletonBox width="140px" height="13px" />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <SkeletonBox width="18px" height="18px" borderRadius="4px" />
              <SkeletonBox width="110px" height="13px" />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <SkeletonBox width="18px" height="18px" borderRadius="4px" />
              <SkeletonBox width="160px" height="13px" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// 8. STATEMENTS SKELETON
export function StatementsSkeleton({ count = 5 }) {
  return (
    <div style={{ paddingBottom: "20px" }}>
      <SkeletonBox width="90px" height="13px" style={{ marginBottom: "14px" }} />
      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "12px 0",
              borderBottom: "1px solid #f0f0f0",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <SkeletonBox width="38px" height="38px" borderRadius="50%" />
              <div>
                <SkeletonBox width="100px" height="14px" style={{ marginBottom: "6px" }} />
                <SkeletonBox width="60px" height="11px" />
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <SkeletonBox width="75px" height="16px" style={{ marginBottom: "4px", marginLeft: "auto" }} />
              <SkeletonBox width="50px" height="11px" style={{ marginLeft: "auto" }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// 9. REWARDS LIST SKELETON
export function RewardListSkeleton({ count = 4 }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          style={{
            backgroundColor: "#fff",
            borderRadius: "12px",
            padding: "14px 16px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            border: "1px solid #f0f0f0",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <SkeletonBox width="38px" height="38px" borderRadius="8px" />
            <div>
              <SkeletonBox width="120px" height="14px" style={{ marginBottom: "6px" }} />
              <SkeletonBox width="80px" height="11px" />
            </div>
          </div>
          <SkeletonBox width="60px" height="22px" borderRadius="6px" />
        </div>
      ))}
    </div>
  );
}

// 10. REFERRAL TABLE SKELETON
export function ReferralTableSkeleton({ count = 6 }) {
  return (
    <div>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "16px",
            backgroundColor: idx % 2 === 0 ? "#efefef" : "#ffffff",
          }}
        >
          <SkeletonBox width="90px" height="14px" />
          <SkeletonBox width="45px" height="14px" />
        </div>
      ))}
    </div>
  );
}

// 11. EXCHANGE DETAIL SKELETON
export function ExchangeDetailSkeleton() {
  return (
    <div style={{ backgroundColor: "#F8F9FA", minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      {/* Header */}
      <header
        style={{
          backgroundColor: "#fff",
          display: "flex",
          alignItems: "center",
          padding: "16px",
          position: "relative",
          borderBottom: "1px solid #f0f0f0",
        }}
      >
        <SkeletonBox width="20px" height="20px" borderRadius="4px" />
        <SkeletonBox width="140px" height="18px" style={{ margin: "0 auto" }} />
      </header>

      {/* Main Receipt Card */}
      <div style={{ padding: "16px", flex: 1, maxWidth: "480px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        <div
          style={{
            backgroundColor: "#fff",
            borderRadius: "16px",
            padding: "24px 20px",
            boxShadow: "0 2px 12px rgba(0,0,0,0.03)",
            border: "1px solid #f0f0f0",
          }}
        >
          {/* Status & Amount */}
          <div style={{ textAlign: "center", marginBottom: "24px" }}>
            <SkeletonBox width="56px" height="56px" borderRadius="50%" style={{ margin: "0 auto 12px" }} />
            <SkeletonBox width="140px" height="26px" style={{ margin: "0 auto 8px" }} />
            <SkeletonBox width="80px" height="22px" borderRadius="12px" style={{ margin: "0 auto" }} />
          </div>

          {/* Stepper Bar */}
          <div style={{ margin: "24px 0" }}>
            <SkeletonBox width="100%" height="6px" borderRadius="3px" style={{ marginBottom: "8px" }} />
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <SkeletonBox width="50px" height="10px" />
              <SkeletonBox width="50px" height="10px" />
              <SkeletonBox width="50px" height="10px" />
            </div>
          </div>

          {/* Key-Value Details */}
          <div style={{ display: "flex", flexDirection: "column", gap: "14px", marginTop: "24px" }}>
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <SkeletonBox width="100px" height="14px" />
                <SkeletonBox width="120px" height="14px" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// 12. DEPOSIT AMOUNT SKELETON
export function DepositAmountSkeleton() {
  return (
    <div style={{ backgroundColor: "#F8F9FA", minHeight: "100vh", padding: "16px" }}>
      <header style={{ display: "flex", alignItems: "center", marginBottom: "20px" }}>
        <SkeletonBox width="20px" height="20px" />
        <SkeletonBox width="130px" height="20px" style={{ margin: "0 auto" }} />
      </header>

      <div
        style={{
          backgroundColor: "#fff",
          borderRadius: "16px",
          padding: "20px",
          boxShadow: "0 2px 10px rgba(0,0,0,0.03)",
        }}
      >
        <SkeletonBox width="120px" height="14px" style={{ marginBottom: "12px" }} />
        <SkeletonBox width="100%" height="46px" borderRadius="10px" style={{ marginBottom: "20px" }} />
        <SkeletonBox width="100px" height="14px" style={{ marginBottom: "12px" }} />
        <SkeletonBox width="100%" height="90px" borderRadius="12px" style={{ marginBottom: "20px" }} />
        <SkeletonBox width="100%" height="46px" borderRadius="10px" />
      </div>
    </div>
  );
}



// 13. WALLET SKELETON
export function WalletSkeleton() {
  return (
    <div style={{ maxWidth: "375px", margin: "0 auto", minHeight: "100vh", backgroundColor: "#f7f7f7", paddingBottom: "70px", fontFamily: '"Mona Sans", sans-serif' }}>
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "56px", padding: "0 16px", backgroundColor: "#fff", borderBottom: "1px solid #f1f1f1" }}>
        <SkeletonBox width="20px" height="20px" />
        <SkeletonBox width="110px" height="18px" />
        <div style={{ width: "20px" }} />
      </header>

      <div style={{ padding: "16px" }}>
        {[1, 2].map((i) => (
          <div
            key={i}
            style={{
              backgroundColor: "#fff",
              borderRadius: "12px",
              padding: "16px",
              marginBottom: "12px",
              border: "1px solid #eee",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "14px" }}>
              <SkeletonBox width="36px" height="36px" borderRadius="50%" />
              <div style={{ flex: 1 }}>
                <SkeletonBox width="90px" height="15px" style={{ marginBottom: "6px" }} />
                <SkeletonBox width="100%" height="13px" />
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid #f8f8f8", paddingTop: "10px" }}>
              <SkeletonBox width="140px" height="12px" />
              <SkeletonBox width="18px" height="18px" borderRadius="4px" />
            </div>
          </div>
        ))}

        <div style={{ marginTop: "20px" }}>
          <SkeletonBox width="100%" height="48px" borderRadius="40px" />
        </div>
      </div>
    </div>
  );
}

// 14. WALLET ADD SKELETON
export function WalletAddSkeleton() {
  return (
    <div style={{ maxWidth: "375px", margin: "0 auto", minHeight: "100vh", backgroundColor: "#f7f7f7", paddingBottom: "70px", fontFamily: '"Mona Sans", sans-serif' }}>
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "56px", padding: "0 16px", backgroundColor: "#fff", borderBottom: "1px solid #f1f1f1" }}>
        <SkeletonBox width="20px" height="20px" />
        <SkeletonBox width="150px" height="18px" />
        <div style={{ width: "20px" }} />
      </header>

      <div style={{ padding: "16px" }}>
        <div style={{ backgroundColor: "#fff", borderRadius: "10px", padding: "16px", marginBottom: "16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: "12px", borderBottom: "1px solid #f2f2f2" }}>
            <SkeletonBox width="60px" height="14px" />
            <SkeletonBox width="100px" height="20px" borderRadius="10px" />
          </div>
          <div style={{ paddingTop: "14px" }}>
            <SkeletonBox width="60px" height="14px" style={{ marginBottom: "8px" }} />
            <SkeletonBox width="100%" height="40px" borderRadius="6px" />
          </div>
        </div>

        <div style={{ backgroundColor: "#fff", borderRadius: "10px", padding: "14px", marginBottom: "20px" }}>
          <SkeletonBox width="90%" height="12px" style={{ marginBottom: "6px" }} />
          <SkeletonBox width="70%" height="12px" />
        </div>

        <SkeletonBox width="100%" height="48px" borderRadius="40px" />
      </div>
    </div>
  );
}

// 15. WITHDRAW SKELETON
export function WithdrawSkeleton() {
  return (
    <div style={{ maxWidth: "375px", margin: "0 auto", minHeight: "100vh", backgroundColor: "#fff", paddingBottom: "70px", fontFamily: '"Mona Sans", sans-serif' }}>
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "46px", padding: "0 16px", borderBottom: "1px solid #f1f1f1" }}>
        <SkeletonBox width="20px" height="20px" />
        <SkeletonBox width="90px" height="18px" />
        <div style={{ width: "20px" }} />
      </header>

      <div style={{ padding: "14px 16px" }}>
        <SkeletonBox width="100%" height="60px" borderRadius="10px" style={{ marginBottom: "14px" }} />

        <div style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
          <SkeletonBox width="50%" height="38px" borderRadius="8px" />
          <SkeletonBox width="50%" height="38px" borderRadius="8px" />
        </div>

        <div style={{ border: "2px dotted #80e9bb", borderRadius: "8px", padding: "16px", textAlign: "center", marginBottom: "16px" }}>
          <SkeletonBox width="40px" height="16px" style={{ margin: "0 auto 8px" }} />
          <SkeletonBox width="180px" height="14px" style={{ margin: "0 auto" }} />
        </div>

        <div style={{ marginBottom: "16px", borderBottom: "1.5px solid #f4f4f4", paddingBottom: "10px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <SkeletonBox width="140px" height="24px" />
            <SkeletonBox width="60px" height="20px" />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: "10px" }}>
            <SkeletonBox width="100px" height="12px" />
            <SkeletonBox width="80px" height="12px" />
          </div>
        </div>

        <div style={{ backgroundColor: "#f9fafb", borderRadius: "10px", padding: "12px 14px", marginBottom: "20px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
            <SkeletonBox width="90px" height="13px" />
            <SkeletonBox width="70px" height="13px" />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <SkeletonBox width="70px" height="13px" />
            <SkeletonBox width="50px" height="13px" />
          </div>
        </div>

        <SkeletonBox width="100%" height="46px" borderRadius="10px" style={{ marginBottom: "16px" }} />

        <div style={{ backgroundColor: "#f8f9fa", borderRadius: "8px", padding: "12px" }}>
          <SkeletonBox width="85%" height="11px" style={{ marginBottom: "6px" }} />
          <SkeletonBox width="65%" height="11px" />
        </div>
      </div>
    </div>
  );
}

// 16. WITHDRAW DETAIL SKELETON
export function WithdrawDetailSkeleton() {
  return (
    <div style={{ maxWidth: "375px", margin: "0 auto", minHeight: "100vh", backgroundColor: "#fff", paddingBottom: "70px", fontFamily: '"Mona Sans", sans-serif' }}>
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "56px", padding: "0 16px", borderBottom: "1px solid #f1f1f1" }}>
        <SkeletonBox width="20px" height="20px" />
        <SkeletonBox width="130px" height="18px" />
        <div style={{ width: "20px" }} />
      </header>

      <div style={{ padding: "20px 16px" }}>
        <div style={{ textAlign: "center", marginBottom: "24px" }}>
          <SkeletonBox width="100px" height="13px" style={{ margin: "0 auto 8px" }} />
          <SkeletonBox width="160px" height="32px" style={{ margin: "0 auto" }} />
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "28px", padding: "0 10px" }}>
          {[1, 2, 3].map((i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px" }}>
              <SkeletonBox width="24px" height="24px" borderRadius="50%" />
              <SkeletonBox width="55px" height="11px" />
            </div>
          ))}
        </div>

        <div style={{ backgroundColor: "#f9fafb", borderRadius: "14px", padding: "16px", display: "flex", flexDirection: "column", gap: "14px" }}>
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <SkeletonBox width="90px" height="13px" />
              <SkeletonBox width="120px" height="13px" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// 17. WITHDRAW HISTORY SKELETON
export function WithdrawHistorySkeleton({ count = 3 }) {
  return (
    <div style={{ maxWidth: "375px", margin: "0 auto", minHeight: "100vh", backgroundColor: "#f8f9fa", paddingBottom: "70px", fontFamily: '"Mona Sans", sans-serif' }}>
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "52px", padding: "0 16px", backgroundColor: "#fff", borderBottom: "1px solid #f2f2f2" }}>
        <SkeletonBox width="20px" height="20px" />
        <SkeletonBox width="140px" height="18px" />
        <div style={{ width: "20px" }} />
      </header>

      <div style={{ backgroundColor: "#fff", padding: "10px 16px", display: "flex", gap: "8px", borderBottom: "1px solid #f2f2f2" }}>
        {[1, 2, 3, 4].map((i) => (
          <SkeletonBox key={i} width="65px" height="30px" borderRadius="15px" />
        ))}
      </div>

      <div style={{ padding: "16px" }}>
        {Array.from({ length: count }, (_, i) => (
          <div
            key={i}
            style={{
              backgroundColor: "#fff",
              borderRadius: "14px",
              overflow: "hidden",
              marginBottom: "14px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.03)",
              border: "1px solid #e9edf5",
            }}
          >
            <div style={{ backgroundColor: "#edf2fa", padding: "12px 14px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                <SkeletonBox width="140px" height="12px" />
                <SkeletonBox width="55px" height="18px" borderRadius="10px" />
              </div>
              <SkeletonBox width="190px" height="11px" />
            </div>

            <div style={{ padding: "12px 14px" }}>
              <div style={{ backgroundColor: "#fdf8e2", borderRadius: "10px", padding: "8px 14px", display: "flex", justifyContent: "space-between", marginBottom: "10px" }}>
                <SkeletonBox width="70px" height="14px" />
                <SkeletonBox width="70px" height="14px" />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <SkeletonBox width="80px" height="16px" />
                <SkeletonBox width="110px" height="11px" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// 18. USDT DEPOSIT SKELETON
export function UsdtDepositSkeleton() {
  return (
    <div style={{ maxWidth: "480px", margin: "0 auto", minHeight: "100vh", backgroundColor: "#f8f9fa", paddingBottom: "70px" }}>
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "50px", padding: "0 16px", backgroundColor: "#fff", borderBottom: "1px solid #f0f0f0" }}>
        <SkeletonBox width="20px" height="20px" />
        <SkeletonBox width="120px" height="18px" />
        <SkeletonBox width="20px" height="20px" borderRadius="50%" />
      </header>

      <SkeletonBox width="100%" height="130px" borderRadius="0" style={{ marginBottom: "16px" }} />

      <div style={{ padding: "0 16px" }}>
        <div style={{ backgroundColor: "#fff", borderRadius: "16px", padding: "18px", boxShadow: "0 2px 8px rgba(0,0,0,0.03)", marginBottom: "16px" }}>
          <SkeletonBox width="60px" height="14px" style={{ marginBottom: "10px" }} />
          <div style={{ display: "flex", gap: "10px", marginBottom: "20px" }}>
            <SkeletonBox width="50%" height="42px" borderRadius="8px" />
            <SkeletonBox width="50%" height="42px" borderRadius="8px" />
          </div>

          <SkeletonBox width="60px" height="14px" style={{ marginBottom: "10px" }} />
          <SkeletonBox width="100%" height="46px" borderRadius="8px" style={{ marginBottom: "12px" }} />

          <SkeletonBox width="120px" height="13px" style={{ marginBottom: "20px" }} />

          <SkeletonBox width="100%" height="46px" borderRadius="10px" />
        </div>

        <div style={{ backgroundColor: "#fef9f0", border: "1px solid #fdecd2", borderRadius: "12px", padding: "14px" }}>
          <SkeletonBox width="90%" height="12px" style={{ marginBottom: "6px" }} />
          <SkeletonBox width="75%" height="12px" />
        </div>
      </div>
    </div>
  );
}

// 19. BIND BANK CARD SKELETON
export function BindBankCardSkeleton() {
  return (
    <div style={{ maxWidth: "375px", margin: "0 auto", minHeight: "100vh", backgroundColor: "#fff", paddingBottom: "70px", fontFamily: '"Mona Sans", sans-serif' }}>
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "50px", padding: "0 16px", borderBottom: "1px solid #f1f1f1" }}>
        <SkeletonBox width="20px" height="20px" />
        <SkeletonBox width="130px" height="18px" />
        <div style={{ width: "20px" }} />
      </header>

      <div style={{ padding: "20px 16px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px", marginBottom: "24px" }}>
          {[1, 2, 3, 4].map((i) => (
            <div key={i}>
              <SkeletonBox width="70px" height="13px" style={{ marginBottom: "8px" }} />
              <SkeletonBox width="100%" height="44px" borderRadius="8px" />
            </div>
          ))}
        </div>

        <SkeletonBox width="100%" height="46px" borderRadius="8px" style={{ marginBottom: "16px" }} />
        <SkeletonBox width="90%" height="12px" style={{ margin: "0 auto 6px" }} />
        <SkeletonBox width="70%" height="12px" style={{ margin: "0 auto" }} />
      </div>
    </div>
  );
}

// 20. LOGIN ACCOUNT SKELETON
export function LoginAccountSkeleton() {
  return (
    <div style={{ maxWidth: "375px", margin: "0 auto", minHeight: "100vh", backgroundColor: "#fff", padding: "20px 16px", fontFamily: '"Mona Sans", sans-serif' }}>
      <SkeletonBox width="24px" height="24px" style={{ marginBottom: "24px" }} />
      <SkeletonBox width="170px" height="24px" style={{ marginBottom: "8px" }} />
      <SkeletonBox width="240px" height="14px" style={{ marginBottom: "32px" }} />

      <div style={{ display: "flex", flexDirection: "column", gap: "18px", marginBottom: "28px" }}>
        <div>
          <SkeletonBox width="90px" height="13px" style={{ marginBottom: "8px" }} />
          <SkeletonBox width="100%" height="48px" borderRadius="10px" />
        </div>
        <div>
          <SkeletonBox width="70px" height="13px" style={{ marginBottom: "8px" }} />
          <SkeletonBox width="100%" height="48px" borderRadius="10px" />
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "24px" }}>
        <SkeletonBox width="18px" height="18px" borderRadius="4px" />
        <SkeletonBox width="220px" height="12px" />
      </div>

      <SkeletonBox width="100%" height="48px" borderRadius="10px" />
    </div>
  );
}

// 21. INVITE SKELETON
export function InviteSkeleton() {
  return (
    <div style={{ maxWidth: "480px", margin: "0 auto", minHeight: "100vh", backgroundColor: "#f8f9fa", paddingBottom: "70px" }}>
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "52px", padding: "0 16px", backgroundColor: "#fff", borderBottom: "1px solid #f0f0f0" }}>
        <SkeletonBox width="20px" height="20px" />
        <SkeletonBox width="80px" height="18px" />
        <div style={{ width: "20px" }} />
      </header>

      <div style={{ padding: "16px" }}>
        <div style={{ backgroundColor: "#e8f7f0", borderRadius: "16px", padding: "18px", display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
          <div>
            <SkeletonBox width="140px" height="18px" style={{ marginBottom: "8px" }} />
            <SkeletonBox width="180px" height="12px" />
          </div>
          <SkeletonBox width="64px" height="64px" borderRadius="12px" />
        </div>

        <div style={{ backgroundColor: "#fff", borderRadius: "16px", padding: "16px", display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", border: "1px solid #eef2f6" }}>
          <div style={{ flex: 1 }}>
            <SkeletonBox width="100px" height="12px" style={{ marginBottom: "8px" }} />
            <SkeletonBox width="80px" height="18px" />
          </div>
          <div style={{ width: "1px", height: "36px", backgroundColor: "#eee", margin: "0 14px" }} />
          <div style={{ flex: 1, display: "flex", alignItems: "center", gap: "10px" }}>
            <SkeletonBox width="36px" height="36px" borderRadius="50%" />
            <div>
              <SkeletonBox width="70px" height="11px" style={{ marginBottom: "6px" }} />
              <SkeletonBox width="40px" height="16px" />
            </div>
          </div>
        </div>

        <div style={{ backgroundColor: "#fff", borderRadius: "16px", padding: "16px", display: "flex", alignItems: "center", gap: "14px", marginBottom: "14px", border: "1px solid #eef2f6" }}>
          <SkeletonBox width="40px" height="40px" borderRadius="50%" />
          <div style={{ flex: 1 }}>
            <SkeletonBox width="80px" height="12px" style={{ marginBottom: "6px" }} />
            <SkeletonBox width="110px" height="18px" />
          </div>
          <SkeletonBox width="16px" height="16px" />
        </div>

        <div style={{ backgroundColor: "#fff", borderRadius: "16px", padding: "16px", border: "1px solid #eef2f6" }}>
          <SkeletonBox width="130px" height="16px" style={{ marginBottom: "14px" }} />
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #f8f8f8" }}>
                <SkeletonBox width="120px" height="13px" />
                <SkeletonBox width="50px" height="13px" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// 22. BONUS & COMMISSION SKELETON
export function BonusCommissionSkeleton() {
  return (
    <div style={{ backgroundColor: "#F8F9FA", minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <header style={{ backgroundColor: "#fff", display: "flex", alignItems: "center", padding: "16px", borderBottom: "1px solid #f0f0f0" }}>
        <SkeletonBox width="20px" height="20px" />
        <SkeletonBox width="150px" height="18px" style={{ margin: "0 auto" }} />
        <div style={{ width: "20px" }} />
      </header>

      <div style={{ padding: "16px", maxWidth: "480px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        <div style={{ backgroundColor: "#fff", borderRadius: "16px", padding: "16px", border: "1px solid #e7ecf2", marginBottom: "16px" }}>
          <SkeletonBox width="160px" height="16px" style={{ marginBottom: "14px" }} />
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} style={{ padding: "12px", backgroundColor: "#f8fafc", borderRadius: "10px", border: "1px solid #f1f5f9", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <SkeletonBox width="110px" height="14px" style={{ marginBottom: "6px" }} />
                  <SkeletonBox width="160px" height="11px" />
                </div>
                <SkeletonBox width="45px" height="20px" borderRadius="6px" />
              </div>
            ))}
          </div>
        </div>

        <div style={{ backgroundColor: "#fff", borderRadius: "16px", padding: "16px", border: "1px solid #e7ecf2" }}>
          <SkeletonBox width="100px" height="15px" style={{ marginBottom: "12px" }} />
          <SkeletonBox width="90%" height="12px" style={{ marginBottom: "8px" }} />
          <SkeletonBox width="80%" height="12px" />
        </div>
      </div>
    </div>
  );
}

// 23. COMPLETE PROFILE SKELETON
export function CompleteProfileSkeleton() {
  return (
    <div style={{ maxWidth: "375px", margin: "0 auto", minHeight: "100vh", backgroundColor: "#fff", padding: "20px 16px" }}>
      <SkeletonBox width="24px" height="24px" style={{ marginBottom: "20px" }} />
      <SkeletonBox width="180px" height="24px" style={{ marginBottom: "8px" }} />
      <SkeletonBox width="260px" height="14px" style={{ marginBottom: "32px" }} />

      <div style={{ display: "flex", flexDirection: "column", gap: "18px", marginBottom: "24px" }}>
        <div>
          <SkeletonBox width="80px" height="13px" style={{ marginBottom: "8px" }} />
          <SkeletonBox width="100%" height="46px" borderRadius="8px" />
        </div>
        <div>
          <SkeletonBox width="80px" height="13px" style={{ marginBottom: "8px" }} />
          <SkeletonBox width="100%" height="46px" borderRadius="8px" />
        </div>
      </div>

      <SkeletonBox width="100%" height="48px" borderRadius="8px" />
    </div>
  );
}

// 24. SETTING SKELETON
export function SettingSkeleton() {
  return (
    <div style={{ maxWidth: "375px", margin: "0 auto", minHeight: "100vh", backgroundColor: "#f8f9fa", paddingBottom: "70px" }}>
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "50px", padding: "0 16px", backgroundColor: "#fff", borderBottom: "1px solid #f0f0f0" }}>
        <SkeletonBox width="20px" height="20px" />
        <SkeletonBox width="80px" height="18px" />
        <div style={{ width: "20px" }} />
      </header>

      <div style={{ padding: "16px" }}>
        <div style={{ backgroundColor: "#fff", borderRadius: "16px", padding: "6px 14px", border: "1px solid #eef2f6", marginBottom: "24px" }}>
          {[1, 2, 3, 4].map((i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 0", borderBottom: i < 4 ? "1px solid #f8f8f8" : "none" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <SkeletonBox width="32px" height="32px" borderRadius="8px" />
                <SkeletonBox width="130px" height="14px" />
              </div>
              <SkeletonBox width="14px" height="14px" />
            </div>
          ))}
        </div>

        <SkeletonBox width="100%" height="48px" borderRadius="24px" />
      </div>
    </div>
  );
}

// 25. QA SKELETON
export function QaSkeleton() {
  return (
    <div style={{ backgroundColor: "#F8F9FA", minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <header style={{ backgroundColor: "#fff", display: "flex", alignItems: "center", padding: "16px", borderBottom: "1px solid #f0f0f0" }}>
        <SkeletonBox width="20px" height="20px" />
        <SkeletonBox width="60px" height="18px" style={{ margin: "0 auto" }} />
        <div style={{ width: "20px" }} />
      </header>

      <div style={{ padding: "16px", maxWidth: "480px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        <div style={{ backgroundColor: "#e6f8f5", borderRadius: "14px", padding: "16px", border: "1px solid #bcece0", marginBottom: "16px", display: "flex", alignItems: "center", gap: "12px" }}>
          <SkeletonBox width="40px" height="40px" borderRadius="50%" />
          <div style={{ flex: 1 }}>
            <SkeletonBox width="140px" height="15px" style={{ marginBottom: "6px" }} />
            <SkeletonBox width="190px" height="12px" />
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} style={{ backgroundColor: "#fff", borderRadius: "12px", padding: "16px", border: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <SkeletonBox width="80%" height="15px" />
              <SkeletonBox width="14px" height="14px" borderRadius="4px" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// 26. BLANK PAGE SKELETON
export function BlankPageSkeleton() {
  return (
    <div style={{ maxWidth: "375px", margin: "0 auto", minHeight: "100vh", backgroundColor: "#fff", padding: "16px" }}>
      <header style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
        <SkeletonBox width="20px" height="20px" />
        <SkeletonBox width="100px" height="18px" />
      </header>
      <div style={{ textAlign: "center", padding: "40px 0" }}>
        <SkeletonBox width="160px" height="160px" borderRadius="12px" style={{ margin: "0 auto 16px" }} />
        <SkeletonBox width="120px" height="14px" style={{ margin: "0 auto" }} />
      </div>
    </div>
  );
}

// 27. ADMIN LOGIN SKELETON
export function AdminLoginSkeleton() {
  return (
    <div style={{ minHeight: "100vh", width: "100%", backgroundColor: "#020617", display: "flex", alignItems: "center", justifyContent: "center", padding: "32px 16px" }}>
      <div style={{ width: "100%", maxWidth: "420px", backgroundColor: "#0b1220", borderRadius: "16px", border: "1px solid #1e293b", padding: "32px" }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: "16px" }}>
          <SkeletonBox width="48px" height="48px" borderRadius="12px" style={{ background: "rgba(255,255,255,0.08)" }} />
        </div>
        <SkeletonBox width="180px" height="22px" style={{ margin: "0 auto 8px", background: "rgba(255,255,255,0.08)" }} />
        <SkeletonBox width="240px" height="13px" style={{ margin: "0 auto 24px", background: "rgba(255,255,255,0.05)" }} />
        <SkeletonBox width="100%" height="42px" borderRadius="8px" style={{ marginBottom: "16px", background: "rgba(255,255,255,0.08)" }} />
        <SkeletonBox width="100%" height="42px" borderRadius="8px" style={{ marginBottom: "20px", background: "rgba(255,255,255,0.08)" }} />
        <SkeletonBox width="100%" height="44px" borderRadius="8px" style={{ background: "rgba(255,255,255,0.12)" }} />
      </div>
    </div>
  );
}
