import type { ReactNode } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/Button";

type ModalProps = {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose?: () => void;
};

export function Modal({ open, title, children, onClose }: ModalProps) {
  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur">
      <div className="w-full max-w-lg rounded-lg border border-white/10 bg-zinc-950 p-5 shadow-[0_0_45px_rgba(239,68,68,0.22)]">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-white">{title}</h2>
          <Button aria-label="Close modal" className="size-9 p-0" onClick={onClose} variant="ghost">
            <X className="size-4" />
          </Button>
        </div>
        <div className="mt-4 text-sm text-zinc-300">{children}</div>
      </div>
    </div>
  );
}
