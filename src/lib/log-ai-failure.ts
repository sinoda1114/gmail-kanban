/** 画面には固定の文を出し、原因はサーバーのログにだけ残す。 */
export function logAiFailure(
  taskType: string,
  error: unknown,
  context: { projectId?: string; questionId?: string } = {}
) {
  console.error(`${taskType} failed`, {
    ...context,
    taskType,
    message: error instanceof Error ? error.message : "unknown error",
  });
}
