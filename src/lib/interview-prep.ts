export type InterviewPrepSnapshot = {
  projectId: string;
  interviewAt: string | null;
  updatedAt: string;
};

function isBetterPrep(
  candidate: Pick<InterviewPrepSnapshot, "interviewAt" | "updatedAt">,
  current: Pick<InterviewPrepSnapshot, "interviewAt" | "updatedAt">
): boolean {
  const candidateHasDate = Boolean(candidate.interviewAt);
  const currentHasDate = Boolean(current.interviewAt);

  if (candidateHasDate && !currentHasDate) return true;
  if (!candidateHasDate && currentHasDate) return false;

  if (candidateHasDate && currentHasDate) {
    return candidate.interviewAt! > current.interviewAt!;
  }

  return candidate.updatedAt > current.updatedAt;
}

export function pickBestInterviewAtByProject(
  preps: InterviewPrepSnapshot[]
): Map<string, string | null> {
  const bestByProject = new Map<string, InterviewPrepSnapshot>();

  for (const prep of preps) {
    const existing = bestByProject.get(prep.projectId);
    if (!existing || isBetterPrep(prep, existing)) {
      bestByProject.set(prep.projectId, prep);
    }
  }

  return new Map(
    [...bestByProject.entries()].map(([projectId, prep]) => [
      projectId,
      prep.interviewAt,
    ])
  );
}

export const OVERWRITE_ANSWERS_MESSAGE =
  "想定質問を作り直すと、入力済みの「自分の回答」は消えます。作り直しますか？";

export function hasUserAnswers(
  questions: { answer: { userAnswer: string | null } | null }[]
): boolean {
  return questions.some((q) => Boolean(q.answer?.userAnswer?.trim()));
}
