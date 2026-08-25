"use client";

import { useEffect, useState } from "react";
import { getBrowserName } from "@/lib/browserDetection";

const EXTENSION_ID = process.env.NEXT_PUBLIC_EXTENSION_ID || "";

export function useExtensionStatus() {
  const [browserName, setBrowserName] = useState<string>("Chrome");
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const [checking, setChecking] = useState<boolean>(true);

  useEffect(() => {
    const detectedBrowser = getBrowserName();
    setBrowserName(detectedBrowser);

    let isMounted = true;

    // Listen for postMessage from content script
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === "PROPAR_EXTENSION_INSTALLED") {
        if (isMounted) {
          setIsInstalled(true);
          setChecking(false);
          if (typeof window !== "undefined") {
            localStorage.setItem("propar_added_to_chrome", "true");
          }
        }
      }
    };

    window.addEventListener("message", handleMessage);

    // Ping check function
    const checkExtension = () => {
      let detectedViaRuntime = false;

      // Method 1: Check via chrome.runtime.sendMessage if extension ID exists
      if (
        EXTENSION_ID &&
        typeof window !== "undefined" &&
        (window as any).chrome &&
        (window as any).chrome.runtime &&
        (window as any).chrome.runtime.sendMessage
      ) {
        try {
          (window as any).chrome.runtime.sendMessage(
            EXTENSION_ID,
            { type: "PROPAR_PING" },
            (response: any) => {
              const lastErr = (window as any).chrome?.runtime?.lastError;
              if (!lastErr && response && response.installed) {
                detectedViaRuntime = true;
                if (isMounted) {
                  setIsInstalled(true);
                  setChecking(false);
                  localStorage.setItem("propar_added_to_chrome", "true");
                }
              } else {
                if (isMounted && !detectedViaRuntime) {
                  // Ping failed (e.g. extension was removed by user)
                  setIsInstalled(false);
                  setChecking(false);
                  localStorage.removeItem("propar_added_to_chrome");
                }
              }
            }
          );
        } catch {
          // Fallback to postMessage
        }
      }

      // Method 2: PostMessage ping to content script
      window.postMessage({ type: "PROPAR_EXTENSION_PING" }, "*");
    };

    // Initial check
    checkExtension();

    // Check periodically every 3 seconds to catch live install/uninstall
    const interval = setInterval(checkExtension, 3000);

    // Also check on window focus when user returns from Chrome Web Store tab
    const handleFocus = () => checkExtension();
    window.addEventListener("focus", handleFocus);
    window.addEventListener("visibilitychange", handleFocus);

    return () => {
      isMounted = false;
      window.removeEventListener("message", handleMessage);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("visibilitychange", handleFocus);
      clearInterval(interval);
    };
  }, []);

  return { isInstalled, browserName, checking };
}
