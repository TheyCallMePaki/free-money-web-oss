"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

import { useSound, type SoundName } from "@/components/sound";
import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  sound?: SoundName | SoundName[] | false;
  variant?: ButtonVariant;
};

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-red-500 text-white shadow-[0_0_28px_rgba(239,68,68,0.38)] hover:bg-red-400 hover:shadow-[0_0_38px_rgba(239,68,68,0.52)]",
  secondary:
    "border border-white/10 bg-white/[0.07] text-zinc-100 hover:border-red-400/50 hover:bg-red-500/10 hover:text-white",
  ghost: "text-zinc-300 hover:bg-white/[0.06] hover:text-white",
  danger: "bg-red-900/70 text-red-50 hover:bg-red-800",
};

export function Button({
  children,
  variant = "primary",
  className,
  onClick,
  sound = "click",
  type = "button",
  ...props
}: ButtonProps) {
  const { playSound } = useSound();

  return (
    <button
      className={cn(
        "inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition duration-200 ease-out focus:outline-none focus:ring-2 focus:ring-red-400/70 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100",
        variants[variant],
        className,
      )}
      onClick={(event) => {
        if (!props.disabled && sound) {
          const sounds = Array.isArray(sound) ? sound : [sound];
          sounds.forEach(playSound);
        }

        onClick?.(event);
      }}
      type={type}
      {...props}
    >
      {children}
    </button>
  );
}
