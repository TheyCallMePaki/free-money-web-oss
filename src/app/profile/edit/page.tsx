import { updateProfileAction } from "@/app/profile/actions";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { PageHeader } from "@/components/ui";
import { requireCurrentUser } from "@/lib/auth";
import { createProfileFormState } from "@/lib/profile-form-state";
import { profileValuesFromUser } from "@/lib/profile";

export default async function EditProfilePage() {
  const user = await requireCurrentUser();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        description="Update profile identity, contact details, and avatar. App preferences stay in Settings when they exist."
        title="Edit Profile"
      />
      <ProfileForm
        action={updateProfileAction}
        cancelHref="/profile"
        initialState={createProfileFormState(profileValuesFromUser(user))}
        mode="edit"
        submitLabel="Save Changes"
      />
    </div>
  );
}
