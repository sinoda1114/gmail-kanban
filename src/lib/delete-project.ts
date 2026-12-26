import { eq, inArray } from "drizzle-orm";
import type { db } from "@/db/client";
import {
  aiExtractionLogs,
  calendarEvents,
  interviewAnswers,
  interviewNotes,
  interviewPreparations,
  interviewQuestions,
  interviewReverseQuestions,
  projectNotes,
  projectStatusHistory,
  projects,
  reminders,
} from "@/db/schema";

type Transaction = Parameters<Parameters<(typeof db)["transaction"]>[0]>[0];

/**
 * 案件に紐づく行を、参照している側から順に消す。
 * 面談対策と練習の表は外部キーの cascade で一緒に消える。
 */
export async function deleteProjectRows(tx: Transaction, projectId: string) {
  await tx.delete(interviewAnswers).where(
    inArray(
      interviewAnswers.questionId,
      tx
        .select({ id: interviewQuestions.id })
        .from(interviewQuestions)
        .where(eq(interviewQuestions.projectId, projectId))
    )
  );

  const childTables = [
    interviewQuestions,
    interviewReverseQuestions,
    interviewPreparations,
    interviewNotes,
    projectStatusHistory,
    projectNotes,
    reminders,
    calendarEvents,
    aiExtractionLogs,
  ];
  for (const table of childTables) {
    await tx.delete(table).where(eq(table.projectId, projectId));
  }

  await tx.delete(projects).where(eq(projects.id, projectId));
}
