/** 画面には固定の文を出し、原因はサーバーのログにだけ残す。 */
export function logAiFailure(taskType: string, error: unknown) {
  console.error(`${taskType} failed`, {
    taskType,
    message: error instanceof Error ? error.message : "unknown error",
  });
}
