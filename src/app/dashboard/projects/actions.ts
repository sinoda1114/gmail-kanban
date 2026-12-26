"use server";

import { db } from "@/db/client";
import { getAuthedUser, getOwnedProject } from "@/lib/current-user";
import { deleteProjectRows } from "@/lib/delete-project";
import { validateProjectInput } from "@/lib/project-input";
import { projects, projectStatusHistory, users } from "@/db/schema";
import { eq, count } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { randomUUID } from "crypto";
import {
  FREE_PROJECT_LIMIT_MESSAGE,
  canCreateProject,
  getUserBilling,
} from "@/lib/billing";
import { PLAN_LIMITS, effectiveBillingPlan } from "@/lib/billing-limits";
import type { ProjectStatus } from "@/types/project";

class ProjectLimitReachedError extends Error {
  constructor() {
    super(FREE_PROJECT_LIMIT_MESSAGE);
    this.name = "ProjectLimitReachedError";
  }
}

export type CreateProjectInput = {
  title: string;
  gmailUrl?: string;
  sourceText?: string;
  agentCompany?: string;
  agentPerson?: string;
  nextAction?: string;
  summary?: string;
  price?: string;
  workRate?: string;
  location?: string;
  remoteType?: string;
  techStack?: string[];
  startDateText?: string;
  contractPeriod?: string;
  status?: ProjectStatus;
};

export type UpdateProjectBasicInfoInput = {
  title?: string;
  agentCompany?: string;
  agentPerson?: string;
  status?: ProjectStatus;
  closeReason?: string;
  gmailUrl?: string;
  price?: string;
  workRate?: string;
  location?: string;
  remoteType?: string;
  techStack?: string[];
  startDateText?: string;
  contractPeriod?: string;
  nextAction?: string;
  reminderDate?: string;
  lastContactAt?: string;
  summary?: string;
  sourceText?: string;
};

export async function createProject(
  input: CreateProjectInput
): Promise<{ success: boolean; error?: string; projectId?: string }> {
  const user = await getAuthedUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const validation = validateProjectInput(input);
  if (!validation.ok) return { success: false, error: validation.error };

  if (!(await canCreateProject(user.id))) {
    return { success: false, error: FREE_PROJECT_LIMIT_MESSAGE };
  }

  const status: ProjectStatus = input.status ?? "reply_required";

  const id = randomUUID();
  const now = new Date().toISOString();
  const billing = await getUserBilling(user.id);
  const projectLimit =
    PLAN_LIMITS[effectiveBillingPlan(billing.plan, billing.status)].maxProjects;

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ updatedAt: now })
        .where(eq(users.id, user.id));

      if (projectLimit !== Infinity) {
        const [result] = await tx
          .select({ value: count() })
          .from(projects)
          .where(eq(projects.userId, user.id));
        if ((result?.value ?? 0) >= projectLimit) {
          throw new ProjectLimitReachedError();
        }
      }

      await tx.insert(projects).values({
        id,
        userId: user.id,
        title: input.title,
        status,
        gmailUrl: input.gmailUrl,
        sourceText: input.sourceText,
        agentCompany: input.agentCompany,
        agentPerson: input.agentPerson,
        nextAction: input.nextAction,
        summary: input.summary,
        price: input.price,
        workRate: input.workRate,
        location: input.location,
        remoteType: input.remoteType,
        techStack: input.techStack,
        startDateText: input.startDateText,
        contractPeriod: input.contractPeriod,
        createdAt: now,
        updatedAt: now,
      });

      await tx.insert(projectStatusHistory).values({
        id: randomUUID(),
        projectId: id,
        userId: user.id,
        fromStatus: null,
        toStatus: status,
        changedAt: now,
      });
    });
  } catch (error) {
    if (error instanceof ProjectLimitReachedError) {
      return { success: false, error: FREE_PROJECT_LIMIT_MESSAGE };
    }
    throw error;
  }

  revalidatePath("/dashboard");
  return { success: true, projectId: id };
}

export async function updateProjectBasicInfo(
  projectId: string,
  input: UpdateProjectBasicInfoInput
): Promise<{ success: boolean; error?: string }> {
  const user = await getAuthedUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const project = await getOwnedProject(projectId, user.id);
  if (!project) return { success: false, error: "Project not found" };

  const validation = validateProjectInput(input, project);
  if (!validation.ok) return { success: false, error: validation.error };

  const now = new Date().toISOString();
  const statusChanged =
    input.status !== undefined && input.status !== project.status;

  await db.transaction(async (tx) => {
    // drizzle は undefined の項目を更新しないので、渡されていない項目はそのまま残る
    await tx
      .update(projects)
      .set({
        title: input.title,
        agentCompany: input.agentCompany,
        agentPerson: input.agentPerson,
        status: input.status,
        closeReason: input.closeReason,
        gmailUrl: input.gmailUrl,
        price: input.price,
        workRate: input.workRate,
        location: input.location,
        remoteType: input.remoteType,
        techStack: input.techStack,
        startDateText: input.startDateText,
        contractPeriod: input.contractPeriod,
        nextAction: input.nextAction,
        summary: input.summary,
        sourceText: input.sourceText,
        ...validation.dates,
        updatedAt: now,
      })
      .where(eq(projects.id, projectId));

    if (statusChanged) {
      await tx.insert(projectStatusHistory).values({
        id: randomUUID(),
        projectId,
        userId: user.id,
        fromStatus: project.status,
        toStatus: input.status!,
        changedAt: now,
      });
    }
  });

  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/projects/${projectId}`);
  return { success: true };
}

export async function deleteProject(
  projectId: string
): Promise<{ success: boolean; error?: string }> {
  const user = await getAuthedUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const project = await getOwnedProject(projectId, user.id);
  if (!project) return { success: false, error: "Project not found" };

  await db.transaction((tx) => deleteProjectRows(tx, projectId));

  revalidatePath("/dashboard");
  return { success: true };
}
