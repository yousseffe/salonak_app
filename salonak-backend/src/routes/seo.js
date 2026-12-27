import express from 'express';
import { generateSitemap, generateRobotsTxt } from '../controllers/seoController.js';

const router = express.Router();

// Public routes - no auth needed
router.get('/sitemap.xml', generateSitemap);
router.get('/robots.txt', generateRobotsTxt);

export default router;
