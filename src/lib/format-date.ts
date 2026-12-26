const TIME_ZONE = "Asia/Tokyo";

/** サーバー (UTC) とブラウザで表示がずれないように、日本時間で固定する。 */
export function formatJstDateTime(iso: string): string {
  return new Date(iso).toLocaleString("ja-JP", { timeZone: TIME_ZONE });
}

export function formatJstDate(iso: string): string {
  return new Date(iso).toLocaleDateString("ja-JP", { timeZone: TIME_ZONE });
}
