type GmailHeader = { name?: string; value?: string };
type GmailBody = { data?: string; size?: number };
type GmailPart = {
  mimeType?: string;
  filename?: string;
  body?: GmailBody;
  parts?: GmailPart[];
  headers?: GmailHeader[];
};

export type GmailMessageResource = {
  id?: string;
  threadId?: string;
  snippet?: string;
  internalDate?: string;
  payload?: GmailPart;
};

export type GmailThreadResource = {
  id?: string;
  messages?: GmailMessageResource[];
};

const MAX_HTML_STRIP_LENGTH = 500_000;
const MAX_BROKEN_CHAR_RATIO = 0.1;

function fromCodePoint(code: number): string {
  return code <= 0x10ffff ? String.fromCodePoint(code) : "\uFFFD";
}

function decodeBase64Url(data: string): string {
  if (!data) return "";
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(data)) return "";
  try {
    const normalized = data.replace(/-/g, "+").replace(/_/g, "/");
    const pad =
      normalized.length % 4 === 0
        ? ""
        : "=".repeat(4 - (normalized.length % 4));
    const decoded = Buffer.from(normalized + pad, "base64").toString("utf8");
    // 少しの文字化けなら読めるので残し、UTF-8 でない本文だけを捨てる
    const broken = decoded.split("\uFFFD").length - 1;
    return broken > decoded.length * MAX_BROKEN_CHAR_RATIO ? "" : decoded;
  } catch {
    return "";
  }
}

function headerValue(
  headers: GmailHeader[] | undefined,
  name: string
): string {
  const found = headers?.find(
    (h) => h.name?.toLowerCase() === name.toLowerCase()
  );
  return found?.value?.trim() ?? "";
}

function collectParts(part: GmailPart | undefined, out: GmailPart[]): void {
  if (!part) return;
  out.push(part);
  for (const child of part.parts ?? []) {
    collectParts(child, out);
  }
}

function stripHtml(html: string): string {
  if (!html) return "";
  const input =
    html.length > MAX_HTML_STRIP_LENGTH
      ? html.slice(0, MAX_HTML_STRIP_LENGTH)
      : html;

  try {
    return input
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&apos;/gi, "'")
      .replace(/&#(\d+);/g, (_, code: string) => fromCodePoint(Number(code)))
      .replace(/&#x([0-9a-f]+);/gi, (_, code: string) =>
        fromCodePoint(parseInt(code, 16))
      )
      .replace(/&amp;/gi, "&")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/[ \t]+\n/g, "\n")
      .trim();
  } catch {
    return input.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  }
}

/** 種類が書かれていない1部だけのメール。HTML のタグは本文に出さない。 */
function unlabeledText(payload: GmailPart | undefined): string {
  if (!payload?.body?.data || payload.mimeType === "text/html") return "";
  return decodeBase64Url(payload.body.data).trim();
}

export function extractTextFromGmailMessage(message: GmailMessageResource): {
  subject: string;
  from: string;
  date: string;
  body: string;
} {
  const headers = message.payload?.headers;
  const subject = headerValue(headers, "Subject");
  const from = headerValue(headers, "From");
  const date =
    headerValue(headers, "Date") ||
    (message.internalDate
      ? new Date(Number(message.internalDate)).toISOString()
      : "");

  const parts: GmailPart[] = [];
  collectParts(message.payload, parts);

  const partText = (mimeType: string): string => {
    const part = parts.find(
      (p) => p.mimeType === mimeType && p.body?.data && !p.filename
    );
    return decodeBase64Url(part?.body?.data ?? "");
  };

  const body =
    partText("text/plain").trim() ||
    stripHtml(partText("text/html")) ||
    unlabeledText(message.payload) ||
    (message.snippet ?? "").trim();
  return { subject, from, date, body };
}

export function formatFetchedMail(input: {
  subject: string;
  from: string;
  date?: string;
  body: string;
}): string {
  const lines = [
    input.subject ? `件名: ${input.subject}` : null,
    input.from ? `From: ${input.from}` : null,
    input.date ? `Date: ${input.date}` : null,
    "",
    input.body,
  ].filter((line) => line !== null);
  return lines.join("\n").trim();
}

export function formatGmailThreadText(
  messages: GmailMessageResource[]
): string {
  if (messages.length === 0) return "";

  const sorted = [...messages].sort((a, b) => {
    const aTime = Number(a.internalDate ?? 0);
    const bTime = Number(b.internalDate ?? 0);
    return aTime - bTime;
  });

  const blocks = sorted.map((message, index) => {
    const extracted = extractTextFromGmailMessage(message);
    const header =
      sorted.length > 1
        ? `--- メール ${index + 1}/${sorted.length} ---`
        : null;
    const formatted = formatFetchedMail(extracted);
    return header ? `${header}\n${formatted}` : formatted;
  });

  return blocks.join("\n\n").trim();
}
