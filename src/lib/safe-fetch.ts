/**
 * POST JSON with a single automatic retry when browsers (especially macOS Safari)
 * abort an idle pooled HTTP/2 connection with `TypeError: Load failed`.
 */
export async function postJsonWithRetry(
  url: string,
  payload: unknown
): Promise<{ res: Response; data: Record<string, unknown> | null }> {
  const init: RequestInit = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(payload),
  };

  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    await new Promise((r) => setTimeout(r, 120));
    res = await fetch(url, init);
  }

  const raw = await res.text();
  let data: Record<string, unknown> | null = null;
  try {
    data = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
  } catch {
    data = null;
  }

  return { res, data };
}
