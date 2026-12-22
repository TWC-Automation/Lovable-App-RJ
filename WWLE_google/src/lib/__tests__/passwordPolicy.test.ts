import { describe, expect, it } from "vitest";
import { validatePassword } from "@/lib/passwordPolicy";

describe("validatePassword", () => {
  it("accepts a strong password", () => {
    expect(validatePassword("Str0ng!Passphrase")).toBeNull();
  });

  it("rejects a short password", () => {
    expect(validatePassword("Ab1!")).toBeTruthy();
  });
});
