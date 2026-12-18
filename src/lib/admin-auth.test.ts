import { UserRole } from "@prisma/client";
import { describe, expect, it } from "vitest";

import { canAccessAdmin } from "./admin-auth";

describe("admin route protection", () => {
  it("allows admins only", () => {
    expect(canAccessAdmin({ role: UserRole.ADMIN })).toBe(true);
    expect(canAccessAdmin({ role: UserRole.USER })).toBe(false);
    expect(canAccessAdmin(null)).toBe(false);
  });
});
