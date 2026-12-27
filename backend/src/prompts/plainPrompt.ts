const framing = /^ {0,3}(?:#{1,6}[ \t]+)?(?:\*\*|__)?(?:improved|revised|final)[ \t]+prompt(?:\*\*|__)?[ \t]*(?::[ \t]*|$)/i;
const templateLabel = /^ {0,3}(?:#{1,6}[ \t]+)?(?:\d+[.)][ \t]+)?(?:\*\*|__)?(?:objective|goal|task|role|background|context|instructions|requirements|constraints|expected deliverables|deliverables|output format|success criteria|professional expectations)(?:\*\*|__)?[ \t]*:?[ \t]*$/i;
const genericPromptHeading = /^ {0,3}#{1,6}[ \t]+(?:\*\*|__)?(?:task|context|requirements|deliverable|validation|response format|output format|objective|goal)(?:\*\*|__)?[ \t]*:?[ \t]*$/i;

function removeGenericPromptHeadings(lines: string[]): string[] {
  let insideFence = false;
  return lines.filter((line) => {
    if (/^\s*(```|~~~)/.test(line)) {
      insideFence = !insideFence;
      return true;
    }
    return insideFence || !genericPromptHeading.test(line);
  });
}

export function cleanPromptText(value: string, platform: string): string {
  if (!['chatgpt', 'claude', 'gemini'].includes(platform)) return value;

  const normalized = value.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return '';

  const lines = normalized.split('\n');
  lines[0] = lines[0]!.replace(framing, '');
  const cleaned = removeGenericPromptHeadings(lines).join('\n').trim();
  if (!cleaned) return '';

  // Reject an empty template skeleton, while preserving intentional headings,
  // delimiters and XML structure in prompts that contain actual instructions.
  const nonemptyLines = cleaned.split('\n').map((line) => line.trim()).filter(Boolean);
  if (nonemptyLines.length > 0 && nonemptyLines.every((line) => templateLabel.test(line))) {
    return '';
  }

  return cleaned;
}
