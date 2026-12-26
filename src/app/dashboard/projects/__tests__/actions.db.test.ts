import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@libsql/client";
import {
  generateSQLiteDrizzleJson,
  generateSQLiteMigration,
} from "drizzle-kit/api";
import { eq, getTableName, is } from "drizzle-orm";
import { SQLiteTable, getTableConfig } from "drizzle-orm/sqlite-core";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";

vi.mock("@clerk/nextjs/server", () => ({
  auth: async () => ({ userId: "clerk-1" }),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

const dir = mkdtempSync(join(tmpdir(), "gmail-kanban-"));
const url = `file:${join(dir, "test.db")}`;

async function setup() {
  vi.stubEnv("TURSO_DATABASE_URL", url);
  const client = createClient({ url });
  const statements = await generateSQLiteMigration(
    await generateSQLiteDrizzleJson({}),
    await generateSQLiteDrizzleJson(schema)
  );
  for (const statement of statements) await client.execute(statement);
  client.close();

  const { db } = await import("@/db/client");
  await db.insert(schema.users).values([
    { id: "u1", clerkUserId: "clerk-1", email: "a@example.com", name: "a" },
    { id: "u2", clerkUserId: "clerk-2", email: "b@example.com", name: "b" },
  ]);
}

beforeAll(setup);
afterAll(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

async function load() {
  const { db } = await import("@/db/client");
  const actions = await import("../actions");
  return { db, ...actions };
}

const projectTables = (Object.values(schema) as unknown[])
  .filter((value): value is SQLiteTable => is(value, SQLiteTable))
  .filter((table) =>
    getTableConfig(table).columns.some((column) => column.name === "project_id")
  );

/** 案件を参照するすべての表に1行ずつ入れる。 */
async function seedChildren(projectId: string) {
  const { db } = await load();
  const own = { projectId, userId: "u1" };
  const prepId = randomUUID();
  const questionId = randomUUID();
  const id = randomUUID;
  await db.insert(schema.projectNotes).values({ id: id(), ...own, body: "n" });
  await db.insert(schema.interviewPreparations).values({ id: prepId, ...own });
  await db.insert(schema.interviewQuestions).values({
    id: questionId,
    preparationId: prepId,
    projectId,
    question: "q",
  });
  await db.insert(schema.interviewAnswers).values({ id: id(), questionId });
  await db.insert(schema.interviewReverseQuestions).values({
    id: id(),
    preparationId: prepId,
    projectId,
    question: "r",
  });
  await db.insert(schema.interviewNotes).values({ id: id(), ...own });
  await db
    .insert(schema.reminders)
    .values({ id: id(), ...own, reminderType: "reply", remindAt: "2026-01-01" });
  await db.insert(schema.calendarEvents).values({
    id: id(),
    ...own,
    title: "t",
    startAt: "2026-01-01",
    endAt: "2026-01-01",
  });
  await db.insert(schema.interviewResearchPacks).values({
    id: id(),
    ...own,
    pack: {} as typeof schema.interviewResearchPacks.$inferInsert.pack,
  });
  await db
    .insert(schema.interviewPracticeSessions)
    .values({ id: id(), ...own, messages: [] });
  await db
    .insert(schema.aiExtractionLogs)
    .values({ id: id(), ...own, taskType: "t" });
}

describe("deleteProject", () => {
  it("紐づく行をすべて消し、ほかの案件には触らない", async () => {
    const { db, createProject, deleteProject } = await load();
    const target = (await createProject({ title: "消す" })).projectId!;
    const other = (await createProject({ title: "残す" })).projectId!;
    await seedChildren(target);
    await seedChildren(other);

    expect(await deleteProject(target)).toEqual({ success: true });

    for (const table of projectTables) {
      const rows = (await db.select().from(table)) as { projectId: string }[];
      const ids = new Set(rows.map((row) => row.projectId));
      expect([...ids], getTableName(table)).toEqual([other]);
    }
    expect(await db.select().from(schema.interviewAnswers)).toHaveLength(1);
    expect(await db.select().from(schema.projects)).toHaveLength(1);
  });

  it("他人の案件は消せない", async () => {
    const { db, deleteProject } = await load();
    await db
      .insert(schema.projects)
      .values({ id: "theirs", userId: "u2", title: "他人" });

    expect((await deleteProject("theirs")).success).toBe(false);
    expect(
      await db
        .select()
        .from(schema.projects)
        .where(eq(schema.projects.id, "theirs"))
    ).toHaveLength(1);
  });
});

describe("updateProjectBasicInfo", () => {
  it("空の日付を未設定として保存し、不正なステータスは断る", async () => {
    const { db, createProject, updateProjectBasicInfo } = await load();
    const id = (await createProject({ title: "編集" })).projectId!;

    expect(
      (await updateProjectBasicInfo(id, { lastContactAt: "", reminderDate: "" }))
        .success
    ).toBe(true);
    expect(
      (await updateProjectBasicInfo(id, { status: "zzz" as never })).success
    ).toBe(false);

    const [row] = await db
      .select()
      .from(schema.projects)
      .where(eq(schema.projects.id, id));
    expect(row).toMatchObject({
      lastContactAt: null,
      reminderDate: null,
      status: "reply_required",
    });
  });
});
