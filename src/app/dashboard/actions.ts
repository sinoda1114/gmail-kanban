"use server";

import { db } from "@/db/client";
import { getAuthedUser, getOwnedProject } from "@/lib/current-user";
import { projects, projectStatusHistory } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { randomUUID } from "crypto";
import { isProjectStatus, type ProjectStatus } from "@/types/project";

export async function updateProjectStatus(
  projectId: string,
  newStatus: ProjectStatus
): Promise<{ success: boolean; error?: string }> {
  const user = await getAuthedUser();
  if (!user) return { success: false, error: "Unauthorized" };
  if (!isProjectStatus(newStatus)) {
    return { success: false, error: "無効なステータスです" };
  }

  const project = await getOwnedProject(projectId, user.id);
  if (!project) return { success: false, error: "Project not found" };

  const now = new Date().toISOString();

  await db.transaction(async (tx) => {
    await tx
      .update(projects)
      .set({ status: newStatus, updatedAt: now })
      .where(eq(projects.id, projectId));

    await tx.insert(projectStatusHistory).values({
      id: randomUUID(),
      projectId,
      userId: user.id,
      fromStatus: project.status,
      toStatus: newStatus,
      changedAt: now,
    });
  });

  revalidatePath("/dashboard");
  return { success: true };
}
