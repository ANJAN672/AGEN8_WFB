/**
 * Common type definitions for the AGEN8 application
 * This file contains shared types used across the application
 */

// Base types for API responses
export interface ApiResponse<T = unknown> {
  data: T;
  status: 'success' | 'error';
  message?: string;
  error?: string;
}

// Generic error type
export interface AppError {
  code: string;
  message: string;
  details?: unknown;
  timestamp: string;
}

// User interface types
export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  preferences: UserPreferences;
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  language: string;
  notifications: boolean;
  autoSave: boolean;
}

// Performance monitoring types
export interface PerformanceMetrics {
  renderCount: number;
  lastRenderTime: number;
  averageRenderTime: number;
  maxRenderTime: number;
  minRenderTime: number;
  memoryUsage?: number;
}

// Event types for custom events
export interface CustomEventMap {
  'AGEN8_CANVAS_COMMAND': CustomEvent<{ cmd: string }>;
  'AGEN8_GMAIL_CREDENTIALS_CHANGED': CustomEvent;
  'AGEN8_GMAIL_SIGNOUT': CustomEvent;
  'SLACK_AUTO_LOAD_CHANNELS': CustomEvent<{ nodeId: string; timestamp: string }>;
}

// Utility types
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

export type RequiredFields<T, K extends keyof T> = T & Required<Pick<T, K>>;

// Form validation types
export interface ValidationRule<T = unknown> {
  required?: boolean;
  min?: number;
  max?: number;
  pattern?: RegExp;
  custom?: (value: T) => boolean | string;
  message?: string;
}

export interface FormField<T = unknown> {
  name: string;
  value: T;
  error?: string;
  touched: boolean;
  rules?: ValidationRule<T>[];
}

// Async operation types
export interface AsyncState<T = unknown> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

export interface AsyncAction<T = unknown> {
  type: 'LOADING' | 'SUCCESS' | 'ERROR';
  payload?: T;
  error?: string;
}

// Storage types
export interface StorageItem<T = unknown> {
  key: string;
  value: T;
  timestamp: number;
  expiresAt?: number;
}

// Configuration types
export interface AppConfig {
  api: {
    baseUrl: string;
    timeout: number;
    retries: number;
  };
  features: {
    darkMode: boolean;
    autoSave: boolean;
    performanceMonitoring: boolean;
  };
  integrations: {
    gmail: {
      enabled: boolean;
      clientId?: string;
    };
    slack: {
      enabled: boolean;
      token?: string;
    };
  };
}

// Theme types
export interface Theme {
  name: string;
  colors: {
    primary: string;
    secondary: string;
    background: string;
    surface: string;
    text: string;
    textSecondary: string;
    border: string;
    error: string;
    warning: string;
    success: string;
  };
  spacing: {
    xs: string;
    sm: string;
    md: string;
    lg: string;
    xl: string;
  };
  typography: {
    fontFamily: string;
    fontSize: {
      xs: string;
      sm: string;
      md: string;
      lg: string;
      xl: string;
    };
  };
}

// Notification types
export interface Notification {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  duration?: number;
  actions?: NotificationAction[];
}

export interface NotificationAction {
  label: string;
  action: () => void;
  variant?: 'primary' | 'secondary';
}

// Keyboard shortcut types
export interface KeyboardShortcut {
  key: string;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
  action: () => void;
  description: string;
}

// Search and filter types
export interface SearchOptions {
  query: string;
  filters: Record<string, unknown>;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

export interface SearchResult<T = unknown> {
  items: T[];
  total: number;
  hasMore: boolean;
  nextOffset?: number;
}

// Re-export all types for easier importing
export type {
  ApiResponse,
  AppError,
  User,
  UserPreferences,
  PerformanceMetrics,
  CustomEventMap,
  DeepPartial,
  Optional,
  RequiredFields,
  ValidationRule,
  FormField,
  AsyncState,
  AsyncAction,
  StorageItem,
  AppConfig,
  Theme,
  Notification,
  NotificationAction,
  KeyboardShortcut,
  SearchOptions,
  SearchResult,
};
