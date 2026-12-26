import { describe, expect, it } from "vitest";
import {
  hasInterviewTime,
  normalizeDateInput,
  normalizeInterviewAt,
} from "../date-input";

describe("normalizeInterviewAt", () => {
  it.each([
    ["2026-07-01 14:00", "2026-07-01 14:00"],
    ["2026/7/1 9:05", "2026-07-01 09:05"],
    ["2026-07-01T14:00:00", "2026-07-01 14:00"],
    ["２０２６年７月１日 １４：００", "2026-07-01 14:00"],
    ["2026-07-01", "2026-07-01"],
    ["  ", null],
  ])("%s を %s にそろえる", (raw, value) => {
    expect(normalizeInterviewAt(raw)).toEqual({ ok: true, value });
  });

  it.each(["来週の火曜", "2026-02-30 10:00", "2026-07-01 25:00", "7/1 14:00"])(
    "%s は受け付けない",
    (raw) => {
      expect(normalizeInterviewAt(raw)).toEqual({ ok: false });
    }
  );
});

describe("normalizeDateInput", () => {
  it("空文字は未設定、日付は YYYY-MM-DD にする", () => {
    expect(normalizeDateInput("")).toEqual({ ok: true, value: null });
    expect(normalizeDateInput("2026/7/1")).toEqual({
      ok: true,
      value: "2026-07-01",
    });
    expect(normalizeDateInput("あした")).toEqual({ ok: false });
  });
});

describe("hasInterviewTime", () => {
  it("時刻の有無を見分ける", () => {
    expect(hasInterviewTime("2026-07-01 14:00")).toBe(true);
    expect(hasInterviewTime("2026-07-01")).toBe(false);
  });
});
