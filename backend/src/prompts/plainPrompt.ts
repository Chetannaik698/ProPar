const framing = /^ {0,3}(?:#{1,6}[ \t]+)?(?:\*\*|__)?(?:improved|revised|final)[ \t]+prompt(?:\*\*|__)?[ \t]*(?::[ \t]*|$)/i;
const templateLabel = /^ {0,3}(?:#{1,6}[ \t]+)?(?:\d+[.)][ \t]+)?(?:\*\*|__)?(?:objective|goal|task|role|background|context|instructions|requirements|constraints|expected deliverables|deliverables|output format|success criteria|professional expectations)(?:\*\*|__)?[ \t]*:?[ \t]*$/i;
const genericPromptHeading = /^ {0,3}(?:#{1,6}[ \t]+)?(?:\*\*|__)?(?:task|context|requirements|deliverable|validation|response format|output format|objective|goal)(?:\*\*|__)?[ \t]*:?[ \t]*$/i;

function removeGenericPromptHeadings(lines: string[]): string[] {
  let insideFence = false;
  let previousWasListItem = false;
  const cleaned: string[] = [];
  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) {
      insideFence = !insideFence;
      cleaned.push(line);
      previousWasListItem = false;
      continue;
    }
    if (insideFence) {
      cleaned.push(line);
      continue;
    }
    if (genericPromptHeading.test(line) || /^ {0,3}#{1,6}[ \t]+/.test(line)) {
      previousWasListItem = false;
      continue;
    }

    const listItem = line.match(/^\s*[-*+]\s+(.+)$/);
    if (listItem) {
      let content = listItem[1]!.replace(/^\*\*([^*\n]+):\*\*\s*/, '').trim();
      content = content.replace(/\*\*([^*\n]+)\*\*/g, '$1').replace(/__([^_\n]+)__/g, '$1');
      if (previousWasListItem && cleaned.length > 0) cleaned[cleaned.length - 1] = `${cleaned[cleaned.length - 1]!.trimEnd()} ${content}`;
      else cleaned.push(content);
      previousWasListItem = true;
      continue;
    }

    previousWasListItem = false;
    cleaned.push(line.replace(/\*\*([^*\n]+)\*\*/g, '$1').replace(/__([^_\n]+)__/g, '$1'));
  }
  return cleaned;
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
