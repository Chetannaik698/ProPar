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

  // Default Chrome
  return "Chrome";
}
