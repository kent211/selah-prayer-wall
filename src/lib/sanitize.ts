/**
 * Sanitizes multi-line user text before storing or displaying.
 * Removes non-printable control characters (while preserving newlines),
 * normalizes CRLF to LF, collapses excessive blank lines, and trims ends.
 *
 * Note: React automatically escapes text nodes on render, so HTML tags are
 * always rendered as inert text rather than interpreted as markup.
 */
export function sanitizeText(value: string): string {
  return value
    .replace(/\r\n?/g, '\n')
    .replace(/[^\P{C}\n\t]/gu, '')
    .replace(/\t+/g, ' ')
    .replace(/[ ]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Sanitizes single-line fields such as a display name or nickname.
 */
export function sanitizeSingleLine(value: string): string {
  return value
    .replace(/\p{C}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalizes text solely for duplicate submission comparison.
 */
export function normalizeForDuplicateCheck(value: string): string {
  return sanitizeText(value).toLowerCase().replace(/\s+/g, ' ');
}
