// Calls the internal OCR service (apps/ocr). The service only reads: it returns fields, never decides what is saved.
// A failure is a normal outcome (service down, timeout, unreadable image), so it comes back as a value, not an exception.
import { scanResultSchema, type ScanResult } from "./schema";

export type OcrOutcome =
  | { ok: true; result: ScanResult; phash: string | null; elapsedMs: number }
  | { ok: false; reason: "unavailable" | "timeout" | "unreadable_image" | "bad_output"; elapsedMs: number };

export const OCR_TIMEOUT_MS = 70_000; // the service gives up at 60 s (docs/03 section 5)

type Options = { url?: string; token?: string; fetchImpl?: typeof fetch; timeoutMs?: number };

export async function runOcr(bytes: Uint8Array, mime: string, options: Options = {}): Promise<OcrOutcome> {
  const base = (options.url ?? process.env.OCR_URL ?? "http://localhost:8001").replace(/\/$/, "");
  const token = options.token ?? process.env.OCR_INTERNAL_TOKEN;
  const doFetch = options.fetchImpl ?? fetch;
  const started = Date.now();
  const elapsed = () => Date.now() - started;

  const body = new FormData();
  body.append("image", new Blob([bytes as BlobPart], { type: mime }), "scan");

  let response: Response;
  try {
    response = await doFetch(`${base}/scan`, {
      method: "POST",
      body,
      headers: token ? { "X-Internal-Token": token } : undefined,
      signal: AbortSignal.timeout(options.timeoutMs ?? OCR_TIMEOUT_MS),
    });
  } catch (e) {
    const timedOut = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    return { ok: false, reason: timedOut ? "timeout" : "unavailable", elapsedMs: elapsed() };
  }

  if (response.status === 504) return { ok: false, reason: "timeout", elapsedMs: elapsed() };
  if (response.status === 422) return { ok: false, reason: "unreadable_image", elapsedMs: elapsed() };
  if (!response.ok) return { ok: false, reason: "unavailable", elapsedMs: elapsed() };

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    return { ok: false, reason: "bad_output", elapsedMs: elapsed() };
  }
  const parsed = scanResultSchema.safeParse(json);
  if (!parsed.success) return { ok: false, reason: "bad_output", elapsedMs: elapsed() };

  const phash = response.headers.get("X-Image-Phash");
  return { ok: true, result: parsed.data, phash: phash && /^[0-9a-f]{16}$/i.test(phash) ? phash.toLowerCase() : null, elapsedMs: elapsed() };
}

export const OCR_FAILURE_MESSAGES: Record<Extract<OcrOutcome, { ok: false }>["reason"], string> = {
  unavailable: "Layanan baca gambar sedang tidak aktif. Isi manual, gambarnya tetap terlampir.",
  timeout: "Membaca gambar terlalu lama. Isi manual, gambarnya tetap terlampir.",
  unreadable_image: "Gambar tidak bisa dibaca. Isi manual atau coba foto ulang.",
  bad_output: "Hasil bacaan tidak bisa dipakai. Isi manual, gambarnya tetap terlampir.",
};
