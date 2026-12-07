import { Router } from 'express';
import { analyzePrompt, findMissingContext } from '../controllers/analysis.controller.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();

router.post('/analyze', asyncHandler(analyzePrompt));
router.post('/context', asyncHandler(findMissingContext));

export const analysisRoutes = router;
