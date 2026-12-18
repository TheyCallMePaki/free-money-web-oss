"use client";

import { ShieldCheck } from "lucide-react";
import { useState } from "react";

import { getInitials } from "@/lib/profile";
import { cn } from "@/lib/utils";

type UserAvatarProps = {
  avatarUrl?: string | null;
  displayName?: string | null;
  username?: string | null;
  size?: "sm" | "md" | "lg";
};

const sizes = {
  lg: "size-24 text-2xl",
  md: "size-16 text-lg",
  sm: "size-10 text-sm",
};

export function UserAvatar({ avatarUrl, displayName, username, size = "md" }: UserAvatarProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = Boolean(avatarUrl && !imageFailed);

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-red-400/30 bg-red-500/15 font-black text-red-100 shadow-[0_0_28px_rgba(239,68,68,0.18)]",
        sizes[size],
      )}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt=""
          className="size-full object-cover"
          onError={() => setImageFailed(true)}
          src={avatarUrl ?? undefined}
        />
      ) : (
        <span>{getInitials(displayName, username)}</span>
      )}
      {!showImage && size === "lg" ? <ShieldCheck className="absolute bottom-2 right-2 size-4 text-red-200/70" /> : null}
    </div>
  );
}
