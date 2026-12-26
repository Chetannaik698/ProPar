import { describe, expect, it } from 'vitest';
import { formatImprovedPrompt } from './promptFormatter';

describe('formatImprovedPrompt', () => {
  it('removes only the outer improved-prompt label and preserves useful structure', () => {
    const draft = '## Improved prompt\n1. Objective\nBuild a shop.\n\n## Requirements\n- React\n- Stripe\n\n**Constraints:** Stay under $500.\n**Output Format**: Show a table.';
    expect(formatImprovedPrompt(draft).text).toBe('1. Objective\nBuild a shop.\n\n## Requirements\n- React\n- Stripe\n\n**Constraints:** Stay under $500.\n**Output Format**: Show a table.');
  });

  it('preserves Claude XML boundaries when they are part of the prompt', () => {
    const draft = '<task>Write Python exercises.</task><constraints>\nKeep them beginner friendly.\n</constraints>\n<output_format>Give a solution for each.</output_format>';
    expect(formatImprovedPrompt(draft, 'claude').text).toBe(draft);
  });

  it('preserves short requests, terms, quotes and numbered steps exactly', () => {
    const draft = 'Explain Objective-C\nContext matters here. Keep "Constraints: none" verbatim.\n3. Explain <task> tags.\n4. Keep <input type="text">.';
    expect(formatImprovedPrompt(draft).text).toBe(draft);
  });

  it('keeps headings and XML inside source material, including indentation', () => {
    const code = 'Review this example.\n```text\nObjective:\n  <task>Write a summary.</task>\n\n\nConstraints: none\n```\n~~~html\n<input>\n~~~';
    expect(formatImprovedPrompt('## Objective\n' + code, 'gemini').text).toBe('## Objective\n' + code);
  });

  it.each(['gmail', 'linkedin'] as const)('keeps the %s communication format', (platform) => {
    const text = '[SUBJECT] Design review\n[BODY] Team update\nObjective: Ship by Friday.';
    expect(formatImprovedPrompt(text, platform).text).toBe(text);
  });

  it('does not offer an empty template as a usable prompt', () => {
    expect(formatImprovedPrompt('Objective\n\nConstraints\nOutput Format').text).toBe('');
  });
});
