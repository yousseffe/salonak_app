/**
 * Custom API Error class for consistent error handling
 */
export class APIError extends Error {
  constructor(message, code = 500) {
    super(message);
    this.code = code;
    this.isAPIError = true;
  }
}

/**
 * Centralized error handler for IPC
 * Converts all error types to consistent format
 * @param {Error} error - The error to handle
 * @returns {object} Formatted error response
 */
export const handleIPCError = (error) => {
  console.error('🔴 IPC Error:', error);

  // Custom API error
  if (error.isAPIError) {
    return {
      success: false,
      error: {
        message: error.message,
        code: error.code,
      },
    };
  }

  // Sequelize validation error
  if (error.name === 'SequelizeValidationError') {
    const messages = error.errors.map(e => e.message).join(', ');
    return {
      success: false,
      error: {
        message: `Validation failed: ${messages}`,
        code: 400,
      },
    };
  }

  // Sequelize unique constraint error
  if (error.name === 'SequelizeUniqueConstraintError') {
    return {
      success: false,
      error: {
        message: 'This record already exists',
        code: 400,
      },
    };
  }

  // JWT errors
  if (error.name === 'JsonWebTokenError') {
    return {
      success: false,
      error: {
        message: 'Invalid token',
        code: 401,
      },
    };
  }

  if (error.name === 'TokenExpiredError') {
    return {
      success: false,
      error: {
        message: 'Token expired',
        code: 401,
      },
    };
  }

  // Generic error
  return {
    success: false,
    error: {
      message: error.message || 'An unexpected error occurred',
      code: 500,
    },
  };
};

export default {
  APIError,
  handleIPCError,
};
