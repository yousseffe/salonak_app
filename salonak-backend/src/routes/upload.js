import express from 'express';
import { upload, uploadSingle, uploadMultiple, deleteFile } from '../controllers/uploadController.js';
import { uploadLimiter } from '../middleware/rateLimiter.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

// Upload routes — admin only
router.use(protect);
router.post('/single', uploadLimiter, upload.single('file'), uploadSingle);
router.post('/multiple', uploadLimiter, upload.array('files', 10), uploadMultiple);
router.delete('/:publicId', uploadLimiter, deleteFile);

export default router;
