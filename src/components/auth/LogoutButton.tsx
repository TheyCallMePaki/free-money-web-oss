"use client";

import { LogOut } from "lucide-react";
import { useFormStatus } from "react-dom";

import { logoutAction } from "@/app/login/actions";
import { Button } from "@/components/ui";

type LogoutButtonProps = {
  className?: string;
  variant?: "primary" | "secondary" | "ghost" | "danger";
};

type LogoutSubmitButtonProps = {
  className?: string;
  variant: NonNullable<LogoutButtonProps["variant"]>;
};

export function LogoutButton({ className, variant = "secondary" }: LogoutButtonProps) {
  return (
    <form action={logoutAction}>
      <LogoutSubmitButton className={className} variant={variant} />
    </form>
  );
}

function LogoutSubmitButton({ className, variant }: LogoutSubmitButtonProps) {
  const { pending } = useFormStatus();

  return (
    <Button className={className} disabled={pending} sound="click" type="submit" variant={variant}>
      <LogOut className="size-4" />
      {pending ? "Logging out..." : "Logout"}
    </Button>
  );
}
