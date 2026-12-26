import { describe, expect, it } from "vitest";
import { hasUserAnswers, pickBestInterviewAtByProject } from "../interview-prep";

describe("pickBestInterviewAtByProject", () => {
  it("空文字より、日時のある準備を優先する", () => {
    const best = pickBestInterviewAtByProject([
      { projectId: "p", interviewAt: "2026-07-01 14:00", updatedAt: "2026-06-01" },
      { projectId: "p", interviewAt: "", updatedAt: "2026-06-30" },
    ]);
    expect(best.get("p")).toBe("2026-07-01 14:00");
  });
});

describe("hasUserAnswers", () => {
  it("空白だけの回答は数えない", () => {
    expect(hasUserAnswers([{ answer: null }, { answer: { userAnswer: " " } }])).toBe(false);
    expect(hasUserAnswers([{ answer: { userAnswer: "回答" } }])).toBe(true);
  });
});
