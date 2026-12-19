'use client'
import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { LoginSkeleton } from '../components/Skeletons';
import GradientPillButton from '../components/GradientPillButton';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');

    if (token) {
      router.replace('/home'); // redirect if logged in
      return;
    }

    const timer = setTimeout(() => {
      setLoading(false); // show login page after 1.5s skeleton
    }, 1500);

    return () => clearTimeout(timer);
  }, [router]);

  if (loading) {
    return <LoginSkeleton />;
  }

  return (
    <div style={{ background: '#ffffff', minHeight: '100vh' }}>
      <main style={{ background: '#ffffff' }}>
        <div className="page-wrappers full-height" style={{ background: '#ffffff' }}>
          <div className="page-wrapperss page-wrapper-ex page-wrapper-login" style={{ background: '#ffffff' }}>
            <section className="section-1">
              <div className="image" style={{ textAlign: 'center' }}>



                <video src="/image/login.mp4" style={{ width: "100%" }} autoPlay loop muted playsInline />
              </div>
            </section>
            <section className="section-3 ">
              <p className="title" style={{ textAlign: "center", paddingTop: 0 }}>
                <b>Welcome to CoinSwitch </b>
              </p>
              <p style={{ textAlign: "center" }}>
                CoinSwitch is the most trustable and exchange partner, <br/> the more you
                exchange, the more you earn!
              </p>
              <div className="login-bx">
                <GradientPillButton href="/login-account" label="Login" />
                <p className="text">
                  First time login will register new account for you
                </p>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

