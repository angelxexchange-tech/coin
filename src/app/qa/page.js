"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { handleBack } from "../lib/navigation";
import Link from "next/link";
import useSettings from "../components/useSettings";
import { QaSkeleton } from "../components/Skeletons";

export default function QaPage() {
  const router = useRouter();
  const settings = useSettings();
  const [openIndex, setOpenIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  React.useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 200);
    return () => clearTimeout(timer);
  }, []);

  const faqs = [
    {
      q: "How does USDT Flash Exchange work?",
      a: "You can exchange your USDT for INR instantly at the best market platform rates. Simply enter the USDT quantity you want to exchange, select your bound bank account, and confirm. Your payout will be calculated and transferred directly to your bank account.",
    },
    {
      q: "How do I deposit USDT into my account?",
      a: "Navigate to Deposit USDT, select either TRC20 or ERC20 network, and transfer funds to the unique deposit address provided or scan the QR code. Once confirmed on the blockchain, your balance will reflect in your account.",
    },
    {
      q: "How long do bank withdrawals take?",
      a: "Most exchange withdrawals are processed swiftly within 10 to 30 minutes via IMPS/NEFT directly to your verified bank account.",
    },
    {
      q: "How does the Referral Commission work?",
      a: "When your friends register using your referral link, you earn commissions on their transactions across up to 5 levels (Level 1: 0.1%, Level 2: 0.03%, Level 3: 0.02%, Level 4: 0.01%, Level 5: 0.01%). Commissions are credited instantly to your wallet.",
    },
    {
      q: "How do I add or update my bank account?",
      a: "Go to Bank Account from the home screen, fill in your payee name, account number, IFSC code, and bank name. Ensure the account details match your identity for smooth transfers.",
    },
    {
      q: "What is the minimum exchange quantity?",
      a: `The minimum sell amount is ${settings?.withdrawMin || 50} USDT. Higher exchange quantities are eligible for higher platform rate bonuses.`,
    },
    {
      q: "How can I contact 24/7 customer care?",
      a: "You can reach our dedicated customer support team anytime via Telegram or our customer care channel for immediate assistance with deposits, exchanges, or account queries.",
    },
  ];

  if (loading) {
    return <QaSkeleton />;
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
        <h3 style={{ margin: "0 auto", fontSize: "18px", fontWeight: "700", color: "#111" }}>Q&A</h3>
      </header>

      <div style={{ padding: "16px", flex: 1, maxWidth: "480px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        {/* Help Banner */}
        <div
          style={{
            backgroundColor: "#dff9ee",
            borderRadius: "14px",
            padding: "16px",
            border: "1px solid #bcefd8",
            marginBottom: "16px",
            display: "flex",
            alignItems: "center",
            gap: "12px",
          }}
        >
          <div
            style={{
              width: "40px",
              height: "40px",
              background: "linear-gradient(180deg, #00d07d 0%, #00a863 50%, #00874e 100%)",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#fff",
              fontSize: "20px",
              fontWeight: "700",
              flexShrink: 0,
            }}
          >
            ?
          </div>
          <div>
            <h4 style={{ margin: 0, fontSize: "15px", fontWeight: "700", color: "#00683c" }}>Frequently Asked Questions</h4>
            <p style={{ margin: "2px 0 0 0", fontSize: "12px", color: "#00874e" }}>
              Find quick answers to common questions about CoinSwitch.
            </p>
          </div>
        </div>

        {/* FAQ Accordion List */}
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {faqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={idx}
                style={{
                  backgroundColor: "#fff",
                  borderRadius: "12px",
                  border: "1px solid #e7ecf2",
                  overflow: "hidden",
                  transition: "all 0.2s ease",
                }}
              >
                <div
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  style={{
                    padding: "14px 16px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    cursor: "pointer",
                    userSelect: "none",
                  }}
                >
                  <span style={{ fontSize: "14px", fontWeight: "600", color: isOpen ? "#00874e" : "#1f2937" }}>
                    {faq.q}
                  </span>
                  <span
                    style={{
                      fontSize: "14px",
                      color: "#9ca3af",
                      transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                      transition: "transform 0.2s ease",
                      marginLeft: "8px",
                    }}
                  >
                    ▼
                  </span>
                </div>
                {isOpen && (
                  <div
                    style={{
                      padding: "0 16px 14px 16px",
                      fontSize: "13px",
                      lineHeight: "1.5",
                      color: "#4b5563",
                      borderTop: "1px solid #f1f5f9",
                      paddingTop: "10px",
                    }}
                  >
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Contact Support Footer */}
        {settings?.supportUrl && (
          <div
            style={{
              marginTop: "20px",
              padding: "16px",
              backgroundColor: "#fff",
              borderRadius: "14px",
              border: "1px solid #e7ecf2",
              textAlign: "center",
            }}
          >
            <p style={{ margin: "0 0 8px 0", fontSize: "13px", color: "#6b7280" }}>Still have questions?</p>
            <a
              href={settings.supportUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: "inline-block",
                background: "linear-gradient(180deg, #00d07d 0%, #00a863 50%, #00874e 100%)",
                color: "#fff",
                padding: "10px 24px",
                borderRadius: "9999px",
                textDecoration: "none",
                fontWeight: "600",
                fontSize: "13px",
                boxShadow: "0 6px 18px rgba(0, 168, 99, 0.3)",
              }}
            >
              Contact 24/7 Support
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

