"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";

import { logAdminAction } from "@/lib/admin-audit";
import { requireCurrentUser } from "@/lib/auth";
import { campaignService } from "@/lib/campaigns";
import { prisma } from "@/lib/prisma";
import { retentionService } from "@/lib/retention";

export async function enterCampaignAction(formData: FormData) {
  const user = await requireCurrentUser();
  const campaignId = String(formData.get("campaignId") ?? "");
  let redirectPath = "/campaigns?message=Campaign%20entry%20could%20not%20be%20created.";

  try {
    await prisma.$transaction(
      async (tx) => {
        const now = new Date();
        const result = await campaignService.enterCampaign(tx, {
          campaignId,
          now,
          userId: user.id,
        });

        await retentionService.recordCampaignEntry(tx, user.id, result.campaign.type, now);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    revalidatePath("/campaigns");
    revalidatePath("/missions");
    revalidatePath("/wallet");
    redirectPath = "/campaigns?message=Campaign%20entry%20created.";
  } catch (error) {
    if (user.role === "ADMIN") {
      await logAdminAction({
        action: "ADMIN_BLOCK_CAMPAIGN_ENTRY",
        actorPhone: user.phone,
        actorRole: user.role,
        actorUserId: user.id,
        metadata: {
          campaignId,
          reason: error instanceof Error ? error.message : "Campaign entry blocked.",
          sourceType: "ADMIN_TEST",
        },
        resourceId: campaignId,
        resourceType: "CAMPAIGN",
        severity: "WARNING",
      });
    }

    const message = error instanceof Error ? error.message : "Campaign entry could not be created.";

    redirectPath = `/campaigns?message=${encodeURIComponent(message)}`;
  }

  redirect(redirectPath);
}
