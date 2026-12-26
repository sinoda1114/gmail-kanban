import { describe, expect, it } from "vitest";
import { validateProjectInput } from "../project-input";

describe("validateProjectInput", () => {
  it("空の日付を null に直し、渡されていない項目は返さない", () => {
    expect(validateProjectInput({ lastContactAt: "" })).toEqual({
      ok: true,
      dates: { lastContactAt: null },
    });
  });

  it.each([
    [{ title: "  " }],
    [{ status: "unknown" }],
    [{ gmailUrl: "javascript:alert(1)" }],
    [{ reminderDate: "あした" }],
  ])("%o を断る", (input) => {
    expect(validateProjectInput(input).ok).toBe(false);
  });

  it("空、https の URL、スレッド ID は通す", () => {
    expect(validateProjectInput({ gmailUrl: "" }).ok).toBe(true);
    expect(validateProjectInput({ gmailUrl: "18c2f3a1b2d4e5f6" }).ok).toBe(true);
    expect(
      validateProjectInput({ gmailUrl: "https://mail.google.com/mail/u/0/" }).ok
    ).toBe(true);
  });
});
