import { isProjectStatus } from "@/types/project";
import { INVALID_DATE_MESSAGE, normalizeDateInput } from "@/lib/date-input";

const MAX_SOURCE_TEXT_LENGTH = 100_000;

/** AI に渡す本文を調べ、問題があればエラー文を返す。 */
export function validateSourceText(text: string): string | null {
  if (!text.trim()) return "テキストを入力してください";
  if (text.length > MAX_SOURCE_TEXT_LENGTH) {
    return `本文が長すぎます（${MAX_SOURCE_TEXT_LENGTH.toLocaleString("ja-JP")}文字以内）`;
  }
  return null;
}

/** スレッド ID だけの入力は通す。thread-f:123 は URL の形に見えるので先に除く。 */
function hasUnsafeScheme(value: string): boolean {
  if (/^thread-f:\d+$/i.test(value.trim())) return false;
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

const DATE_LABELS = {
  reminderDate: "リマインド日",
  lastContactAt: "最終連絡日",
} as const;

/**
 * 日付は空文字を null に直して返す。空文字のままだと経過日数が計算できない。
 * 保存済みの値から変わっていない日付は、書式が古くても編集を止めない。
 */
export function validateProjectInput(
  input: ProjectInput,
  current: NormalizedDates = {}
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
    if (raw === undefined || (raw && raw === current[key])) continue;
    const normalized = normalizeDateInput(raw);
    if (!normalized.ok) {
      return { ok: false, error: `${DATE_LABELS[key]}: ${INVALID_DATE_MESSAGE}` };
    }
    dates[key] = normalized.value;
  }
  return { ok: true, dates };
}
