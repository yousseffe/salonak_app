/**
 * Standardized response formatting for all IPC handlers
 * Ensures consistency across all API responses
 */

/**
 * Format successful response
 * @param {any} data - Response data
 * @param {string} message - Success message
 * @param {object} meta - Pagination metadata
 * @returns {object} Formatted response
 */
export const successResponse = (data, message = 'Success', meta = null) => ({
  success: true,
  message,
  data,
  ...(meta && { meta }),
});

/**
 * Format error response
 * @param {string} message - Error message
 * @param {number} code - HTTP-style error code
 * @returns {object} Formatted error response
 */
export const errorResponse = (message, code = 500) => ({
  success: false,
  error: {
    message,
    code,
  },
});

/**
 * Format list response with pagination
 * @param {array} items - List of items
 * @param {number} page - Current page
 * @param {number} limit - Items per page
 * @param {number} total - Total items count
 * @returns {object} Formatted list response
 */
export const listResponse = (items, page = 1, limit = 10, total = 0) => ({
  success: true,
  data: items,
  meta: {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  },
});

export default {
  successResponse,
  errorResponse,
  listResponse,
};
