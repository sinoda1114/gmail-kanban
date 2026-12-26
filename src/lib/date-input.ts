import dayjs from "dayjs";

export type NormalizedInput =
  | { ok: true; value: string | null }
  | { ok: false };

export const INVALID_DATE_MESSAGE =
  "日付は 2026-07-01 の形式で入力してください";
export const INVALID_INTERVIEW_AT_MESSAGE =
  "面談日時は 2026-07-01 14:00 の形式で入力してください";

const DATE_TIME_RE =
  /^(\d{4})[-/.年]\s*(\d{1,2})[-/.月]\s*(\d{1,2})日?(?:[T\s]+(\d{1,2}):(\d{2})(?::\d{2})?)?$/;

function parse(raw: string): { date: string; time: string | null } | null {
  const match = DATE_TIME_RE.exec(raw.normalize("NFKC").trim());
  if (!match) return null;

  const [, year, month, day, hour, minute] = match;
  const date = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  // 2026-02-30 のような日付は繰り上がるので、戻した値と比べて弾く
  if (dayjs(date).format("YYYY-MM-DD") !== date) return null;
  if (hour === undefined) return { date, time: null };
  if (Number(hour) > 23 || Number(minute) > 59) return null;
  return { date, time: `${hour.padStart(2, "0")}:${minute}` };
}

export function normalizeDateInput(raw: string): NormalizedInput {
  if (!raw.trim()) return { ok: true, value: null };
  const parsed = parse(raw);
  return parsed ? { ok: true, value: parsed.date } : { ok: false };
}

/** 要対応一覧は先頭10文字を日付として比べるので、保存前に YYYY-MM-DD にそろえる。 */
export function normalizeInterviewAt(raw: string): NormalizedInput {
  if (!raw.trim()) return { ok: true, value: null };
  const parsed = parse(raw);
  if (!parsed) return { ok: false };
  return {
    ok: true,
    value: parsed.time ? `${parsed.date} ${parsed.time}` : parsed.date,
  };
}

export function hasInterviewTime(interviewAt: string): boolean {
  return /\d{1,2}:\d{2}/.test(interviewAt);
}
