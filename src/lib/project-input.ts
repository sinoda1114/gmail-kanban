import { isProjectStatus } from "@/types/project";
import { INVALID_DATE_MESSAGE, normalizeDateInput } from "@/lib/date-input";

export const MAX_SOURCE_TEXT_LENGTH = 100_000;
export const SOURCE_TEXT_TOO_LONG_MESSAGE = `本文が長すぎます（${MAX_SOURCE_TEXT_LENGTH.toLocaleString("ja-JP")}文字以内）`;

/** スレッド ID だけの入力は URL として解釈できないので通す。 */
function hasUnsafeScheme(value: string): boolean {
  try {
    return !["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

type ProjectInput = {
  title?: string;
  status?: string;
  gmailUrl?: string;
  reminderDate?: string;
  lastContactAt?: string;
};

type NormalizedDates = {
  reminderDate?: string | null;
  lastContactAt?: string | null;
};

/** 日付は空文字を null に直して返す。空文字のままだと経過日数が計算できない。 */
export function validateProjectInput(
  input: ProjectInput
): { ok: true; dates: NormalizedDates } | { ok: false; error: string } {
  if (input.title !== undefined && !input.title.trim()) {
    return { ok: false, error: "タイトルは必須です" };
  }
  if (input.status !== undefined && !isProjectStatus(input.status)) {
    return { ok: false, error: "無効なステータスです" };
  }
  if (input.gmailUrl !== undefined && hasUnsafeScheme(input.gmailUrl)) {
    return {
      ok: false,
      error: "Gmail URL は http または https の URL を入力してください",
    };
  }

  const dates: NormalizedDates = {};
  for (const key of ["reminderDate", "lastContactAt"] as const) {
    const raw = input[key];
    if (raw === undefined) continue;
    const normalized = normalizeDateInput(raw);
    if (!normalized.ok) return { ok: false, error: INVALID_DATE_MESSAGE };
    dates[key] = normalized.value;
  }
  return { ok: true, dates };
}
