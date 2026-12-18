import { describe, expect, it } from "vitest";

import { getInitials, validateProfileValues, type ProfileFormValues } from "./profile";

const validValues: ProfileFormValues = {
  avatarUrl: "https://example.com/avatar.png",
  bio: "Arena regular.",
  birthDate: "1995-04-12",
  city: "Tehran",
  contactPhone: "+989123456789",
  country: "Iran",
  displayName: "Crimson Runner",
  email: "player@example.com",
  username: "crimson.runner",
};

describe("profile validation", () => {
  it("accepts a complete safe profile", () => {
    const result = validateProfileValues(validValues);

    expect(result.ok).toBe(true);
    expect(result.ok && result.data.username).toBe("crimson.runner");
    expect(result.ok && result.data.email).toBe("player@example.com");
  });

  it("rejects invalid username formats and empty display names", () => {
    const result = validateProfileValues({
      ...validValues,
      displayName: "",
      username: "Bad-Name",
    });

    expect(result.ok).toBe(false);
    expect(!result.ok && result.errors.username).toContain("lowercase");
    expect(!result.ok && result.errors.displayName).toBe("Display name is required.");
  });

  it("rejects unsafe optional fields", () => {
    const result = validateProfileValues({
      ...validValues,
      avatarUrl: "javascript:alert(1)",
      birthDate: "2099-01-01",
      email: "not-an-email",
    });

    expect(result.ok).toBe(false);
    expect(!result.ok && result.errors.avatarUrl).toContain("valid");
    expect(!result.ok && result.errors.birthDate).toContain("valid");
    expect(!result.ok && result.errors.email).toContain("valid");
  });

  it("builds initials without exposing a broken image requirement", () => {
    expect(getInitials("Crimson Runner", "crimson.runner")).toBe("CR");
    expect(getInitials("", "nova")).toBe("NO");
  });
});

