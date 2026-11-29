"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import Footer from "./components/footer";
import ToastProvider from "./components/ToastProvider";
import ConfirmProvider from "./components/ConfirmProvider";

export default function LayoutClient({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const hideFooter = pathname?.startsWith("/admin");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const publicPaths = ["/", "/login", "/login-account"];
      
      // Bypass user auth for admin routes (they handle their own auth)
      if (pathname?.startsWith("/admin")) return;

      if (!publicPaths.includes(pathname)) {
        const token = localStorage.getItem("token");
        if (!token) {
          router.push("/login");
        }
      }
    }
  }, [pathname, router]);

  // Maintain in-app history stack for smart back navigation
  useEffect(() => {
    if (typeof window === "undefined" || !pathname) return;

    try {
      const raw = sessionStorage.getItem("app_history_stack");
      const stack = raw ? JSON.parse(raw) : [];

      if (stack.length === 0 || stack[stack.length - 1] !== pathname) {
        // If navigating to the previous page in our stack, pop current
        if (stack.length > 1 && stack[stack.length - 2] === pathname) {
          stack.pop();
        } else {
          stack.push(pathname);
        }
        if (stack.length > 50) stack.shift();
        sessionStorage.setItem("app_history_stack", JSON.stringify(stack));
      }
    } catch {
      // ignore
    }
  }, [pathname]);

  return (
    <ToastProvider>
      <ConfirmProvider>
        {children}
        {!hideFooter && <Footer />}
      </ConfirmProvider>
    </ToastProvider>
  );
}
