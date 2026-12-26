// Shared by the API and the extension so older reviews also paste cleanly.
// Match only known template labels at the start of a line, never arbitrary titles.
const sectionNames = [
  'objective', 'goal', 'task', 'role', 'background', 'context', 'instructions',
  'requirements', 'constraints', 'expected deliverables', 'deliverables',
  'output format', 'success criteria', 'professional expectations',
];
const labels = [...sectionNames, 'improved prompt', 'revised prompt', 'final prompt'].join('|');
const tags = [...sectionNames, 'input', 'examples'].join('|').replaceAll(' ', '_');
const labelStart = /^ {0,3}(?:#{1,6}[ \t]+)?(?:\d+[.)][ \t]+)?(?:\*\*|__|\[)?/;
const labelEnd = /(?:[:：](?:\*\*|__|\])?|(?:\*\*|__|\])?(?:[:：]|[ \t]*$))[ \t]*/;
const label = new RegExp(`${labelStart.source}(?:${labels})${labelEnd.source}`, 'i');

function unwrapSections(text: string): string {
  // Older Claude reviews use a sequence of XML blocks. Only consume complete
  // leading pairs, leaving markup inside prose and source examples alone.
  const section = new RegExp(String.raw`<(${tags})>([\s\S]*?)<\/\1>\s*`, 'iy');
  const parts: string[] = [];
  let offset = 0;
  let match = section.exec(text);
  while (match !== null) {
    parts.push((match[2] ?? '').trim());
    offset = section.lastIndex;
    match = section.exec(text);
  }
  return [...parts, text.slice(offset)].filter(Boolean).join('\n\n');
}

export function cleanPromptText(value: string, platform: string): string {
  if (!['chatgpt', 'claude', 'gemini'].includes(platform)) return value;

  const lines = unwrapSections(value.replace(/\r\n?/g, '\n').trim()).split('\n');
  const result: string[] = [];
  let fence = '';
  for (const line of lines) {
    const marker = line.trimStart().match(/^(`{3,}|~{3,})/)?.[0];
    if (fence !== '') {
      result.push(line);
      if (marker?.startsWith(fence) === true && line.trim() === marker) fence = '';
    } else if (marker !== undefined) {
      fence = marker;
      result.push(line);
    } else {
      const content = line.replace(label, '');
      if (content !== '' || line === '') result.push(content);
    }
  }
  return result.join('\n').trim();
}
