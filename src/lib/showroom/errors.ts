export type ShowroomErrorCode =
  | "ITEM_NOT_FOUND"
  | "UNAVAILABLE"
  | "INSUFFICIENT_QTY"
  | "SESSION_EXPIRED"
  | "VALIDATION_ERROR";

const KNOWN_CODES: ShowroomErrorCode[] = [
  "ITEM_NOT_FOUND",
  "UNAVAILABLE",
  "INSUFFICIENT_QTY",
  "SESSION_EXPIRED",
  "VALIDATION_ERROR",
];

export function parseShowroomErrorCode(error: unknown): ShowroomErrorCode | null {
  if (!error || typeof error !== "object") return null;
  const message =
    typeof (error as { message?: unknown }).message === "string"
      ? (error as { message: string }).message
      : "";

  for (const code of KNOWN_CODES) {
    if (message.includes(code)) return code;
  }

  return null;
}

export function showroomErrorStatus(code: ShowroomErrorCode): number {
  switch (code) {
    case "ITEM_NOT_FOUND":
      return 404;
    case "UNAVAILABLE":
    case "INSUFFICIENT_QTY":
      return 409;
    case "SESSION_EXPIRED":
      return 410;
    case "VALIDATION_ERROR":
    default:
      return 400;
  }
}

export function showroomErrorPayload(error: unknown) {
  const code = parseShowroomErrorCode(error) ?? "VALIDATION_ERROR";
  const detail =
    typeof (error as { details?: unknown } | null)?.details === "string"
      ? ((error as { details: string }).details || null)
      : null;

  return {
    code,
    detail,
  };
}
