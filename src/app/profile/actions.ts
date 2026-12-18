"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { ProfileFormState } from "@/lib/profile-form-state";
import {
  profileValuesFromFormData,
  validateProfileValues,
} from "@/lib/profile";

export async function completeProfileAction(
  _state: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  return saveProfile(formData, {
    completedRedirect: "/",
    markComplete: true,
  });
}

export async function updateProfileAction(
  _state: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  return saveProfile(formData, {
    completedRedirect: "/profile?saved=1",
    markComplete: true,
  });
}

async function saveProfile(
  formData: FormData,
  options: {
    completedRedirect: string;
    markComplete: boolean;
  },
): Promise<ProfileFormState> {
  const context = await getCurrentAuthContext();

  if (!context) {
    redirect("/login");
  }

  const values = profileValuesFromFormData(formData);

  if (formData.get("removeAvatar") === "1") {
    values.avatarUrl = "";
  }

  const validation = validateProfileValues(values);

  if (!validation.ok) {
    return {
      fieldErrors: validation.errors,
      message: "Fix the highlighted fields and try again.",
      status: "error",
      values: validation.values,
    };
  }

  const conflict = await prisma.user.findFirst({
    select: { email: true, id: true, username: true },
    where: {
      id: { not: context.user.id },
      OR: [
        { username: validation.data.username },
        ...(validation.data.email ? [{ email: validation.data.email }] : []),
      ],
    },
  });

  if (conflict?.username === validation.data.username) {
    return {
      fieldErrors: { username: "That username is already taken." },
      message: "Choose a different username.",
      status: "error",
      values: validation.values,
    };
  }

  if (validation.data.email && conflict?.email === validation.data.email) {
    return {
      fieldErrors: { email: "That email is already used by another account." },
      message: "Use a different email address.",
      status: "error",
      values: validation.values,
    };
  }

  try {
    await prisma.user.update({
      data: {
        avatarUrl: validation.data.avatarUrl,
        bio: validation.data.bio,
        birthDate: validation.data.birthDate,
        city: validation.data.city,
        contactPhone: validation.data.contactPhone,
        country: validation.data.country,
        displayName: validation.data.displayName,
        email: validation.data.email,
        profileCompletedAt: options.markComplete ? new Date() : undefined,
        username: validation.data.username,
      },
      where: { id: context.user.id },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return {
        fieldErrors: { username: "Username or email is already taken." },
        message: "Choose a different username or email.",
        status: "error",
        values: validation.values,
      };
    }

    throw error;
  }

  revalidatePath("/");
  revalidatePath("/profile");
  revalidatePath("/profile/edit");
  revalidatePath("/onboarding");
  redirect(options.completedRedirect);
}
