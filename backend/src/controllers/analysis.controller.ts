import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { User } from '../models/User.js';
import { STYLE_WINDOW, styleSample } from '../services/style.service.js';
import { completeReview, releaseReview, reserveReview } from '../services/credits.service.js';
import { analysisRequestSchema } from '../schemas/analysis.schema.js';
import { AnalysisService, AnalysisServiceError } from '../services/analysis.service.js';
import { createAiProvider } from '../providers/factory.js';
import { AppError } from '../middleware/errorHandler.js';
import type { AnalysisResponse } from '../types/analysis.types.js';

const analysisService = new AnalysisService(createAiProvider());

const formatValidationErrors = (errors: readonly { path: (string | number)[]; message: string }[]): string => {
  return errors
    .map((error) => {
      const path = error.path.join('.') || 'prompt';
      return `${path}: ${error.message}`;
    })
    .join('; ');
};

export const analyzePrompt = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const parseResult = analysisRequestSchema.safeParse(req.body);

  if (!parseResult.success) {
    const message = formatValidationErrors(parseResult.error.issues);
    return next(new AppError(message, 400, true, 'VALIDATION_ERROR'));
  }

  if (!req.user) return next(new AppError('Sign in to ProPaar.', 401, true, 'AUTH_REQUIRED'));
  const userId = req.user.userId;
  const id = z.string().uuid().safeParse(req.get('X-Request-Id') ?? randomUUID());
  if (!id.success) return next(new AppError('Invalid request ID.', 400, true, 'VALIDATION_ERROR'));
  const requestId = id.data;
  const startTime = process.hrtime();
  let reserved = false;
  try {
    const account = await reserveReview(userId, requestId, parseResult.data.platform);
    reserved = true;
    const personalize = account.styleVersion && ['chatgpt', 'gemini', 'claude'].includes(parseResult.data.platform);
    const result = await analysisService.analyze(
      parseResult.data.prompt,
      parseResult.data.platform,
      parseResult.data.clarificationAnswers ?? [],
      personalize ? parseResult.data.history ?? [] : [],
      personalize ? account : undefined
    );
    const creditsRemaining = result.analysis.needsClarification
      ? await releaseReview(userId, requestId)
      : await completeReview(userId, requestId, result.analysis.thinkingScore);
    reserved = false;
    if (personalize && !result.analysis.needsClarification) {
      // A reset during generation invalidates the original version.
      const sample = styleSample(result.styleTags);
      await User.updateOne({ _id: userId, styleVersion: account.styleVersion, 'reviews.requestId': requestId }, {
        $set: { 'reviews.$.styleTags': sample.tags },
        $push: { styleSamples: { $each: [sample], $slice: -STYLE_WINDOW } },
      }).catch(() => console.warn('Skipped updating writing preferences'));
    }
    const [seconds, nanoseconds] = process.hrtime(startTime);
    const processingTime = `${Math.round(seconds * 1000 + nanoseconds / 1_000_000)}ms`;

    const response: AnalysisResponse = {
      success: true,
      analysis: result.analysis,
      meta: {
        ...(typeof creditsRemaining === 'number' ? { creditsRemaining } : {}),
        provider: result.provider,
        model: result.model,
        processingTime,
        requestId,
        version: 'v1',
      },
    };

    res.status(200).json(response);
  } catch (error) {
    if (reserved) await releaseReview(userId, requestId);
    if (error instanceof AppError) return next(error);
    if (error instanceof AnalysisServiceError) {
      return next(new AppError(error.message, error.statusCode, true, error.code));
    }

    console.error('Review failed', { errorType: error instanceof Error ? error.name : 'unknown' });
    return next(
      new AppError(
        'Unable to analyze the prompt right now. Please try again.',
        500,
        true,
        'ANALYSIS_FAILED'
      )
    );
  }
};
