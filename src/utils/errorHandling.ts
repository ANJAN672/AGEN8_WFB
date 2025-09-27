/**
 * Error handling utilities for the AGEN8 application
 * Provides consistent error handling, logging, and user feedback
 */

import { AppError } from '@/types/common';

/**
 * Error severity levels
 */
export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

/**
 * Error categories for better organization
 */
export enum ErrorCategory {
  NETWORK = 'network',
  VALIDATION = 'validation',
  AUTHENTICATION = 'authentication',
  AUTHORIZATION = 'authorization',
  NOT_FOUND = 'not_found',
  RATE_LIMIT = 'rate_limit',
  SERVER = 'server',
  CLIENT = 'client',
  UNKNOWN = 'unknown',
}

/**
 * Enhanced error class with additional context
 */
export class AppErrorClass extends Error {
  public readonly code: string;
  public readonly category: ErrorCategory;
  public readonly severity: ErrorSeverity;
  public readonly details?: unknown;
  public readonly timestamp: string;
  public readonly context?: Record<string, unknown>;

  constructor(
    message: string,
    code: string,
    category: ErrorCategory = ErrorCategory.UNKNOWN,
    severity: ErrorSeverity = ErrorSeverity.MEDIUM,
    details?: unknown,
    context?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.category = category;
    this.severity = severity;
    this.details = details;
    this.timestamp = new Date().toISOString();
    this.context = context;

    // Maintains proper stack trace for where our error was thrown
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, AppErrorClass);
    }
  }

  /**
   * Convert to plain object for serialization
   */
  toJSON(): AppError {
    return {
      code: this.code,
      message: this.message,
      details: this.details,
      timestamp: this.timestamp,
    };
  }
}

/**
 * Error handler class for centralized error management
 */
export class ErrorHandler {
  private static instance: ErrorHandler;
  private errorLog: AppError[] = [];
  private maxLogSize = 100;

  private constructor() {}

  public static getInstance(): ErrorHandler {
    if (!ErrorHandler.instance) {
      ErrorHandler.instance = new ErrorHandler();
    }
    return ErrorHandler.instance;
  }

  /**
   * Handle an error with appropriate logging and user feedback
   */
  public handleError(
    error: Error | AppErrorClass,
    context?: Record<string, unknown>
  ): AppError {
    const appError = this.normalizeError(error, context);
    
    // Log the error
    this.logError(appError);
    
    // Send to external service if configured
    this.reportError(appError);
    
    return appError;
  }

