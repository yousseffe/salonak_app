import { randomBytes } from 'crypto';

/**
 * Convert string to URL-friendly slug
 * @param {string} text - Text to slugify
 * @returns {string} Slugified text
 */
export const slugify = (text) => {
  if (!text) return '';
  
  const str = text.toString().toLowerCase().trim();
  
  // Check if text contains Arabic characters
  const hasArabic = /[\u0600-\u06FF]/.test(str);
  
  if (hasArabic) {
    // For Arabic text, create a slug using timestamp and random string
    const timestamp = Date.now();
    const randomStr = randomBytes(4).toString('hex');
    return `service-${timestamp}-${randomStr}`;
  }
  
  // For English text, use standard slugification
  return str
    // Replace spaces with -
    .replace(/\s+/g, '-')
    // Remove all non-word chars (except -)
    .replace(/[^\w\-]+/g, '')
    // Replace multiple - with single -
    .replace(/\-\-+/g, '-')
    // Remove - from start and end
    .replace(/^-+/, '')
    .replace(/-+$/, '');
};

/**
 * Generate unique slug
 * @param {string} text - Text to slugify
 * @param {Function} checkExists - Async function to check if slug exists
 * @returns {Promise<string>} Unique slug
 */
export const generateUniqueSlug = async (text, checkExists) => {
  let slug = slugify(text);
  
  // If slug is empty (shouldn't happen with new logic), generate random
  if (!slug) {
    slug = `service-${Date.now()}-${randomBytes(4).toString('hex')}`;
  }
  
  let counter = 1;
  let originalSlug = slug;
  
  while (await checkExists(slug)) {
    slug = `${originalSlug}-${counter}`;
    counter++;
  }
  
  return slug;
};

export default {
  slugify,
  generateUniqueSlug
};
