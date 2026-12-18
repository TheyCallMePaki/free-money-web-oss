"use client";

import { Camera, RotateCcw, Save, X } from "lucide-react";
import Link from "next/link";
import { useActionState, useRef, useState, type FormEvent, type RefObject } from "react";

import { UserAvatar } from "@/components/profile/UserAvatar";
import { Button, Card, Badge } from "@/components/ui";
import type { ProfileFormState } from "@/lib/profile-form-state";
import type { ProfileFormField, ProfileFormValues } from "@/lib/profile";
import { cn } from "@/lib/utils";

type ProfileServerAction = (state: ProfileFormState, formData: FormData) => Promise<ProfileFormState>;

type ProfileFormProps = {
  action: ProfileServerAction;
  cancelHref?: string;
  initialState: ProfileFormState;
  mode: "onboarding" | "edit";
  submitLabel: string;
};

const optionalFields: Array<{
  field: ProfileFormField;
  label: string;
  placeholder: string;
  type?: string;
}> = [
  { field: "email", label: "Email", placeholder: "player@example.com", type: "email" },
  { field: "birthDate", label: "Birth date", placeholder: "", type: "date" },
  { field: "city", label: "City", placeholder: "Tehran" },
  { field: "country", label: "Country", placeholder: "Iran" },
  { field: "contactPhone", label: "Contact phone", placeholder: "Optional alternate contact", type: "tel" },
];

export function ProfileForm({ action, cancelHref = "/profile", initialState, mode, submitLabel }: ProfileFormProps) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const [values, setValues] = useState(initialState.values);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  function updateField(field: ProfileFormField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function trimBeforeSubmit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;

    Object.keys(values).forEach((key) => {
      const field = key as ProfileFormField;
      const input = form.elements.namedItem(field);

      if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) {
        input.value = input.value.trim();
      }
    });
  }

  return (
    <form action={formAction} className="space-y-5" onSubmit={trimBeforeSubmit}>
      {state.message ? (
        <Card className="border-red-400/20 bg-red-500/10 p-4">
          <p className="text-sm font-semibold text-red-100">{state.message}</p>
        </Card>
      ) : null}

      <Card glow>
        <div className="flex flex-col gap-5 md:flex-row md:items-center">
          <UserAvatar
            avatarUrl={values.avatarUrl}
            displayName={values.displayName}
            size="lg"
            username={values.username}
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="red">{mode === "onboarding" ? "Complete Profile" : "Edit Profile"}</Badge>
              <Badge tone="neutral">URL photo support</Badge>
            </div>
            <p className="mt-3 text-sm text-zinc-400">
              Profile photos use a safe image URL for now. If no image is set, your initials are shown.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                onClick={() => avatarInputRef.current?.focus()}
                type="button"
                variant="secondary"
              >
                <Camera className="size-4" />
                Change Avatar
              </Button>
              {values.avatarUrl ? (
                <Button onClick={() => updateField("avatarUrl", "")} type="button" variant="secondary">
                  <RotateCcw className="size-4" />
                  Remove Avatar
                </Button>
              ) : null}
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <Field
            error={state.fieldErrors.username}
            label="Username"
            name="username"
            onChange={updateField}
            placeholder="crimson.runner"
            required
            value={values.username}
          />
          <Field
            error={state.fieldErrors.displayName}
            label="Display name"
            name="displayName"
            onChange={updateField}
            placeholder="Crimson Runner"
            required
            value={values.displayName}
          />
        </div>

        <div className="mt-4">
          <Field
            error={state.fieldErrors.avatarUrl}
            inputRef={avatarInputRef}
            label="Avatar URL"
            name="avatarUrl"
            onChange={updateField}
            placeholder="https://example.com/avatar.png"
            type="url"
            value={values.avatarUrl}
          />
        </div>
      </Card>

      <Card>
        <div className="grid gap-4 md:grid-cols-2">
          {optionalFields.map((field) => (
            <Field
              error={state.fieldErrors[field.field]}
              key={field.field}
              label={field.label}
              name={field.field}
              onChange={updateField}
              placeholder={field.placeholder}
              type={field.type}
              value={values[field.field]}
            />
          ))}
        </div>
        <div className="mt-4">
          <label className="text-sm font-semibold text-white" htmlFor="bio">
            Bio
          </label>
          <textarea
            className={inputClass(Boolean(state.fieldErrors.bio), "mt-2 min-h-28 p-3")}
            id="bio"
            maxLength={240}
            name="bio"
            onChange={(event) => updateField("bio", event.target.value)}
            placeholder="A short profile note for your Arena identity."
            value={values.bio}
          />
          <FieldError error={state.fieldErrors.bio} />
          <p className="mt-2 text-xs text-zinc-500">{values.bio.length}/240</p>
        </div>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button disabled={pending} sound="success" type="submit">
          <Save className="size-4" />
          {pending ? "Saving..." : submitLabel}
        </Button>
        {mode === "edit" ? (
          <Link href={cancelHref}>
            <Button disabled={pending} type="button" variant="secondary">
              <X className="size-4" />
              Cancel
            </Button>
          </Link>
        ) : null}
      </div>
    </form>
  );
}

function Field({
  error,
  inputRef,
  label,
  name,
  onChange,
  placeholder,
  required,
  type = "text",
  value,
}: {
  error?: string;
  inputRef?: RefObject<HTMLInputElement | null>;
  label: string;
  name: ProfileFormField;
  onChange: (field: ProfileFormField, value: string) => void;
  placeholder: string;
  required?: boolean;
  type?: string;
  value: string;
}) {
  return (
    <div>
      <label className="text-sm font-semibold text-white" htmlFor={name}>
        {label}
        {required ? <span className="text-red-300"> *</span> : null}
      </label>
      <input
        className={inputClass(Boolean(error), "mt-2 h-12 px-3")}
        id={name}
        maxLength={fieldMaxLength(name)}
        name={name}
        onChange={(event) => onChange(name, event.target.value)}
        placeholder={placeholder}
        ref={inputRef}
        required={required}
        type={type}
        value={value}
      />
      <FieldError error={error} />
    </div>
  );
}

function FieldError({ error }: { error?: string }) {
  return error ? <p className="mt-2 text-xs font-semibold text-red-200">{error}</p> : null;
}

function inputClass(hasError: boolean, extra: string) {
  return cn(
    "w-full rounded-md border bg-black/30 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-red-400/60",
    hasError ? "border-red-400/60" : "border-white/10",
    extra,
  );
}

function fieldMaxLength(field: keyof ProfileFormValues) {
  const maxLengths: Record<keyof ProfileFormValues, number> = {
    avatarUrl: 500,
    bio: 240,
    birthDate: 10,
    city: 80,
    contactPhone: 32,
    country: 80,
    displayName: 48,
    email: 120,
    username: 24,
  };

  return maxLengths[field];
}
