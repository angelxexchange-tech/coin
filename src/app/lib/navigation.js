"use client";

/**
 * Navigates back to where the user came from in the application.
 * If in-app history exists, invokes router.back() (or window.history.back()).
 * If no previous history entry exists (e.g. direct entry or refreshed tab),
 * safely navigates to the fallback route.
 *
 * @param {import('next/navigation').AppRouterInstance} [router]
 * @param {string} [fallback='/home']
 */
export function handleBack(router, fallback = "/home") {
  if (typeof window !== "undefined") {
    try {
      const raw = sessionStorage.getItem("app_history_stack");
      const stack = raw ? JSON.parse(raw) : [];
      if (stack.length > 1) {
        if (router && typeof router.back === "function") {
          router.back();
        } else {
          window.history.back();
        }
        return;
      }
    } catch {
      // ignore
    }

    if (window.history.length > 1) {
      if (router && typeof router.back === "function") {
        router.back();
      } else {
        window.history.back();
      }
      return;
    }
  }

  if (router && typeof router.push === "function") {
    router.push(fallback);
  } else if (typeof window !== "undefined") {
    window.location.href = fallback;
  }
}

