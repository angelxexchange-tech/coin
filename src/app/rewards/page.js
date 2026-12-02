"use client";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { handleBack } from "../lib/navigation";
import Link from "next/link";
import Image from "next/image";
import { RewardListSkeleton } from "../components/Skeletons";

export default function RewardsPage() {
  const router = useRouter();
  const [referralData, setReferralData] = useState(null);
  const [earnings, setEarnings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/login");
      return;
    }

    const fetchData = async () => {
      try {
        const [codeRes, earningsRes] = await Promise.all([
          fetch("/api/referral/my-code", {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch("/api/referral/earnings", {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (codeRes.ok) {
          const codeData = await codeRes.json();
          setReferralData(codeData);
        }
        if (earningsRes.ok) {
          const earningsData = await earningsRes.json();
          setEarnings(earningsData.earnings || []);
        }
      } catch (err) {
        console.error("Failed to fetch rewards:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [router]);

  const totalRewards = referralData?.totalEarnings || 0;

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
        <h3 style={{ margin: "0 auto", fontSize: "18px", fontWeight: "700", color: "#111" }}>Rewards</h3>
      </header>

      <div style={{ padding: "16px", flex: 1, maxWidth: "480px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        {/* Total Rewards Card */}
        <div
          style={{
            background: "linear-gradient(135deg, #00874e 0%, #00a863 55%, #00d07d 100%)",
            borderRadius: "16px",
            padding: "20px",
            color: "#fff",
            marginBottom: "16px",
            boxShadow: "0 6px 18px rgba(0, 168, 99, 0.28)",
          }}
        >
          <p style={{ margin: 0, fontSize: "13px", opacity: 0.9 }}>Total Earned Rewards</p>
          <h2 style={{ margin: "8px 0 12px 0", fontSize: "28px", fontWeight: "700" }}>
            {totalRewards.toFixed(4)} <span style={{ fontSize: "16px", fontWeight: "500" }}>USDT</span>
          </h2>
          <div style={{ display: "flex", gap: "10px" }}>
            <Link
              href="/invite"
              style={{
                backgroundColor: "#fff",
                color: "#00874e",
                padding: "8px 16px",
                borderRadius: "20px",
                fontSize: "12px",
                fontWeight: "600",
                textDecoration: "none",
                display: "inline-block",
              }}
            >
              Invite to Earn More
            </Link>
            <Link
              href="/statements"
              style={{
                backgroundColor: "rgba(255, 255, 255, 0.2)",
                color: "#fff",
                padding: "8px 16px",
                borderRadius: "20px",
                fontSize: "12px",
                fontWeight: "600",
                textDecoration: "none",
                display: "inline-block",
              }}
            >
              Statement
            </Link>
          </div>
        </div>

        {/* Rewards History Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
          <h4 style={{ margin: 0, fontSize: "16px", fontWeight: "700", color: "#222" }}>Reward History</h4>
          <span style={{ fontSize: "12px", color: "#888" }}>{earnings.length} Records</span>
        </div>

        {/* List of rewards */}
        {loading ? (
          <RewardListSkeleton count={4} />
        ) : earnings.length === 0 ? (
          <div
            style={{
              backgroundColor: "#fff",
              borderRadius: "12px",
              padding: "40px 20px",
              textAlign: "center",
              color: "#888",
              border: "1px solid #eee",
            }}
          >
            <img src="/image/ref-icon1.png" alt="Rewards" style={{ width: "48px", opacity: 0.5, marginBottom: "12px" }} />
            <p style={{ margin: "0 0 8px 0", fontSize: "14px", fontWeight: "600", color: "#444" }}>No rewards yet</p>
            <p style={{ margin: 0, fontSize: "12px" }}>Share your referral link with friends to start earning instant rewards.</p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {earnings.map((e, idx) => (
              <div
                key={e.id || idx}
                style={{
                  backgroundColor: "#fff",
                  borderRadius: "12px",
                  padding: "14px 16px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  border: "1px solid #f0f0f0",
                }}
              >
                <div>
                  <div style={{ fontSize: "14px", fontWeight: "600", color: "#222" }}>
                    Level {e.level || 1} Referral Reward
                  </div>
                  <div style={{ fontSize: "12px", color: "#888", marginTop: "2px" }}>
                    {new Date(e.createdAt).toLocaleString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: "15px", fontWeight: "700", color: "#10a992" }}>
                    +{Number(e.amount || 0).toFixed(4)} USDT
                  </div>
                  <div style={{ fontSize: "11px", color: "#999" }}>{e.commissionPercent}% commission</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

