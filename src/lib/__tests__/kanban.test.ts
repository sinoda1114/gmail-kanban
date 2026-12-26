import { describe, it, expect } from "vitest";
import type { Project } from "@/db/schema";
import {
  formatElapsedDays,
  getOwnershipHint,
  isActionableCard,
  matchesKanbanFilter,
  formatInterviewDatetime,
  isStaleProject,
  resolveDropStatus,
} from "../kanban";

const base: Project = {
  id: "p1",
  userId: "u1",
  title: "React案件",
  agentCompany: "ABC",
  agentPerson: "田中",
  status: "reply_required",
  closeReason: null,
  gmailUrl: null,
  sourceText: null,
  summary: null,
  price: null,
  workRate: null,
  location: null,
  remoteType: null,
  techStack: ["React", "TypeScript"],
  startDateText: null,
  contractPeriod: null,
  nextAction: "返信する",
  reminderDate: null,
  lastContactAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("kanban helpers", () => {
  it("formatElapsedDays", () => {
    expect(formatElapsedDays({ ...base, updatedAt: new Date().toISOString() })).toBe("今日");
  });
  it("空文字の最終連絡日は未設定として扱う", () => {
    const old = { ...base, lastContactAt: "" };
    expect(formatElapsedDays(old)).not.toBe("今日");
    expect(isStaleProject(old)).toBe(true);
  });
  it("読めない日付や未来の日付は今日として扱う", () => {
    expect(formatElapsedDays({ ...base, lastContactAt: "あした" })).toBe("今日");
    expect(formatElapsedDays({ ...base, lastContactAt: "2999-01-01" })).toBe("今日");
  });
  it("カードの上に落としたときは、そのカードの列へ移す", () => {
    const projects = [{ id: "p2", status: "waiting_reply" }];
    expect(resolveDropStatus("p2", projects)).toBe("waiting_reply");
    expect(resolveDropStatus("closed", projects)).toBe("closed");
    expect(resolveDropStatus("missing", projects)).toBeNull();
  });
  it("ownership", () => {
    expect(getOwnershipHint("reply_required")?.label).toBe("自分が返す");
  });
  it("actionable", () => {
    expect(isActionableCard(base)).toBe(true);
  });
  it("filter", () => {
    expect(matchesKanbanFilter(base, "react", [])).toBe(true);
    expect(matchesKanbanFilter(base, "", ["closed"])).toBe(false);
  });
  it("interview datetime", () => {
    expect(formatInterviewDatetime("2026-08-10T14:30:00.000Z")).toContain("8");
    expect(formatInterviewDatetime("2026-07-01")).toBe("7/1(水)");
  });
});
