'use client'
import React, { useState, useEffect } from 'react';

//import Image from "next/image";
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { handleBack } from '../lib/navigation';
import { BlankPageSkeleton } from '../components/Skeletons';


export default function DemoPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 150);
    return () => clearTimeout(timer);
  }, []);
  if (loading) return <BlankPageSkeleton />;
  
  return (
    <div>
      <main>
        <div className="page-wrappers empty-page">

  <div className="page-wrapperss page-wrapper-ex page-wrapper-login page-wrapper-loginacc form-wrapper">
    <div className="brdc">
      <div
        className="back-btn"
        onClick={() => handleBack(router, "/home")}
        style={{ cursor: "pointer", display: "flex", alignItems: "center" }}
      >
        <img src="/images/back-btn.png" alt="Back" style={{ width: "20px", height: "auto", display: "block" }} />
      </div>
      <h3>Page Title</h3>
    </div>
    <section className="section-1">
      <div className="image">
        <img src="images/empty.jpg" />
      </div>
    </section>
  </div>
</div>


      </main>    
    </div>
  );
}
