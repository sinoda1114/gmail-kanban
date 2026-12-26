"use server";

import {
  INVALID_INTERVIEW_AT_MESSAGE,
  hasInterviewTime,
  normalizeInterviewAt,
} from "@/lib/date-input";
import { getGoogleOAuthStatus } from "@/lib/clerk-google-oauth";
import { db } from "@/db/client";
import { getAuthedUser, getOwnedProject } from "@/lib/current-user";
import {
  interviewPreparations,
  calendarEvents,
} from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { randomUUID } from "crypto";
import dayjs from "dayjs";

type CalendarResult =
  | { success: true; calendarUrl: string }
  | { success: false; error: string };

type GoogleCalendarEventResponse = {
  id: string;
  htmlLink: string;
  status?: string;
};

type CalendarCallResult =
  | { kind: "ok"; event: GoogleCalendarEventResponse }
  | { kind: "gone" }
  | { kind: "failed" };

async function callGoogleCalendarApi(
  accessToken: string,
  method: "POST" | "PATCH",
  eventId: string | undefined,
  body: object
): Promise<CalendarCallResult> {
  const baseUrl =
    "https://www.googleapis.com/calendar/v3/calendars/primary/events";
  const url = method === "PATCH" && eventId ? `${baseUrl}/${eventId}` : baseUrl;

  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (res.status === 404 || res.status === 410) return { kind: "gone" };
  if (!res.ok) return { kind: "failed" };
  const event = (await res.json()) as GoogleCalendarEventResponse;
  return event.status === "cancelled" ? { kind: "gone" } : { kind: "ok", event };
}

export async function createCalendarEvent(
  projectId: string
): Promise<CalendarResult> {
  const user = await getAuthedUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const project = await getOwnedProject(projectId, user.id);
  if (!project) return { success: false, error: "Project not found" };

  const prep = await db.query.interviewPreparations.findFirst({
    where: and(
      eq(interviewPreparations.projectId, projectId),
      eq(interviewPreparations.userId, user.id)
    ),
  });

  if (!prep?.interviewAt) {
    return { success: false, error: "面談日時が設定されていません" };
  }
  const interviewAt = normalizeInterviewAt(prep.interviewAt);
  if (!interviewAt.ok || !interviewAt.value || !hasInterviewTime(interviewAt.value)) {
    return { success: false, error: INVALID_INTERVIEW_AT_MESSAGE };
  }

  const googleStatus = await getGoogleOAuthStatus(user.clerkUserId);
  if (!googleStatus.connected) {
    return { success: false, error: googleStatus.message };
  }

  const accessToken = googleStatus.accessToken;

  // Z サフィックスを付けず timeZone フィールドで Asia/Tokyo を適用する形式に統一
  const startAt = dayjs(interviewAt.value).format("YYYY-MM-DDTHH:mm:ss");
  const endAt = dayjs(interviewAt.value).add(1, "hour").format("YYYY-MM-DDTHH:mm:ss");

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const eventTitle = `面談: ${project.title}`;
  const eventBody = {
    summary: eventTitle,
    description: `${siteUrl}/dashboard/projects/${projectId}`,
    start: { dateTime: startAt, timeZone: "Asia/Tokyo" },
    end: { dateTime: endAt, timeZone: "Asia/Tokyo" },
    reminders: { useDefault: true },
  };

  const existing = await db.query.calendarEvents.findFirst({
    where: and(
      eq(calendarEvents.projectId, projectId),
      eq(calendarEvents.userId, user.id)
    ),
  });

  let result: CalendarCallResult = { kind: "gone" };
  try {
    if (existing?.googleEventId) {
      result = await callGoogleCalendarApi(
        accessToken,
        "PATCH",
        existing.googleEventId,
        eventBody
      );
    }
    // 一時的な失敗でも POST すると予定が二重になるので、予定が無いときだけ作る
    if (result.kind === "gone") {
      result = await callGoogleCalendarApi(
        accessToken,
        "POST",
        undefined,
        eventBody
      );
    }
  } catch {
    return { success: false, error: "カレンダー登録中にエラーが発生しました" };
  }

  if (result.kind !== "ok" || !result.event.htmlLink) {
    return { success: false, error: "Google カレンダーへの登録に失敗しました" };
  }
  const { event } = result;

  try {
    if (existing) {
      await db
        .update(calendarEvents)
        .set({
          googleEventId: event.id,
          calendarUrl: event.htmlLink,
          title: eventTitle,
          startAt,
          endAt,
        })
        .where(eq(calendarEvents.id, existing.id));
    } else {
      await db.insert(calendarEvents).values({
        id: randomUUID(),
        projectId,
        userId: user.id,
        googleEventId: event.id,
        calendarUrl: event.htmlLink,
        title: eventTitle,
        startAt,
        endAt,
        createdAt: new Date().toISOString(),
      });
    }
  } catch {
    return { success: false, error: "カレンダー情報の保存中にエラーが発生しました" };
  }

  revalidatePath(`/dashboard/projects/${projectId}`);
  return { success: true, calendarUrl: event.htmlLink };
}
