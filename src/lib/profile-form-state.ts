import type { ProfileFormErrors, ProfileFormValues } from "@/lib/profile";

export type ProfileFormState = {
  fieldErrors: ProfileFormErrors;
  message?: string;
  status: "idle" | "error";
  values: ProfileFormValues;
};

export function createProfileFormState(values: ProfileFormValues): ProfileFormState {
  return {
    fieldErrors: {},
    status: "idle",
    values,
  };
}

