import Service from '../models/Service.js';
import Booking from '../models/Booking.js';
import { generateUniqueSlug } from '../utils/slugify.js';
import { deleteFromCloudinary, deleteMultipleFromCloudinary } from '../config/cloudinary.js';
import { asyncHandler } from '../middleware/errorHandler.js';

/**
 * @desc    Get all services
 * @route   GET /api/services
 * @access  Public
 */
export const getAllServices = asyncHandler(async (req, res) => {
  const { isActive, sort = '-createdAt' } = req.query;
  
  const filter = {};
  if (isActive !== undefined) {
    filter.isActive = isActive === 'true';
  }
  
  const services = await Service.find(filter).sort(sort);
  
  res.json({
    success: true,
    count: services.length,
    data: services
  });
});

/**
 * @desc    Get single service by ID or slug
 * @route   GET /api/services/:idOrSlug
 * @access  Public
 */
export const getService = asyncHandler(async (req, res) => {
  const { idOrSlug } = req.params;
  
  // Try to find by ID first, then by slug
  let service = await Service.findById(idOrSlug).catch(() => null);
  
  if (!service) {
    service = await Service.findOne({ slug: idOrSlug });
  }
  
  if (!service) {
    return res.status(404).json({
      success: false,
      message: 'Service not found'
    });
  }
  
  // Increment view count
  await service.incrementViews();
  
  res.json({
    success: true,
    data: service
  });
});

/**
 * Extract public ID from Cloudinary URL
 * Example: https://res.cloudinary.com/demo/image/upload/v1234567890/services/abc123.jpg
 * Returns: services/abc123
 */
const extractPublicIdFromUrl = (url) => {
  try {
    // Cloudinary URL format: https://res.cloudinary.com/{cloud_name}/{resource_type}/upload/v{version}/{public_id}.{format}
    // or: https://res.cloudinary.com/{cloud_name}/{resource_type}/upload/{public_id}.{format}
    const urlParts = url.split('/upload/');
    if (urlParts.length < 2) return null;
    
    // Get the part after /upload/
    let publicIdPart = urlParts[1];
    
    // Remove version if exists (v1234567890/)
    publicIdPart = publicIdPart.replace(/^v\d+\//, '');
    
    // Remove file extension
    const lastDotIndex = publicIdPart.lastIndexOf('.');
    if (lastDotIndex > 0) {
      publicIdPart = publicIdPart.substring(0, lastDotIndex);
    }
    
    return publicIdPart;
  } catch (error) {
    console.error('Error extracting publicId from URL:', error);
    return null;
  }
};

/**
 * @desc    Create new service
 * @route   POST /api/services
 * @access  Admin
 */
export const createService = asyncHandler(async (req, res) => {
  const { title, description, price, images, videoUrl, availableDays } = req.body;
  console.log('Received images:', images);
  
  // Generate unique slug
  const slug = await generateUniqueSlug(title, async (slug) => {
    const exists = await Service.findOne({ slug });
    return !!exists;
  });
  
  // Prepare service data
  const serviceData = {
    title,
    description,
    price,
    availableDays,
    slug
  };

  // Process images - extract publicId from URL if not provided
  if (images && Array.isArray(images) && images.length > 0) {
    const processedImages = images.map(img => {
      // If publicId already exists, use it
      if (img.publicId) {
        return { url: img.url, publicId: img.publicId };
      }
      
      // Otherwise, extract it from the URL
      const publicId = extractPublicIdFromUrl(img.url);
      if (publicId) {
        return { url: img.url, publicId };
      }
      
      // If we can't extract publicId, skip this image
      console.warn('Could not extract publicId from URL:', img.url);
      return null;
    }).filter(img => img !== null); // Remove invalid images
    
    if (processedImages.length > 0) {
      serviceData.images = processedImages;
      console.log('Processed images:', processedImages);
    }
  }

  // Only add videoUrl if it exists and is valid
  if (videoUrl && videoUrl.url && videoUrl.publicId) {
    serviceData.videoUrl = videoUrl;
  }
  
  const service = await Service.create(serviceData);
  
  res.status(201).json({
    success: true,
    message: 'Service created successfully',
    data: service
  });
});

/**
 * @desc    Update service
 * @route   PUT /api/services/:id
 * @access  Admin
 */
export const updateService = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { title, description, price, images, videoUrl, availableDays, isActive } = req.body;
  
  let service = await Service.findById(id);
  
  if (!service) {
    return res.status(404).json({
      success: false,
      message: 'Service not found'
    });
  }
  
  // If title changed, generate new slug
  let slug = service.slug;
  if (title && title !== service.title) {
    slug = await generateUniqueSlug(title, async (newSlug) => {
      const exists = await Service.findOne({ slug: newSlug, _id: { $ne: id } });
      return !!exists;
    });
  }
  
  // Update fields
  if (title) service.title = title;
  if (description !== undefined) service.description = description;
  if (price !== undefined) service.price = price;
  if (isActive !== undefined) service.isActive = isActive;
  if (availableDays) service.availableDays = availableDays;
  service.slug = slug;

  // Handle images update
  if (images !== undefined) {
    if (Array.isArray(images) && images.length > 0) {
      const processedImages = images.map(img => {
        // If publicId already exists, use it
        if (img.publicId) {
          return { url: img.url, publicId: img.publicId };
        }
        
        // Otherwise, extract it from the URL
        const publicId = extractPublicIdFromUrl(img.url);
        if (publicId) {
          return { url: img.url, publicId };
        }
        
        // If we can't extract publicId, skip this image
        console.warn('Could not extract publicId from URL:', img.url);
        return null;
      }).filter(img => img !== null);
      
      service.images = processedImages;
      console.log('Processed images for update:', processedImages);
    } else {
      service.images = [];
    }
  }

  // Handle videoUrl update
  if (videoUrl !== undefined) {
    if (videoUrl && videoUrl.url && videoUrl.publicId) {
      service.videoUrl = videoUrl;
    } else {
      service.videoUrl = undefined;
    }
  }
  
  await service.save();
  
  res.json({
    success: true,
    message: 'Service updated successfully',
    data: service
  });
});

