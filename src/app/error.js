"use client";
import React, { useEffect } from "react";

export default function Error({ error, reset }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div style={{ textAlign: "center", padding: "80px 20px", fontFamily: "sans-serif" }}>
      <h2>Something went wrong!</h2>
      <p style={{ color: "#666", marginTop: "8px" }}>
        {error?.message || "An unexpected error occurred."}
      </p>
      <button
        onClick={() => reset()}
        style={{
          marginTop: "16px",
          padding: "10px 20px",
          backgroundColor: "#10a992",
          color: "#fff",
          border: "none",
          borderRadius: "8px",
          cursor: "pointer",
        }}
      >
        Try again
      </button>
    </div>
  );
}

