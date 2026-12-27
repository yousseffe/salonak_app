import multer from 'multer';
import { uploadToCloudinary, deleteFromCloudinary } from '../config/cloudinary.js';
import { asyncHandler } from '../middleware/errorHandler.js';

// Configure multer for memory storage
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  // Accept images and videos only
  if (file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image and video files are allowed'), false);
  }
};

export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB limit
  }
});

/**
 * @desc    Upload single file to Cloudinary
 * @route   POST /api/upload/single
 * @access  Admin
 */
export const uploadSingle = asyncHandler(async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: 'No file provided'
    });
  }
  
  const { folder = 'service-flow' } = req.body;
  
  // Convert buffer to base64
  const b64 = Buffer.from(req.file.buffer).toString('base64');
  const dataURI = `data:${req.file.mimetype};base64,${b64}`;
  
  // Determine resource type
  const resourceType = req.file.mimetype.startsWith('video/') ? 'video' : 'image';
  
  // Upload to Cloudinary
  const result = await uploadToCloudinary(dataURI, folder, resourceType);
  
  res.json({
    success: true,
    message: 'File uploaded successfully',
    data: result
  });
});

/**
 * @desc    Upload multiple files to Cloudinary
 * @route   POST /api/upload/multiple
 * @access  Admin
 */
export const uploadMultiple = asyncHandler(async (req, res) => {
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'No files provided'
    });
  }
  
  const { folder = 'service-flow' } = req.body;
  
  // Upload all files
  const uploadPromises = req.files.map(async (file) => {
    const b64 = Buffer.from(file.buffer).toString('base64');
    const dataURI = `data:${file.mimetype};base64,${b64}`;
    const resourceType = file.mimetype.startsWith('video/') ? 'video' : 'image';
    
    return uploadToCloudinary(dataURI, folder, resourceType);
  });
  
  const results = await Promise.all(uploadPromises);
  
  res.json({
    success: true,
    message: `${results.length} file(s) uploaded successfully`,
    data: results
  });
});

/**
 * @desc    Delete file from Cloudinary
 * @route   DELETE /api/upload/:publicId
 * @access  Admin
 */
export const deleteFile = asyncHandler(async (req, res) => {
  const { publicId } = req.params;
  const { resourceType = 'image' } = req.body;
  
  if (!publicId) {
    return res.status(400).json({
      success: false,
      message: 'Public ID is required'
    });
  }
  
  // Decode public ID (it might be URL encoded)
  const decodedPublicId = decodeURIComponent(publicId);
  
  await deleteFromCloudinary(decodedPublicId, resourceType);
  
  res.json({
    success: true,
    message: 'File deleted successfully'
  });
});

export default {
  upload,
  uploadSingle,
  uploadMultiple,
  deleteFile
};
