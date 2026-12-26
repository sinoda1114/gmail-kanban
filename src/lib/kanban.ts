import type { Project } from "@/db/schema";
import { hasInterviewTime } from "@/lib/date-input";
import { isProjectStatus, type ProjectStatus } from "@/types/project";

/** 一覧で使う列だけ。メール本文 (sourceText) などの長い列は読み込まない。 */
export const KANBAN_PROJECT_COLUMNS = {
  id: true,
  title: true,
  status: true,
  agentCompany: true,
  agentPerson: true,
  techStack: true,
  nextAction: true,
  gmailUrl: true,
  lastContactAt: true,
  updatedAt: true,
} as const;

export type KanbanProject = Pick<Project, keyof typeof KANBAN_PROJECT_COLUMNS> & {
  interviewAt?: string | null;
};

/** 列そのものか、列の中のカードに落とされたときの移動先。 */
export function resolveDropStatus(
  overId: string,
  projects: Pick<Project, "id" | "status">[]
): ProjectStatus | null {
  if (isProjectStatus(overId)) return overId;
  const status = projects.find((project) => project.id === overId)?.status;
  return status && isProjectStatus(status) ? status : null;
}

export function daysSince(dateStr: string | null | undefined): number {
  if (!dateStr) return 0;
  const diff = Date.now() - new Date(dateStr).getTime();
  if (Number.isNaN(diff)) return 0;
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
}

export function getContactReferenceDate(
  project: Pick<Project, "lastContactAt" | "updatedAt">
): string {
  return project.lastContactAt || project.updatedAt;
}

export function formatElapsedDays(
  project: Pick<Project, "lastContactAt" | "updatedAt">
): string {
  const days = daysSince(getContactReferenceDate(project));
  if (days === 0) return "今日";
  return `${days}日経過`;
}

export type OwnershipHint = { label: string; color: string };

export function getOwnershipHint(status: string): OwnershipHint | null {
  if (status === "reply_required") return { label: "自分が返す", color: "red" };
  if (status === "waiting_reply") return { label: "相手待ち", color: "orange" };
  return null;
}

export function isStaleProject(
  project: Pick<Project, "status" | "lastContactAt" | "updatedAt">
): boolean {
  const elapsed = daysSince(getContactReferenceDate(project));
  switch (project.status) {
    case "reply_required": return elapsed >= 1;
    case "waiting_reply": return elapsed >= 3;
    case "waiting_result": return elapsed >= 5;
    case "on_hold": return elapsed >= 7;
    default: return false;
  }
}

export function isActionableCard(
  project: Pick<Project, "status" | "lastContactAt" | "updatedAt">
): boolean {
  return project.status === "reply_required" || isStaleProject(project);
}

export function formatInterviewDatetime(iso: string): string {
  if (!hasInterviewTime(iso)) {
    // 日付だけの値は UTC の0時と解釈されるので、時刻は出さず UTC の日付で表示する
    return new Date(iso).toLocaleDateString("ja-JP", {
      month: "numeric", day: "numeric", weekday: "short", timeZone: "UTC",
    });
  }
  return new Date(iso).toLocaleString("ja-JP", {
    month: "numeric", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit",
  });
}

export function matchesKanbanFilter(
  project: KanbanProject,
  searchText: string,
  statusFilters: ProjectStatus[]
): boolean {
  if (statusFilters.length > 0 && isProjectStatus(project.status) && !statusFilters.includes(project.status)) return false;
  if (statusFilters.length > 0 && !isProjectStatus(project.status)) return false;
  const query = searchText.trim().toLowerCase();
  if (!query) return true;
  const haystack = [project.title, project.agentCompany, project.agentPerson, project.techStack?.join(" ") ?? "", project.nextAction]
    .filter(Boolean).join(" ").toLowerCase();
  return haystack.includes(query);
}

export const COLLAPSED_STATUSES: ProjectStatus[] = ["closed", "on_hold"];
