"use client";

import { useState, useTransition } from "react";
import { Gift, XCircle } from "lucide-react";

import { enterCampaignAction } from "@/app/campaigns/actions";
import { Button, Modal } from "@/components/ui";

type CampaignEntryFormProps = {
  campaignId: string;
  disabledReason?: string | null;
  entryCostPoints: number;
  userPoints: number;
};

export function CampaignEntryForm({
  campaignId,
  disabledReason,
  entryCostPoints,
  userPoints,
}: CampaignEntryFormProps) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const canEnter = !disabledReason;

  return (
    <>
      <Button className="mt-5 w-full" disabled={!canEnter} onClick={() => setOpen(true)} sound="campaignEntry" type="button">
        <Gift className="size-4" />
        Enter Campaign
      </Button>
      {disabledReason ? (
        <div className="mt-3 flex items-start gap-2 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-zinc-300">
          <XCircle className="mt-0.5 size-4 shrink-0 text-red-200" />
          <span>{disabledReason}</span>
        </div>
      ) : null}
      <Modal onClose={() => setOpen(false)} open={open} title="Confirm Campaign Entry">
        <form
          action={(formData) => {
            startTransition(() => {
              enterCampaignAction(formData);
            });
          }}
          className="space-y-5"
        >
          <input name="campaignId" type="hidden" value={campaignId} />
          <p className="text-base font-semibold text-white">
            Spend {entryCostPoints.toLocaleString("en-US")} Points to enter this campaign?
          </p>
          <p className="text-sm leading-6 text-zinc-400">
            Entry cost is Points only. The Campaign reward is fixed, and there are no free entries.
          </p>
          <div className="grid gap-3 rounded-lg border border-white/10 bg-white/[0.04] p-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-zinc-500">Your Points</p>
              <p className="mt-1 font-bold text-white">{userPoints.toLocaleString("en-US")}</p>
            </div>
            <div>
              <p className="text-zinc-500">Entry Cost</p>
              <p className="mt-1 font-bold text-red-100">{entryCostPoints.toLocaleString("en-US")} Points</p>
            </div>
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button onClick={() => setOpen(false)} type="button" variant="secondary">
              Cancel
            </Button>
            <Button disabled={pending} sound="campaignEntry" type="submit">
              {pending ? "Entering..." : "Confirm Entry"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