  /**
   * Normalize different error types to AppError
   */
  private normalizeError(
    error: Error | AppErrorClass,
    context?: Record<string, unknown>
  ): AppError {
    if (error instanceof AppErrorClass) {
      return error.toJSON();
    }

    // Determine category and severity based on error type
    const category = this.categorizeError(error);
    const severity = this.determineSeverity(error, category);

    return {
      code: this.generateErrorCode(error, category),
      message: error.message || 'An unexpected error occurred',
      details: {
        name: error.name,
        stack: error.stack,
        context,
      },
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Categorize error based on its properties
   */
  private categorizeError(error: Error): ErrorCategory {
    const message = error.message.toLowerCase();
    const name = error.name.toLowerCase();

    if (name.includes('network') || message.includes('fetch') || message.includes('network')) {
      return ErrorCategory.NETWORK;
    }
    if (name.includes('validation') || message.includes('invalid') || message.includes('required')) {
      return ErrorCategory.VALIDATION;
    }
    if (name.includes('auth') || message.includes('unauthorized') || message.includes('token')) {
      return ErrorCategory.AUTHENTICATION;
    }
    if (message.includes('forbidden') || message.includes('permission')) {
      return ErrorCategory.AUTHORIZATION;
    }
    if (message.includes('not found') || message.includes('404')) {
      return ErrorCategory.NOT_FOUND;
    }
    if (message.includes('rate limit') || message.includes('too many requests')) {
      return ErrorCategory.RATE_LIMIT;
    }
    if (message.includes('server') || message.includes('500')) {
      return ErrorCategory.SERVER;
    }

    return ErrorCategory.UNKNOWN;
  }

  /**
   * Determine error severity
   */
  private determineSeverity(error: Error, category: ErrorCategory): ErrorSeverity {
    switch (category) {
      case ErrorCategory.CRITICAL:
        return ErrorSeverity.CRITICAL;
      case ErrorCategory.SERVER:
      case ErrorCategory.AUTHENTICATION:
        return ErrorSeverity.HIGH;
      case ErrorCategory.NETWORK:
      case ErrorCategory.VALIDATION:
        return ErrorSeverity.MEDIUM;
      default:
        return ErrorSeverity.LOW;
    }
  }

  /**
   * Generate a consistent error code
   */
  private generateErrorCode(error: Error, category: ErrorCategory): string {
    const prefix = category.toUpperCase();
    const timestamp = Date.now().toString(36);
    return `${prefix}_${timestamp}`;
  }

  /**
   * Log error to console and internal log
   */
  private logError(error: AppError): void {
    // Console logging with appropriate level
    const logLevel = this.getLogLevel(error);
    console[logLevel](`[${error.code}] ${error.message}`, error.details);

    // Add to internal log
    this.errorLog.push(error);
    
    // Maintain log size
    if (this.errorLog.length > this.maxLogSize) {
      this.errorLog.shift();
    }
  }

  /**
   * Get appropriate console log level based on error severity
   */
  private getLogLevel(error: AppError): 'log' | 'warn' | 'error' {
    // This would be based on error severity in a real implementation
    return 'error';
  }

  /**
   * Report error to external service (e.g., Sentry, LogRocket)
   */
  private reportError(error: AppError): void {
    // In a real application, you would send this to an error reporting service
    if (process.env.NODE_ENV === 'production') {
      // Example: Sentry.captureException(error);
      console.debug('Error reported to external service:', error);
    }
  }

  /**
   * Get recent errors
   */
  public getRecentErrors(limit = 10): AppError[] {
    return this.errorLog.slice(-limit);
  }

  /**
   * Clear error log
   */
  public clearErrorLog(): void {
    this.errorLog = [];
  }
}

/**
 * Utility functions for common error scenarios
 */
export const ErrorUtils = {
  /**
   * Create a network error
   */
  networkError: (message: string, details?: unknown): AppErrorClass => {
    return new AppErrorClass(
      message,
      'NETWORK_ERROR',
      ErrorCategory.NETWORK,
      ErrorSeverity.MEDIUM,
      details
    );
  },

  /**
   * Create a validation error
   */
  validationError: (message: string, field?: string): AppErrorClass => {
    return new AppErrorClass(
      message,
      'VALIDATION_ERROR',
      ErrorCategory.VALIDATION,
      ErrorSeverity.LOW,
      { field }
    );
  },

  /**
   * Create an authentication error
   */
  authError: (message: string): AppErrorClass => {
    return new AppErrorClass(
      message,
      'AUTH_ERROR',
      ErrorCategory.AUTHENTICATION,
      ErrorSeverity.HIGH
    );
  },

  /**
   * Create a not found error
   */
  notFoundError: (resource: string): AppErrorClass => {
    return new AppErrorClass(
      `${resource} not found`,
      'NOT_FOUND_ERROR',
      ErrorCategory.NOT_FOUND,
      ErrorSeverity.MEDIUM,
      { resource }
    );
  },

  /**
   * Wrap async operations with error handling
   */
  async withErrorHandling<T>(
    operation: () => Promise<T>,
    context?: Record<string, unknown>
  ): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      const handler = ErrorHandler.getInstance();
      const appError = handler.handleError(error as Error, context);
      throw appError;
    }
  },

  /**
   * Safe JSON parsing with error handling
   */
  safeJsonParse: <T>(json: string, fallback: T): T => {
    try {
      return JSON.parse(json);
    } catch (error) {
      const handler = ErrorHandler.getInstance();
      handler.handleError(error as Error, { json });
      return fallback;
    }
  },

  /**
   * Safe async operation that returns a result object instead of throwing
   */
  async safeAsync<T>(
    operation: () => Promise<T>
  ): Promise<{ success: true; data: T } | { success: false; error: AppError }> {
    try {
      const data = await operation();
      return { success: true, data };
    } catch (error) {
      const handler = ErrorHandler.getInstance();
      const appError = handler.handleError(error as Error);
      return { success: false, error: appError };
    }
  },
};

// Export singleton instance
export const errorHandler = ErrorHandler.getInstance();
