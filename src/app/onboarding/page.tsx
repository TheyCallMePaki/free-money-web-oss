import { redirect } from "next/navigation";

import { completeProfileAction } from "@/app/profile/actions";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { PageHeader } from "@/components/ui";
import { requireCurrentUser } from "@/lib/auth";
import { createProfileFormState } from "@/lib/profile-form-state";
import { profileValuesFromUser } from "@/lib/profile";

export default async function OnboardingPage() {
  const user = await requireCurrentUser();

  if (user.profileCompletedAt) {
    redirect(user.role === "ADMIN" ? "/admin" : "/");
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        description="Choose your Arena identity before continuing. Profile details stay separate from Settings and can be edited later."
        title="Complete Profile"
      />
      <ProfileForm
        action={completeProfileAction}
        initialState={createProfileFormState(profileValuesFromUser(user))}
        mode="onboarding"
        submitLabel="Finish Profile"
      />
    </div>
  );
}
