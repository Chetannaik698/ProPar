"use client";

import { useState } from "react";
import type { AuthUser } from "@/lib/auth";

export default function UserAvatar({ user, size = 40 }: { user: AuthUser | null; size?: number }) {
  const [failed, setFailed] = useState("");
  const url = user?.avatarUrl;
  return (
    <span style={{ width: size, height: size, fontSize: size * 0.4 }} className="grid shrink-0 place-items-center overflow-hidden rounded-full bg-accent-soft font-semibold uppercase text-accent">
      {url && url !== failed ? (
        // Google hosts the photo at the account-specific URL returned by sign-in.
        // eslint-disable-next-line @next/next/no-img-element
        <img className="h-full w-full object-cover" src={url} referrerPolicy="no-referrer" alt="" onError={() => setFailed(url)} />
      ) : user?.name?.slice(0, 1) || "U"}
    </span>
  );
}
