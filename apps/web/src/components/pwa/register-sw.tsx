"use client";

import { useEffect } from "react";

/** Registers the service worker in production only (it would get in the way of dev hot reload). */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Not fatal: the app works without the worker.
    });
  }, []);
  return null;
}
