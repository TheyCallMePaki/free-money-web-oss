export type ProfileFormValues = {
  username: string;
  displayName: string;
  avatarUrl: string;
  bio: string;
  email: string;
  birthDate: string;
  city: string;
  country: string;
  contactPhone: string;
};

export type ProfileFormField = keyof ProfileFormValues;

export type ProfileFormErrors = Partial<Record<ProfileFormField, string>>;

export type ProfileValidationResult =
  | {
      ok: true;
      data: {
        username: string;
        displayName: string;
        avatarUrl: string | null;
        bio: string | null;
        email: string | null;
        birthDate: Date | null;
        city: string | null;
        country: string | null;
        contactPhone: string | null;
      };
      values: ProfileFormValues;
    }
  | {
      ok: false;
      errors: ProfileFormErrors;
      values: ProfileFormValues;
    };

const usernamePattern = /^[a-z0-9_.]+$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const blockedUsernameWords = [
  "admin",
  "support",
  "moderator",
  "official",
  "rewardarena",
  "null",
  "undefined",
];

export function profileValuesFromFormData(formData: FormData): ProfileFormValues {
  return {
    avatarUrl: trimField(formData, "avatarUrl"),
    bio: trimField(formData, "bio"),
    birthDate: trimField(formData, "birthDate"),
    city: trimField(formData, "city"),
    contactPhone: trimField(formData, "contactPhone"),
    country: trimField(formData, "country"),
    displayName: trimField(formData, "displayName"),
    email: trimField(formData, "email").toLowerCase(),
    username: trimField(formData, "username").toLowerCase(),
  };
}

export function profileValuesFromUser(user: {
  avatarUrl?: string | null;
  bio?: string | null;
  birthDate?: Date | null;
  city?: string | null;
  contactPhone?: string | null;
  country?: string | null;
  displayName: string;
  email?: string | null;
  username: string;
}): ProfileFormValues {
  return {
    avatarUrl: user.avatarUrl ?? "",
    bio: user.bio ?? "",
    birthDate: user.birthDate ? user.birthDate.toISOString().slice(0, 10) : "",
    city: user.city ?? "",
    contactPhone: user.contactPhone ?? "",
    country: user.country ?? "",
    displayName: isPlaceholderDisplayName(user.displayName) ? "" : user.displayName,
    email: user.email ?? "",
    username: isGeneratedUsername(user.username) ? "" : user.username,
  };
}

export function validateProfileValues(values: ProfileFormValues): ProfileValidationResult {
  const errors: ProfileFormErrors = {};

  if (!values.username) {
    errors.username = "Username is required.";
  } else if (values.username.length < 3 || values.username.length > 24) {
    errors.username = "Username must be 3-24 characters.";
  } else if (!usernamePattern.test(values.username)) {
    errors.username = "Use lowercase letters, numbers, underscore, or dot only.";
  } else if (values.username.startsWith(".") || values.username.endsWith(".") || values.username.includes("..")) {
    errors.username = "Username cannot start, end, or repeat dots.";
  } else if (blockedUsernameWords.some((word) => values.username.includes(word))) {
    errors.username = "Choose a different username.";
  }

  if (!values.displayName) {
    errors.displayName = "Display name is required.";
  } else if (values.displayName.length < 2 || values.displayName.length > 48) {
    errors.displayName = "Display name must be 2-48 characters.";
  }

  if (values.email && (!emailPattern.test(values.email) || values.email.length > 120)) {
    errors.email = "Enter a valid email address.";
  }

  if (values.avatarUrl) {
    if (values.avatarUrl.length > 500 || !isSafeHttpUrl(values.avatarUrl)) {
      errors.avatarUrl = "Enter a valid http or https image URL.";
    }
  }

  if (values.bio.length > 240) {
    errors.bio = "Bio must be 240 characters or less.";
  }

  if (values.city.length > 80) {
    errors.city = "City must be 80 characters or less.";
  }

  if (values.country.length > 80) {
    errors.country = "Country must be 80 characters or less.";
  }

  if (values.contactPhone.length > 32) {
    errors.contactPhone = "Contact phone must be 32 characters or less.";
  }

  const birthDate = parseBirthDate(values.birthDate);
  if (values.birthDate && !birthDate) {
    errors.birthDate = "Enter a valid birth date.";
  } else if (birthDate) {
    const age = getAge(birthDate);
    if (age < 13 || age > 120) {
      errors.birthDate = "Age must be between 13 and 120.";
    }
  }

  if (Object.keys(errors).length) {
    return { errors, ok: false, values };
  }

  return {
    data: {
      avatarUrl: emptyToNull(values.avatarUrl),
      bio: emptyToNull(values.bio),
      birthDate,
      city: emptyToNull(values.city),
      contactPhone: emptyToNull(values.contactPhone),
      country: emptyToNull(values.country),
      displayName: values.displayName,
      email: emptyToNull(values.email),
      username: values.username,
    },
    ok: true,
    values,
  };
}

export function getInitials(displayName: string | null | undefined, username: string | null | undefined) {
  const source = displayName?.trim() || username?.trim() || "Player";
  const words = source.split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? `${words[0][0]}${words[1][0]}` : source.slice(0, 2);

  return letters.toUpperCase();
}

export function isGeneratedUsername(username: string) {
  return /^player[_-][a-f0-9]{10}$/i.test(username);
}

export function isPlaceholderDisplayName(displayName: string) {
  return displayName.trim().toLowerCase() === "new player";
}

function trimField(formData: FormData, field: ProfileFormField) {
  return String(formData.get(field) ?? "").trim().replace(/\s+/g, field === "bio" ? " " : " ");
}

function emptyToNull(value: string) {
  return value ? value : null;
}

function parseBirthDate(value: string) {
  if (!value) {
    return null;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    return null;
  }

  if (date > new Date()) {
    return null;
  }

  return date;
}

function getAge(birthDate: Date) {
  const today = new Date();
  let age = today.getUTCFullYear() - birthDate.getUTCFullYear();
  const monthDiff = today.getUTCMonth() - birthDate.getUTCMonth();

  if (monthDiff < 0 || (monthDiff === 0 && today.getUTCDate() < birthDate.getUTCDate())) {
    age -= 1;
  }

  return age;
}

function isSafeHttpUrl(value: string) {
  try {
    const url = new URL(value);

    return ["http:", "https:"].includes(url.protocol);
  } catch {
    return false;
  }
}

