"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { useSound } from "@/components/sound";
import { Button } from "@/components/ui";

export function CopyReferralButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const { playSound } = useSound();

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const input = document.createElement("textarea");
      input.value = code;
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
    <Button className="mt-3 w-full" onClick={() => void copyCode()} sound={false} variant="secondary">
      {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      {copied ? "Referral Code Copied" : "Copy Referral Code"}
    </Button>
  );
}
