import { styleGuidance, type StyleState } from './style.service.js';
import { isProduction } from '../config/env.js';
import { PROPAR_SYSTEM_PROMPT } from '../prompts/propaar.system.js';
import { cleanPromptText } from '../prompts/plainPrompt.js';
import { aiAnalysisSchema, type AiAnalysis } from '../schemas/ai-response.schema.js';
import { AiProviderError, type AiProvider, type AiUsage } from '../providers/ai-provider.types.js';
import type { ClarificationAnswer, HistoryItem, PlatformId, PromptAnalysis } from '../types/analysis.types.js';
import { ragPipeline, PromptAugmentor } from '../rag/index.js';
import { shortlistSkills, skillInstructions, skillLabels } from '../skills/router.js';

export interface AnalysisResult {
  analysis: PromptAnalysis;
  styleTags?: string[];
  provider: string;
  model: string;
  usage?: AiUsage;
}

export class AnalysisServiceError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(message: string, code: string, statusCode = 502, details?: unknown) {
    super(message);
    this.name = 'AnalysisServiceError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export class AnalysisService {
  private readonly maxAttempts = 2;

  constructor(private readonly provider: AiProvider) {}

  public async analyze(
    prompt: string,
    platform: PlatformId = 'chatgpt',
    clarificationAnswers: ClarificationAnswer[] = [],
    history: HistoryItem[] = [],
    style?: StyleState
  ): Promise<AnalysisResult> {
    const startedAt = Date.now();
    let lastError: Error | null = null;
    const recentContext = history
      .filter(({ role, content }) => role !== 'user' || content.trim() !== prompt.trim())
      .slice(-6)
      .map(({ role, content }) => `${role}: ${content}`)
      .join('\n')
      .slice(0, 6000);
    const retrievedDocs = await ragPipeline.retrievalService.retrieve({ prompt, platform, clarificationAnswers, intent: recentContext })
      .catch((error: unknown) => {
        console.warn('[RAG] Could not retrieve knowledge for analysis', {
          platform,
          error: error instanceof Error ? error.message : 'Unknown retrieval error',
        });
        return [];
      });
    const candidates = shortlistSkills(prompt, clarificationAnswers, history);
    const augmentedSystemPrompt = [
      PromptAugmentor.augmentSystemPrompt(PROPAR_SYSTEM_PROMPT, retrievedDocs),
      skillInstructions(candidates),
      ...(style ? [styleGuidance(style)] : []),
    ].join('\n\n');

    for (let attempt = 1; attempt <= this.maxAttempts; attempt += 1) {
      try {
        console.info('AI analysis request started', {
          provider: this.provider.name,
          model: this.provider.model,
          attempt,
          promptLength: prompt.length,
          platform,
          clarificationAnswerCount: clarificationAnswers.length,
          historyCount: history.length,
        });

        const completion = await this.provider.complete({
          messages: [
            { role: 'system', content: augmentedSystemPrompt },
            { role: 'user', content: this.buildUserMessage(prompt, platform, clarificationAnswers, history) },
          ],
        });

        const aiAnalysis = this.parseAndValidate(completion.content, platform);
        const latencyMs = Date.now() - startedAt;

        this.logSuccess(latencyMs, completion.model, completion.usage);

        return {
          analysis: this.toFrontendAnalysis(aiAnalysis, skillLabels(aiAnalysis.selectedSkills, candidates)),
          ...(style ? { styleTags: aiAnalysis.styleTags ?? [] } : {}),
          provider: this.provider.name,
          model: completion.model,
          ...(completion.usage ? { usage: completion.usage } : {}),
        };
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Unknown analysis error');
        this.logAttemptError(attempt, lastError);

        if (!this.shouldRetry(lastError, attempt)) {
          throw this.toServiceError(lastError);
        }
      }
    }

    throw this.toServiceError(lastError ?? new Error('Unable to validate AI response'));
  }

