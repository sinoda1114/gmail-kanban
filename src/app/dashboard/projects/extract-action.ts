"use server";

import { generateObject } from "ai";
import { google } from "@ai-sdk/google";
import { db } from "@/db/client";
import { getAuthedUser } from "@/lib/current-user";
import { aiExtractionLogs } from "@/db/schema";
import { randomUUID } from "crypto";
import {
  MAX_SOURCE_TEXT_LENGTH,
  SOURCE_TEXT_TOO_LONG_MESSAGE,
} from "@/lib/project-input";
import { logAiFailure } from "@/lib/log-ai-failure";
import { GEMINI_MODEL_ID } from "@/lib/ai-model";
import { ProjectExtractionSchema, type ProjectExtraction } from "@/types/ai";

export async function extractProjectFromText(
  sourceText: string
): Promise<{ success: boolean; data?: ProjectExtraction; error?: string }> {
  const user = await getAuthedUser();
  if (!user) return { success: false, error: "Unauthorized" };

  if (!sourceText.trim()) {
    return { success: false, error: "テキストを入力してください" };
  }
  if (sourceText.length > MAX_SOURCE_TEXT_LENGTH) {
    return { success: false, error: SOURCE_TEXT_TOO_LONG_MESSAGE };
  }

  const modelId = GEMINI_MODEL_ID;

  try {
    const { object } = await generateObject({
      model: google(modelId),
      schema: ProjectExtractionSchema,
      prompt: `
フリーランスエージェントからのメール本文を読み、案件情報を構造化して抽出してください。

メール本文:
${sourceText}

抽出ガイドライン:
- title: 案件タイトルを簡潔に。不明な場合は「エージェントからの案件」形式で
- remoteType: full_remote（フルリモート）/ partial_remote（一部リモート）/ on_site（常駐）
- suggestedStatus: 返信が必要なら reply_required、面談調整中なら interview_scheduling
- concerns: 条件が不明な点や確認が必要な事項をリストアップ
      `.trim(),
    });

    await db.insert(aiExtractionLogs).values({
      id: randomUUID(),
      userId: user.id,
      inputText: sourceText,
      outputJson: object,
      taskType: "project_extraction",
      model: modelId,
      createdAt: new Date().toISOString(),
    });

    return { success: true, data: object };
  } catch (error) {
    logAiFailure("project_extraction", error);
    return { success: false, error: "AI処理に失敗しました" };
  }
}
