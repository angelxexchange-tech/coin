import Link from 'next/link';

export default function NotFound() {
  return (
    <div style={{ textAlign: "center", padding: "80px 20px", fontFamily: "sans-serif" }}>
      <h2 style={{ fontSize: "24px", marginBottom: "12px", color: "#111" }}>404 - Page Not Found</h2>
      <p style={{ color: "#666", marginBottom: "24px" }}>The page you are looking for does not exist.</p>
      <Link href="/home" style={{ display: "inline-block", padding: "10px 20px", background: "#10a992", color: "#fff", borderRadius: "8px", textDecoration: "none" }}>
        Go to Home
      </Link>
    </div>
  );
}

