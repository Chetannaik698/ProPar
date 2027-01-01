import { Router } from 'express';
import { analyzePrompt } from '../controllers/analysis.controller.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = Router();

router.post('/analyze', requireAuth, (req, res, next) => {
  if (!req.is('application/json')) {
    res.status(415).json({ error: 'Expected JSON' });
    return;
  }
  next();
}, asyncHandler(analyzePrompt));

export const analysisRoutes = router;
