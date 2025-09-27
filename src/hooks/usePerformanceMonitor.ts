import React, { useEffect, useRef, useCallback } from 'react';

interface PerformanceMetrics {
  renderCount: number;
  lastRenderTime: number;
  averageRenderTime: number;
  maxRenderTime: number;
  minRenderTime: number;
}

interface UsePerformanceMonitorOptions {
  componentName: string;
  enabled?: boolean;
  logThreshold?: number; // Log when render time exceeds this threshold (ms)
  maxSamples?: number; // Maximum number of samples to keep
}

/**
 * Hook to monitor component performance and detect potential issues
 * @param options Configuration options for the performance monitor
 * @returns Performance metrics and utilities
 */
export const usePerformanceMonitor = (options: UsePerformanceMonitorOptions) => {
  const {
    componentName,
    enabled = process.env.NODE_ENV === 'development',
    logThreshold = 16, // 16ms = 60fps threshold
    maxSamples = 50
  } = options;

  const metricsRef = useRef<PerformanceMetrics>({
    renderCount: 0,
    lastRenderTime: 0,
    averageRenderTime: 0,
    maxRenderTime: 0,
    minRenderTime: Infinity,
  });

  const renderTimesRef = useRef<number[]>([]);
  const startTimeRef = useRef<number>(0);

  const updateMetrics = useCallback((renderTime: number) => {
    const metrics = metricsRef.current;
    const renderTimes = renderTimesRef.current;

    metrics.renderCount++;
    metrics.lastRenderTime = renderTime;
    
    renderTimes.push(renderTime);
    
    // Keep only the last maxSamples render times
    if (renderTimes.length > maxSamples) {
      renderTimes.shift();
    }

    // Update min/max
    metrics.minRenderTime = Math.min(metrics.minRenderTime, renderTime);
    metrics.maxRenderTime = Math.max(metrics.maxRenderTime, renderTime);

    // Calculate average
    metrics.averageRenderTime = renderTimes.reduce((sum, time) => sum + time, 0) / renderTimes.length;

    // Log performance warnings
    if (enabled && renderTime > logThreshold) {
      console.warn(
        `🐌 Slow render detected in ${componentName}: ${renderTime.toFixed(2)}ms (threshold: ${logThreshold}ms)`
      );
    }

    // Log performance summary every 10 renders
    if (enabled && metrics.renderCount % 10 === 0) {
      console.log(
        `📊 ${componentName} Performance Summary:`,
        {
          renders: metrics.renderCount,
          avgTime: `${metrics.averageRenderTime.toFixed(2)}ms`,
          maxTime: `${metrics.maxRenderTime.toFixed(2)}ms`,
          minTime: `${metrics.minRenderTime.toFixed(2)}ms`,
          lastTime: `${metrics.lastRenderTime.toFixed(2)}ms`
        }
      );
    }
  }, [componentName, enabled, logThreshold, maxSamples]);

  const startRender = useCallback(() => {
    if (enabled) {
      startTimeRef.current = performance.now();
    }
  }, [enabled]);

  const endRender = useCallback(() => {
    if (enabled && startTimeRef.current > 0) {
      const renderTime = performance.now() - startTimeRef.current;
      updateMetrics(renderTime);
      startTimeRef.current = 0;
    }
  }, [enabled, updateMetrics]);

  // Auto-track render performance
  useEffect(() => {
    startRender();
    return () => {
      endRender();
    };
  });

  const getMetrics = useCallback(() => metricsRef.current, []);
  
  const resetMetrics = useCallback(() => {
    metricsRef.current = {
      renderCount: 0,
      lastRenderTime: 0,
      averageRenderTime: 0,
      maxRenderTime: 0,
      minRenderTime: Infinity,
    };
    renderTimesRef.current = [];
  }, []);

  return {
    metrics: getMetrics(),
    startRender,
    endRender,
    resetMetrics,
    isEnabled: enabled,
  };
};

/**
 * Higher-order component for performance monitoring
 */
export const withPerformanceMonitor = <P extends Record<string, unknown>>(
  Component: React.ComponentType<P>,
  options: Omit<UsePerformanceMonitorOptions, 'componentName'>
) => {
  const WrappedComponent = (props: P) => {
    const { startRender, endRender } = usePerformanceMonitor({
      ...options,
      componentName: Component.displayName || Component.name || 'Unknown',
    });

    useEffect(() => {
      startRender();
      return () => {
        endRender();
      };
    }, [startRender, endRender]);

    return React.createElement(Component, props);
  };

  WrappedComponent.displayName = `withPerformanceMonitor(${Component.displayName || Component.name})`;
  
  return WrappedComponent;
};
