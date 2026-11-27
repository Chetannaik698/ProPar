export function getBrowserName(): string {
  if (typeof window === "undefined") return "Chrome";

  const userAgent = navigator.userAgent;

  // Brave Browser detection
  if ((navigator as any).brave && typeof (navigator as any).brave.isBrave === "function") {
    return "Brave";
  }

  // Microsoft Edge
  if (userAgent.includes("Edg/")) {
    return "Edge";
  }

  // Opera
  if (userAgent.includes("OPR/") || userAgent.includes("Opera")) {
    return "Opera";
  }

  // Vivaldi
  if (userAgent.includes("Vivaldi")) {
    return "Vivaldi";
  }

  // Comet Browser / Custom Chrome forks
  if (userAgent.includes("Comet")) {
    return "Comet";
  }

  if (/Firefox\/|FxiOS\//.test(userAgent)) return "Firefox";
  if (/Chrome\/|CriOS\//.test(userAgent)) return "Chrome";
  if (userAgent.includes("Safari/")) return "Safari";
  return "Browser";
}

export function canInstallExtension(): boolean {
  const { userAgent, maxTouchPoints } = navigator;
  const isMobile = /Android|Mobile|iPhone|iPad|iPod/i.test(userAgent)
    || (userAgent.includes("Macintosh") && maxTouchPoints > 1);
  return /Chrome\/\d+/.test(userAgent) && !isMobile;
}
