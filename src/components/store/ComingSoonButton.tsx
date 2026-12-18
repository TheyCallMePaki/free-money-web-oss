"use client";

import { useState } from "react";

import { Button, Modal } from "@/components/ui";

export function ComingSoonButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button className="w-full" onClick={() => setOpen(true)} type="button" variant="secondary">
        Coming soon
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Energy Shard Store">
        <p>
          Energy Shards are for gameplay time only. They refill Energy so you can play more games, and they do not
          give Points, Coins, Campaign entries, or prize chances.
        </p>
        <Button className="mt-5 w-full" onClick={() => setOpen(false)} type="button" variant="secondary">
          Got it
        </Button>
      </Modal>
    </>
  );
}
