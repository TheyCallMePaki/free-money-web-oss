"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { EnergyPurchaseStatus } from "@prisma/client";

import { requireCurrentUser } from "@/lib/auth";
import { energyStoreService } from "@/lib/energy-store";

export async function mockEnergyPurchaseAction(formData: FormData) {
  const user = await requireCurrentUser();
  const packId = String(formData.get("packId") ?? "");
  let message = "Energy Shards added for development testing.";

  try {
    const purchase = await energyStoreService.completeMockPurchase(user.id, packId);

    if (purchase.status === EnergyPurchaseStatus.DISABLED) {
      message = "Energy Shard Store payments are coming soon.";
    }
  } catch (error) {
    message = error instanceof Error ? error.message : "Energy Shard Store is not active yet.";
  }

  revalidatePath("/store/energy");
  revalidatePath("/wallet");
  revalidatePath("/earn");
  redirect(`/store/energy?message=${encodeURIComponent(message)}`);
}
