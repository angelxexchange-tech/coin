"use client";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { handleBack } from "../lib/navigation";
import Link from "next/link";
import { BonusCommissionSkeleton } from "../components/Skeletons";

export default function BonusCommissionPage() {
  const router = useRouter();
  const [rates, setRates] = useState(null);
  const [referralData, setReferralData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const resRates = await fetch("/api/settings/referral");
        if (resRates.ok) {
          const data = await resRates.json();
          setRates(data.rates);
        }

        const token = localStorage.getItem("token");
        if (token) {
          const resRef = await fetch("/api/referral/my-code", {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (resRef.ok) {
            const dataRef = await resRef.json();
            setReferralData(dataRef);
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const levelRates = [
    { level: 1, rate: rates?.level1 ?? 0.1, desc: "Direct referrals (Friends invited by you)" },
    { level: 2, rate: rates?.level2 ?? 0.03, desc: "Level 2 (Friends invited by Level 1)" },
    { level: 3, rate: rates?.level3 ?? 0.02, desc: "Level 3 (Friends invited by Level 2)" },
    { level: 4, rate: rates?.level4 ?? 0.01, desc: "Level 4 (Friends invited by Level 3)" },
    { level: 5, rate: rates?.level5 ?? 0.01, desc: "Level 5 (Friends invited by Level 4)" },
  ];

  if (loading) {
    return <BonusCommissionSkeleton />;
  }

  return (
    <div style={{ backgroundColor: "#F8F9FA", minHeight: "100vh", display: "flex", flexDirection: "column" }}>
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
        <div style={{ cursor: "pointer", position: "absolute", left: "16px" }} onClick={() => handleBack(router, "/home")}>
          <img src="/images/back-btn.png" alt="Back" style={{ width: "20px" }} />
        </div>
        <h3 style={{ margin: "0 auto", fontSize: "18px", fontWeight: "700", color: "#111" }}>Bonus & Commission</h3>
      </header>

      <div style={{ padding: "16px", flex: 1, maxWidth: "480px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>


        {/* 5-Level Commission Structure */}
        <div
          style={{
            backgroundColor: "#fff",
            borderRadius: "16px",
            padding: "16px",
            border: "1px solid #e7ecf2",
            marginBottom: "16px",
          }}
        >
          <h4 style={{ margin: "0 0 12px 0", fontSize: "15px", fontWeight: "700", color: "#111" }}>
            Commission Rate Structure
          </h4>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {levelRates.map((item) => (
              <div
                key={item.level}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "10px 12px",
                  backgroundColor: "#f8fafc",
                  borderRadius: "10px",
                  border: "1px solid #f1f5f9",
                }}
              >
                <div>
                  <div style={{ fontSize: "14px", fontWeight: "600", color: "#1e293b" }}>
                    Level {item.level} Subordinate
                  </div>
                  <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>{item.desc}</div>
                </div>
                <div
                  style={{
                    fontSize: "16px",
                    fontWeight: "700",
                    color: "#10a992",
                    backgroundColor: "#e6f8f5",
                    padding: "4px 10px",
                    borderRadius: "8px",
                  }}
                >
                  {item.rate}%
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Rules Card */}
        <div
          style={{
            backgroundColor: "#fff",
            borderRadius: "16px",
            padding: "16px",
            border: "1px solid #e7ecf2",
          }}
        >
          <h4 style={{ margin: "0 0 10px 0", fontSize: "15px", fontWeight: "700", color: "#111" }}>
            Bonus & Commission Rules
          </h4>
          <ul style={{ margin: 0, paddingLeft: "18px", color: "#4b5563", fontSize: "13px", lineHeight: "1.6" }}>
            <li>Commission is earned whenever your invited subordinate completes an exchange or transaction.</li>
            <li>Earnings are credited directly to your available wallet balance in real-time.</li>
            <li>Supports up to 5 levels of network depth.</li>
            <li>No cap on the maximum bonus and commission you can earn.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