  private parseAndValidate(rawContent: string, platform: PlatformId): AiAnalysis {
    console.info('AI response received for parsing', {
      rawLength: rawContent.length,
    });

    const cleanedContent = this.extractJson(rawContent);
    let parsed: unknown;

    try {
      parsed = JSON.parse(cleanedContent);
    } catch {
      console.error('AI response JSON parsing error', {
        cleanedLength: cleanedContent.length,
      });

      throw new AnalysisServiceError(
        'The AI returned malformed JSON. Please try again.',
        'MALFORMED_JSON',
        502
      );
    }

    const normalized = this.normalizeParsedAnalysis(parsed);
    // A response containing only template labels must fail validation before a credit is used.
    if (this.isRecord(normalized) && typeof normalized['improvedPrompt'] === 'string') {
      normalized['improvedPrompt'] = cleanPromptText(normalized['improvedPrompt'], platform);
    }
    const result = aiAnalysisSchema.safeParse(normalized);
    if (!result.success) {
      const issues = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || '<root>',
        message: issue.message,
        code: issue.code,
      }));

      console.error('AI response schema validation failed', {
        issueCount: issues.length,
        issues,
      });

      throw new AnalysisServiceError(
        `The AI returned an invalid analysis format: ${issues
          .slice(0, 5)
          .map((issue) => `${issue.field}: ${issue.message}`)
          .join('; ')}`,
        'INVALID_AI_RESPONSE',
        502,
        issues
      );
    }

    console.info('AI response parsed and schema validated', {
      missingContextCount: result.data.missingContext.length,
      recommendationCount: result.data.suggestions.length,
      blindSpotCount: result.data.blindSpots.length,
      expertConsiderationCount: result.data.expertConsiderations.length,
      needsClarification: result.data.needsClarification,
      hasImprovedPrompt: result.data.improvedPrompt.length > 0,
    });

    return result.data;
  }

  private normalizeParsedAnalysis(parsed: unknown): unknown {
    if (!this.isRecord(parsed) || !Array.isArray(parsed['clarificationQuestions'])) {
      return parsed;
    }

    return {
      ...parsed,
      clarificationQuestions: parsed['clarificationQuestions'].map((question) => {
        if (!this.isRecord(question)) return question;

        if (question['type'] === 'text') {
          const { options: _options, ...textQuestion } = question;
          return textQuestion;
        }

        if (!Array.isArray(question['options'])) return question;

        return {
          ...question,
          options: question['options'].slice(0, 5),
        };
      }),
    };
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  private extractJson(content: string): string {
    // The improved prompt itself can contain fenced code with braces. Read
    // the outer object first so snippets inside JSON strings stay intact.
    const candidate = this.extractFirstBalancedJsonObject(content) ?? content.trim();
    return this.sanitizeJsonStringLiterals(candidate);
  }

  private sanitizeJsonStringLiterals(jsonStr: string): string {
    let result = '';
    let inString = false;
    let escaped = false;

    for (let i = 0; i < jsonStr.length; i += 1) {
      const char = jsonStr[i];

      if (escaped) {
        result += char;
        escaped = false;
        continue;
      }

      if (char === '\\') {
        result += char;
        escaped = true;
        continue;
      }

      if (char === '"') {
        inString = !inString;
        result += char;
        continue;
      }

      if (inString) {
        if (char === '\n') {
          result += '\\n';
        } else if (char === '\r') {
          result += '\\r';
        } else if (char === '\t') {
          result += '\\t';
        } else {
          result += char;
        }
      } else {
        result += char;
      }
    }

    return result;
  }

  private extractFirstBalancedJsonObject(content: string): string | null {
    const start = content.indexOf('{');
    if (start === -1) return null;

    let depth = 0;
    let inString = false;
    let escaped = false;

    for (let index = start; index < content.length; index += 1) {
      const char = content[index];

      if (escaped) {
        escaped = false;
        continue;
      }

      if (char === '\\' && inString) {
        escaped = true;
        continue;
      }

      if (char === '"') {
        inString = !inString;
        continue;
      }

      if (inString) continue;

      if (char === '{') {
        depth += 1;
        continue;
      }

      if (char === '}') {
        depth -= 1;
        if (depth === 0) {
          return content.slice(start, index + 1).trim();
        }
      }
    }

    return null;
  }

  private toFrontendAnalysis(analysis: AiAnalysis, skills: string[]): PromptAnalysis {
    return {
      skills,
      goalDiscovery: analysis.goalDiscovery,
      intent: analysis.intent,
      thinkingGap: analysis.thinkingGap,
      missingContext: analysis.missingContext,
      hiddenAssumptions: analysis.hiddenAssumptions.map((assumption) => ({
        assumption: assumption.assumption,
        risk: assumption.risk,
        detectedBecause: assumption.detectedBecause,
        ...(assumption.challengeQuestion ? { challengeQuestion: assumption.challengeQuestion } : {}),
      })),
      blindSpots: analysis.blindSpots,
      suggestions: analysis.suggestions.map((suggestion) => ({
        recommendation: suggestion.recommendation,
        reason: suggestion.reason,
        consequence: suggestion.consequence,
        ...(suggestion.opportunity ? { opportunity: suggestion.opportunity } : {}),
        expectedBenefit: suggestion.expectedBenefit,
      })),
      expertConsiderations: analysis.expertConsiderations,
      whatChanged: analysis.whatChanged,
      thinkingScore: analysis.thinkingScore,
      estimatedImprovement: `+${analysis.estimatedImprovement}%`,
      improvedPrompt: analysis.needsClarification ? '' : analysis.improvedPrompt,
      needsClarification: analysis.needsClarification,
      clarificationQuestions: analysis.clarificationQuestions.map((question) => ({
        id: question.id,
        question: question.question,
        reason: question.reason,
        expectedImprovement: question.expectedImprovement,
        informationGain: question.informationGain,
        type: question.type,
        ...(question.options ? { options: question.options } : {}),
      })),
    };
  }

  private buildUserMessage(
    prompt: string,
    platform: PlatformId,
    clarificationAnswers: ClarificationAnswer[],
    history: HistoryItem[]
  ): string {
    const platformInstructions = this.getPlatformInstructions(platform);
    const parts: string[] = [];

    if (history.length > 0) {
      parts.push('Conversation history:');
      history.forEach((item) => {
        parts.push(`${item.role.toUpperCase()}: ${item.content}`);
      });
      parts.push('');
    }

    if (clarificationAnswers.length === 0) {
      parts.push(platformInstructions, '', 'User draft:', prompt);
      return parts.join('\n');
    }

    const answers = clarificationAnswers
      .map((item) => `- ${item.question ?? item.questionId}: ${item.answer}`)
      .join('\n');

    parts.push(
      'Original prompt:',
      prompt,
      '',
      platformInstructions,
      '',
      'Clarification answers supplied by the user:',
      answers,
      '',
      'Use these answers to generate the final improved prompt. Do not ask more questions.'
    );
    return parts.join('\n');
  }

  private getPlatformInstructions(platform: PlatformId): string {
    if (platform === 'gmail') {
      return [
        'Platform adapter: Gmail.',
        'Use the exact ProPar Thinking Framework sections and JSON shape, but adapt every analysis field to email communication rather than AI prompt writing.',
        'Goal Discovery must infer the most relevant goals from email communication context.',
        'The improvedPrompt field MUST be the final formatted email, not a prompt. It must contain the following parts separated by clear delimiters so the frontend can parse them:',
        '[SUBJECT] <subject line>',
        '[GREETING] <greeting>',
        '[BODY] <email body paragraphs>',
        '[CLOSING] <closing phrase>',
        '[SIGNATURE] <signature placeholder>',
        'Ensure you generate a high-quality email with all these parts. Do not include any other commentary in the improvedPrompt field.',
      ].join('\n');
    }

    if (platform === 'linkedin') {
      return [
        'Platform adapter: LinkedIn.',
        'Use the exact ProPar Thinking Framework sections and JSON shape, but adapt every analysis field to professional LinkedIn communication rather than AI prompt writing.',
        'Goal Discovery must infer the most relevant goals from: Career Growth, Personal Branding, Networking, Thought Leadership, Hiring, Product Promotion, Company Announcement, Community Engagement, and Recruitment. Explain why each selected goal was inferred.',
        'Expert Thinking must choose only relevant LinkedIn specialists such as LinkedIn Growth Expert, Recruiter, Startup Founder, Marketing Strategist, Personal Branding Coach, HR Manager, B2B Sales Expert, and Content Strategist. Each expert must provide standsOut as Observation, plus concern and opportunity.',
        'Blind Spots must rank communication issues such as weak opening, no story, no emotion, no credibility, no measurable outcome, no engagement trigger, no CTA, no audience focus, weak structure, jargon, generic language, and poor readability.',
        'Challenge weak communication constructively. Examples: achievements without impact, no reason to engage, or an opening that does not make people continue reading.',
        'Recommendations must improve hook, storytelling, credibility, authority, readability, professionalism, engagement, call to action, content structure, and authenticity.',
        'whatChanged should describe improvements such as Improved Hook, Added Story, Improved Readability, Added CTA, Improved Flow, Added Credibility, and Strengthened Personal Branding.',
        'The improvedPrompt field must be a polished LinkedIn post, not a prompt. It should feel authentic, professional, engaging, human, and aligned with the user voice. Improve the draft without replacing the user style. Avoid sounding AI-generated.',
      ].join('\n');
    }

    const adapter = {
      chatgpt: [
        'Platform adapter: ChatGPT.',
        'State the desired outcome and the context that changes it. Add concrete constraints, success criteria, examples or validation only where the task benefits from them.',
        'For a multi-part or context-rich request, write a polished brief in natural paragraphs and use concise bullets only for distinct requirements or deliverables. Avoid Markdown headings and generic labels such as Task or Context unless the user requested them. Do not ask for hidden chain-of-thought.',
      ],
      claude: [
        'Platform adapter: Claude.',
        'Make the desired result and important constraints explicit. Use a polished brief with natural paragraphs; use concise bullets for distinct requirements. Avoid generic headings and XML tags unless the user requested them.',
        'For long supplied context, organize the material clearly and put the requested action after it when useful.',
      ],
      gemini: [
        'Platform adapter: Gemini.',
        'For a multi-part request, write a natural, polished brief and use concise bullets when separate requirements or deliverables need to be easy to scan. Avoid generic headings unless the user requested them. Add examples when they resolve a format or style ambiguity.',
        'For long context, organize the material and place the question after it when useful. Break work into stages only when sequence or separate deliverables matter.',
      ],
    }[platform];

    return [
      ...adapter,
      'Use a polished, token-efficient brief for complex requests and direct professional wording for simple ones. Do not add empty sections, placeholders, or a persona just to make the prompt look structured. Preserve the user’s meaning and requested output.',
    ].join('\n');
  }

  private shouldRetry(error: Error, attempt: number): boolean {
    if (attempt >= this.maxAttempts) return false;

    if (error instanceof AnalysisServiceError) {
      return error.code === 'MALFORMED_JSON' || error.code === 'INVALID_AI_RESPONSE';
    }

    return false;
  }

  private toServiceError(error: Error): AnalysisServiceError {
    if (error instanceof AnalysisServiceError) return error;

    if (error instanceof AiProviderError) {
      return new AnalysisServiceError(error.message, error.code, error.statusCode);
    }

    return new AnalysisServiceError(
      'Unable to analyze the prompt right now. Please try again.',
      'ANALYSIS_FAILED',
      500
    );
  }

  private logSuccess(latencyMs: number, model: string, usage: AiUsage | undefined): void {
    console.info('AI analysis completed', {
      provider: this.provider.name,
      model,
      latencyMs,
      tokenUsage: usage ?? null,
    });
  }

  private logAttemptError(attempt: number, error: Error): void {
    const details = {
      provider: this.provider.name,
      model: this.provider.model,
      attempt,
      errorName: error.name,
      errorMessage: error.message,
      errorCode:
        error instanceof AnalysisServiceError || error instanceof AiProviderError ? error.code : undefined,
      statusCode:
        error instanceof AnalysisServiceError || error instanceof AiProviderError
          ? error.statusCode
          : undefined,
    };

    if (isProduction) {
      console.error('AI analysis attempt failed', details);
      return;
    }

    console.error('AI analysis attempt failed', details);
  }
}
