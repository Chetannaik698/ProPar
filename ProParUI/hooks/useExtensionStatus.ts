"use client";

import { useEffect, useState } from "react";
import { canInstallExtension, getBrowserName } from "@/lib/browserDetection";
import { EXTENSION_ID } from "@/lib/constants";

type Runtime = {
  lastError?: unknown;
  sendMessage?: (id: string, message: { type: string }, callback: (response?: { installed?: boolean }) => void) => void;
};

export function useExtensionStatus() {
  const [browserName, setBrowserName] = useState("Chrome");
  const [canInstall, setCanInstall] = useState(true);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    setBrowserName(getBrowserName());
    const supported = canInstallExtension();
    setCanInstall(supported);
    if (!supported) return;

    let timeout: number | undefined;
    let checkId = 0;

    const finish = (installed: boolean) => {
      window.clearTimeout(timeout);
      timeout = undefined;
      setIsInstalled(installed);
    };

    const handleMessage = (event: MessageEvent) => {
      if (event.source === window && event.data?.type === "PROPAR_EXTENSION_INSTALLED") finish(true);
    };

    const checkExtension = () => {
      window.clearTimeout(timeout);
      const id = ++checkId;
      timeout = window.setTimeout(() => finish(false), 1000);

      const runtime = (window as Window & { chrome?: { runtime?: Runtime } }).chrome?.runtime;
      try {
        runtime?.sendMessage?.(EXTENSION_ID, { type: "PROPAR_PING" }, (response) => {
          if (!runtime.lastError && id === checkId && response?.installed) finish(true);
        });
      } catch {
        // The content script can respond even when external messaging is unavailable.
      }
      window.postMessage({ type: "PROPAR_EXTENSION_PING" }, window.location.origin);
    };

    window.addEventListener("message", handleMessage);
    window.addEventListener("focus", checkExtension);
    document.addEventListener("visibilitychange", checkExtension);
    checkExtension();
    const interval = window.setInterval(checkExtension, 3000);

    return () => {
      checkId++;
      window.clearTimeout(timeout);
      window.clearInterval(interval);
      window.removeEventListener("message", handleMessage);
      window.removeEventListener("focus", checkExtension);
      document.removeEventListener("visibilitychange", checkExtension);
    };
  }, []);

  return { isInstalled, browserName, canInstall };
}