/**
 * @desc    Delete service
 * @route   DELETE /api/services/:id
 * @access  Admin
 */
export const deleteService = asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  const service = await Service.findById(id);
  
  if (!service) {
    return res.status(404).json({
      success: false,
      message: 'Service not found'
    });
  }
  
  // Delete associated images from Cloudinary
  if (service.images && service.images.length > 0) {
    const imagePublicIds = service.images.map(img => img.publicId);
    await deleteMultipleFromCloudinary(imagePublicIds, 'image').catch(err => {
      console.error('Error deleting images:', err);
    });
  }
  
  // Delete video from Cloudinary
  if (service.videoUrl && service.videoUrl.publicId) {
    await deleteFromCloudinary(service.videoUrl.publicId, 'video').catch(err => {
      console.error('Error deleting video:', err);
    });
  }
  
  // Delete associated bookings
  await Booking.deleteMany({ serviceId: id });
  
  // Delete service
  await service.deleteOne();
  
  res.json({
    success: true,
    message: 'Service and associated data deleted successfully'
  });
});

/**
 * @desc    Get service statistics
 * @route   GET /api/services/:id/stats
 * @access  Admin
 */
export const getServiceStats = asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  const service = await Service.findById(id);
  
  if (!service) {
    return res.status(404).json({
      success: false,
      message: 'Service not found'
    });
  }
  
  // Get booking statistics
  const bookings = await Booking.find({ serviceId: id });
  const statusCounts = {
    pending: bookings.filter(b => b.status === 'pending').length,
    confirmed: bookings.filter(b => b.status === 'confirmed').length,
    completed: bookings.filter(b => b.status === 'completed').length,
    cancelled: bookings.filter(b => b.status === 'cancelled').length
  };
  
  res.json({
    success: true,
    data: {
      service: {
        id: service._id,
        title: service.title,
        viewCount: service.viewCount,
        bookingCount: service.bookingCount
      },
      bookings: {
        total: bookings.length,
        ...statusCounts
      },
      conversionRate: service.viewCount > 0 
        ? ((service.bookingCount / service.viewCount) * 100).toFixed(2) + '%'
        : '0%'
    }
  });
});

export default {
  getAllServices,
  getService,
  createService,
  updateService,
  deleteService,
  getServiceStats
};
