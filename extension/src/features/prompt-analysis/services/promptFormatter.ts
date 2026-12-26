import { cleanPromptText } from '../../../../../backend/src/prompts/plainPrompt';
import type { PlatformId } from '../../../platform/adapters/types';

export interface FormattedPrompt {
  text: string;
}

export function formatImprovedPrompt(prompt = '', platform: PlatformId = 'chatgpt'): FormattedPrompt {
  return { text: cleanPromptText(prompt, platform) };
}
