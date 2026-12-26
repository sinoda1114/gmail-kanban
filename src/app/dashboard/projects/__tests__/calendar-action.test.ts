import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { updateSet } = vi.hoisted(() => ({
  updateSet: vi.fn(() => ({ where: async () => undefined })),
}));
const prep = { interviewAt: "2026-07-01 14:00" };

vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/lib/current-user", () => ({
  getAuthedUser: async () => ({ id: "u1", clerkUserId: "c1" }),
  getOwnedProject: async () => ({ id: "p1", title: "案件" }),
}));
vi.mock("@/lib/clerk-google-oauth", () => ({
  getGoogleOAuthStatus: async () => ({ connected: true, accessToken: "token" }),
}));
vi.mock("@/db/client", () => ({
  db: {
    query: {
      interviewPreparations: { findFirst: async () => prep },
      calendarEvents: { findFirst: async () => ({ id: "e", googleEventId: "g1" }) },
    },
    update: () => ({ set: updateSet }),
  },
}));

import { createCalendarEvent } from "../calendar-action";

const fetchMock = vi.fn();
const methods = () => fetchMock.mock.calls.map(([, init]) => init.method);
const event = (status = "confirmed") =>
  Response.json({ id: "g2", htmlLink: "https://example.com/e", status });

beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  prep.interviewAt = "2026-07-01 14:00";
});

describe("createCalendarEvent", () => {
  it("更新が一時的に失敗したら、予定を新しく作らない", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));
    expect((await createCalendarEvent("p1")).success).toBe(false);
    expect(methods()).toEqual(["PATCH"]);
  });

  it.each([
    ["404", () => new Response(null, { status: 404 })],
    ["取り消し済み", () => event("cancelled")],
  ])("予定が消えていたら (%s) 作り直す", async (_, response) => {
    fetchMock.mockResolvedValueOnce(response()).mockResolvedValueOnce(event());
    expect((await createCalendarEvent("p1")).success).toBe(true);
    expect(methods()).toEqual(["PATCH", "POST"]);
    expect(updateSet).toHaveBeenLastCalledWith(
      expect.objectContaining({ googleEventId: "g2" })
    );
  });

  it("時刻の無い面談日時では登録しない", async () => {
    prep.interviewAt = "2026-07-01";
    expect((await createCalendarEvent("p1")).success).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
