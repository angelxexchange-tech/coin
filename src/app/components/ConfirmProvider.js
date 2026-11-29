"use client";
import React, { createContext, useContext, useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";

const ConfirmContext = createContext(null);

export function useConfirm() {
  return useContext(ConfirmContext);
}

export default function ConfirmProvider({ children }) {
  const [confirmState, setConfirmState] = useState(null);

  const confirm = (options) => {
    const normalized = typeof options === "string" ? { message: options } : (options || {});
    return new Promise((resolve) => {
      setConfirmState({ ...normalized, resolve });
    });
  };

  const handleOkay = () => {
    if (confirmState) confirmState.resolve(true);
    setConfirmState(null);
  };
  const handleCancel = () => {
    if (confirmState) confirmState.resolve(false);
    setConfirmState(null);
  };

  useEffect(() => {
    if (!confirmState) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") handleCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const isDanger = Boolean(confirmState?.danger);

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      {confirmState && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={handleCancel}
          style={{
            position: "fixed",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(15, 23, 42, 0.55)",
            backdropFilter: "blur(2px)",
            padding: "16px",
            zIndex: 9998,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#ffffff",
              padding: "22px 20px 18px",
              borderRadius: "18px",
              width: "min(335px, calc(100vw - 32px))",
              boxShadow: "0 20px 40px -12px rgba(0, 0, 0, 0.25)",
              textAlign: "center",
              fontFamily: '"Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
            }}
          >
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: "50%",
                background: isDanger ? "#fef2f2" : "#f1f5f9",
                color: isDanger ? "#ef4444" : "#0f172a",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 12px",
              }}
            >
              <AlertTriangle size={22} strokeWidth={2.2} />
            </div>

            {confirmState.title && (
              <h3
                style={{
                  margin: "0 0 6px",
                  fontSize: "16px",
                  fontWeight: 700,
                  color: "#0f172a",
                  lineHeight: 1.3,
                }}
              >
                {confirmState.title}
              </h3>
            )}

            <p
              style={{
                margin: "0 0 20px",
                fontWeight: confirmState.title ? 400 : 600,
                fontSize: confirmState.title ? "13.5px" : "15px",
                lineHeight: 1.5,
                color: confirmState.title ? "#64748b" : "#1e293b",
              }}
            >
              {confirmState.message}
            </p>

            <div style={{ display: "flex", gap: "10px" }}>
              <button
                type="button"
                onClick={handleCancel}
                style={{
                  flex: 1,
                  padding: "11px 14px",
                  borderRadius: "12px",
                  background: "#f1f5f9",
                  border: "none",
                  color: "#334155",
                  fontSize: "14px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {confirmState.cancelText || "Cancel"}
              </button>
              <button
                type="button"
                onClick={handleOkay}
                style={{
                  flex: 1,
                  padding: "11px 14px",
                  borderRadius: "12px",
                  background: isDanger ? "#ef4444" : "#000000",
                  color: "#ffffff",
                  border: "none",
                  fontSize: "14px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {confirmState.confirmText || "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}
