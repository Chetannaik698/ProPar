import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { chatGptAdapter } from '../../../platform/chatgpt/adapter';
import { ClarificationView } from './ClarificationView';
import { ResultsView } from './ResultsView';

it('keeps skill names outside the improved draft and supports older responses', () => {
  const render = (skills?: string[]) => renderToStaticMarkup(
    <ResultsView
      analysis={{
        intent: 'Review', missingContext: [], hiddenAssumptions: [], suggestions: [],
        improvedPrompt: 'Check the deletion endpoint.', ...(skills && { skills }),
      }}
      platform={chatGptAdapter}
      onClose={vi.fn()}
    />,
  );
  const container = document.createElement('div');
  container.innerHTML = render(['Coding', 'Legal']);
  expect(container.querySelector('.results-intro')?.textContent).toContain('Reviewed with Coding and Legal');
  expect(container.querySelector('.tab-pane')?.textContent).toContain('Check the deletion endpoint.');
  expect(container.querySelector('.tab-pane')?.textContent).not.toContain('Reviewed with');
  expect(render()).not.toContain('Reviewed with');
  expect(render([])).not.toContain('Reviewed with');
});

it('sends the clarification question alongside the selected answer', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const onSubmit = vi.fn();
  const question = 'Which jurisdiction applies?';
  try {
    await act(async () => root.render(
      <ClarificationView
        questions={[{ question, id: 'q1', type: 'multiple-choice', options: ['India', 'France'] }]}
        onSubmit={onSubmit}
      />,
    ));
    await act(async () => container.querySelector<HTMLButtonElement>('.clarify-option')?.click());
    await act(async () => {
      container.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(onSubmit).toHaveBeenCalledWith([{ questionId: 'q1', question, answer: 'India' }]);
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
