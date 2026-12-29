export type JsonResult = { ok: true; value: unknown } | { ok: false; message: string };

/** Parses JSON and says on which line and column it breaks. */
export function readJson(text: string): JsonResult {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (error) {
    let message = (error as Error).message;
    const at = /position (\d+)/.exec(message);
    if (at && !/line \d+/.test(message)) {
      const before = text.slice(0, Number(at[1])).split('\n');
      message += ` (line ${before.length}, column ${before[before.length - 1].length + 1})`;
    }
    return { ok: false, message };
  }
}
