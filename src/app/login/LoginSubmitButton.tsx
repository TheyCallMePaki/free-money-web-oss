"use client";

import { Loader2 } from "lucide-react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui";

type LoginSubmitButtonProps = {
  children: string;
  pendingLabel: string;
  variant?: "primary" | "secondary";
};

export function LoginSubmitButton({
  children,
  pendingLabel,
  variant = "primary",
}: LoginSubmitButtonProps) {
  const { pending } = useFormStatus();

  return (
    <Button disabled={pending} type="submit" variant={variant}>
      {pending ? <Loader2 className="size-4 animate-spin" /> : null}
      {pending ? pendingLabel : children}
    </Button>
  );
}
