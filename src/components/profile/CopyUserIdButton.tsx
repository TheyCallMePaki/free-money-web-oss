"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { useSound } from "@/components/sound";
import { Button } from "@/components/ui";

export function CopyUserIdButton({ userId }: { userId: string }) {
  const [copied, setCopied] = useState(false);
  const { playSound } = useSound();

  async function copyUserId() {
    try {
      await navigator.clipboard.writeText(userId);
    } catch {
      const input = document.createElement("textarea");
      input.value = userId;
      input.style.position = "fixed";
      input.style.opacity = "0";
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      input.remove();
    }

    setCopied(true);
    playSound("success");
    window.setTimeout(() => setCopied(false), 1_800);
  }

  return (
    <Button onClick={() => void copyUserId()} sound={false} type="button" variant="secondary">
      {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      {copied ? "User ID Copied" : "Copy User ID"}
    </Button>
  );
}

