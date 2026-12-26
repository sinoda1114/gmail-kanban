import { describe, expect, it } from "vitest";
import { validateProjectInput, validateSourceText } from "../project-input";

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

  it("保存済みの古い書式の日付は、変わっていなければ編集を止めない", () => {
    const current = { lastContactAt: "7/1" };
    expect(validateProjectInput({ lastContactAt: "7/1" }, current)).toEqual({
      ok: true,
      dates: {},
    });
    expect(validateProjectInput({ lastContactAt: "7/2" }, current).ok).toBe(false);
  });

  it("空、https の URL、スレッド ID は通す", () => {
    expect(validateProjectInput({ gmailUrl: "" }).ok).toBe(true);
    expect(validateProjectInput({ gmailUrl: "18c2f3a1b2d4e5f6" }).ok).toBe(true);
    expect(validateProjectInput({ gmailUrl: "thread-f:1234567890" }).ok).toBe(true);
    expect(
      validateProjectInput({ gmailUrl: "https://mail.google.com/mail/u/0/" }).ok
    ).toBe(true);
  });
});

describe("validateSourceText", () => {
  it("空の本文と長すぎる本文を断る", () => {
    expect(validateSourceText(" ")).not.toBeNull();
    expect(validateSourceText("あ".repeat(100_001))).not.toBeNull();
    expect(validateSourceText("案件のご紹介")).toBeNull();
  });
});
