/**
 * Parse a raw list of participant names pasted from WhatsApp or typed manually.
 * Supports:
 * - Newlines, commas, or semicolons
 * - Numbered WhatsApp lists: "1. Rodri", "2) Lucas", "10 - Fede", "1- Nico"
 * - Bullet lists: "- Juan", "• Pedro", "* Martín"
 * - Leading emojis / checkmarks: "✅ Sofi", "⚽ Tincho"
 * Deduplicates case-insensitively while preserving original order and capitalization.
 */
export function parseParticipantNames(raw: string): string[] {
  if (!raw.trim()) return [];

  // Also split inline numbered lists (e.g. when a single-line input turns newlines into spaces:
  // "1. Rodri 2. Lucas 3) Fede 4 - Nico")
  const expanded = raw.replace(
    /\s+(?=\d{1,3}\s*[.):\-–—]\s*\S)/g,
    '\n',
  );

  const tokens = expanded.split(/[\n,;]+/);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const token of tokens) {
    let name = token.trim();
    if (!name) continue;

    // Strip leading bullets, emojis, checkmarks and numbering prefixes repeatedly
    name = name
      .replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/gu, '')
      .replace(/^\d{1,3}\s*[.):\-–—]\s*/, '')
      .replace(/^[-•*·–—✓✔☑☐]+\s*/, '')
      .replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/gu, '')
      .replace(/\s*\(arquero\)\s*/i, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    // Remove trailing punctuation like stray dots or colons
    name = name.replace(/[:.,;]+$/, '').trim();

    if (!name) continue;

    const normalizedKey = name.toLocaleLowerCase('es-AR');
    if (seen.has(normalizedKey)) continue;

    seen.add(normalizedKey);
    result.push(name);
  }

  return result;
}
