"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ChestType } from "@prisma/client";

import { requireCurrentUser } from "@/lib/auth";
import { retentionService } from "@/lib/retention";

export async function claimMissionAction(formData: FormData) {
  const user = await requireCurrentUser();
  const progressId = String(formData.get("progressId") ?? "");
  let redirectPath = "/missions?message=Mission%20reward%20claimed.";

  try {
    await retentionService.claimMission(user.id, progressId);
    revalidateMissionPaths();
  } catch (error) {
    redirectPath = `/missions?message=${encodeURIComponent(errorMessage(error, "Mission reward could not be claimed."))}`;
  }

  redirect(redirectPath);
}

export async function claimStreakAction() {
  const user = await requireCurrentUser();
  let redirectPath = "/missions?message=Streak%20reward%20claimed.";

  try {
    await retentionService.claimStreak(user.id);
    revalidateMissionPaths();
  } catch (error) {
    redirectPath = `/missions?message=${encodeURIComponent(errorMessage(error, "Streak reward could not be claimed."))}`;
  }

  redirect(redirectPath);
}

export async function claimChestAction(formData: FormData) {
  const user = await requireCurrentUser();
  const chestType = String(formData.get("chestType") ?? "");
  let redirectPath = "/missions?message=Chest%20reward%20claimed.";

  if (!isChestType(chestType)) {
    redirect("/missions?message=Chest%20type%20is%20not%20available.");
  }

  try {
    await retentionService.claimChest(user.id, chestType);
    revalidateMissionPaths();
  } catch (error) {
    redirectPath = `/missions?message=${encodeURIComponent(errorMessage(error, "Chest reward could not be claimed."))}`;
  }

  redirect(redirectPath);
}

function isChestType(value: string): value is ChestType {
  return Object.values(ChestType).includes(value as ChestType);
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function revalidateMissionPaths() {
  revalidatePath("/");
  revalidatePath("/missions");
  revalidatePath("/wallet");
}
