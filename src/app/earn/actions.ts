"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { RewardedAdType } from "@prisma/client";

import { requireCurrentUser } from "@/lib/auth";
import { rewardVideoService } from "@/lib/reward-videos";
import { taskService } from "@/lib/tasks";
import { walletService } from "@/lib/wallet";

export async function simulateRewardVideoAction(formData: FormData) {
  const user = await requireCurrentUser();
  const adType = String(formData.get("adType") ?? "");
  let message = "Reward video completed.";

  try {
    if (!isRewardedAdType(adType)) {
      throw new Error("Unknown reward video type.");
    }

    await rewardVideoService.completeMockRewardVideo(user.id, adType);
  } catch (error) {
    message = error instanceof Error ? error.message : "Reward video could not be completed.";
  }

  revalidatePath("/earn");
  revalidatePath("/wallet");
  redirect(`/earn?message=${encodeURIComponent(message)}`);
}

export async function convertEnergyShardsAction() {
  const user = await requireCurrentUser();
  let message = "Energy Shards converted into Energy.";

  try {
    await walletService.convertEnergyShardsToEnergy(user.id);
  } catch (error) {
    message = error instanceof Error ? error.message : "Energy Shards could not be converted.";
  }

  revalidatePath("/earn");
  revalidatePath("/wallet");
  redirect(`/earn?message=${encodeURIComponent(message)}`);
}

export async function submitTaskAction(formData: FormData) {
  const user = await requireCurrentUser();
  const taskId = String(formData.get("taskId") ?? "");
  let message = "Task sent for review.";

  try {
    await taskService.submitTask(user.id, taskId);
  } catch (error) {
    message = error instanceof Error ? error.message : "Task could not be sent for review.";
  }

  revalidatePath("/earn");
  redirect(`/earn?message=${encodeURIComponent(message)}`);
}

function isRewardedAdType(value: string): value is RewardedAdType {
  return Object.values(RewardedAdType).includes(value as RewardedAdType);
}
