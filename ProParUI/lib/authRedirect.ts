import { CHROME_STORE_URL } from "@/lib/constants";

export function redirectAfterAuth(redirect: string | null, navigate: (path: string) => void): void {
  const target = redirect || sessionStorage.getItem("propar_redirect_after_auth");
  sessionStorage.removeItem("propar_redirect_after_auth");

  if (target === "extension" || target === CHROME_STORE_URL) {
    window.location.assign(CHROME_STORE_URL);
    return;
  }

  if (target?.startsWith("/")) {
    try {
      const url = new URL(target, window.location.origin);
      if (url.origin === window.location.origin && !url.pathname.startsWith("//")) {
        navigate(`${url.pathname}${url.search}${url.hash}`);
        return;
      }
    } catch {
      // Invalid redirect parameters use the home page.
    }
  }

  navigate("/dashboard");
}
