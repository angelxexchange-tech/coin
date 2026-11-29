'use client'
//import Image from "next/image";
import Link from 'next/link';
import { usePathname } from 'next/navigation';

// Rendered once by LayoutClient for every user page, so the active tab comes from the URL
const EXCHANGE_PATHS = ['/exchange', '/sell-usdt', '/USDT-deposit', '/deposit-amount', '/history', '/deposit-history', '/withdraw', '/withdrawal', '/wallet', '/withdraw-history'];

function tabForPath(pathname) {
  if (!pathname || pathname === '/') return 'home';
  if (EXCHANGE_PATHS.some((p) => pathname.startsWith(p))) return 'exchange';
  return 'mine';
}

export default function Footer() {
    const activeTab = tabForPath(usePathname());
  return (
    <div>
      <main >
        <footer className="footer">
            <div className="bx">
                <Link href="/" className={`tb ${activeTab === 'home' ? 'active' : ''}`}>
                <div className="icon">
                    <img src="/images/l-home.png" className="noact" />
                    <img src="/images/d-home.png" className="act" />
                </div>
                <p>Home</p>
                </Link>
            </div>
            <div className="bx">
                <Link href="/exchange" className={`tb ${activeTab === 'exchange' ? 'active' : ''}`}>
                <div className="icon">
                    <img src="/images/l-exchange.png" className="noact" />
                    <img src="/images/d-exchange.png" className="act" />
                </div>
                <p>Exchange</p>
                </Link>
            </div>
            <div className="bx">
                <Link href="/login" className={`tb ${activeTab === 'mine' ? 'active' : ''}`}>
                <div className="icon">
                    <img src="/images/l-mine.png" className="noact" />
                    <img src="/images/d-mine.png" className="act" />
                </div>
                <p>Mine</p>
                </Link>
            </div>
            </footer>
      </main>
</div>

  )
}
