


/**
 * Metrics Middleware
 * Collects performance metrics for all requests including API latency, error rates, and request counts
 */

import express, { RequestHandler, Request, Response, NextFunction } from 'express';
import { MetricsService } from '../services/metricsService';

/**
 * Metrics middleware factory function
 * Creates and returns an Express RequestHandler that collects performance metrics for all requests
 *
 * @param metricsService - MetricsService instance for sending metrics to Datadog
 * @returns Express RequestHandler middleware function
 */
export function metricsMiddleware(metricsService: MetricsService): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      // Record request start time using Date.now()
      const startTime = Date.now();

      // Store original res.end method to intercept response completion
      const originalEnd = res.end;

      // Override res.end to capture response details and record metrics
      res.end = function (...args: any[]): Response {
        // Calculate latencyMs as current timestamp minus start time
        const latencyMs = Date.now() - startTime;

        // Extract endpoint from request.path
        const endpoint = req.path;

        // Extract method from request.method
        const method = req.method;

        // Extract statusCode from response.statusCode
        const statusCode = res.statusCode;

        // Call metricsService.recordApiLatency() to record latency metric
        // Metrics are recorded asynchronously without awaiting
        metricsService.recordApiLatency(endpoint, method, latencyMs, statusCode);

        // Call metricsService.recordRequestCount() to increment request count
        metricsService.recordRequestCount(endpoint, method, 1);

        // If statusCode >= 400, call metricsService.recordErrorRate() to record error
        if (statusCode >= 400) {
          metricsService.recordErrorRate(endpoint, method, 1, 1);
        }

        // Call original res.end to send response (does not block response sending)
        return originalEnd.apply(res, args);
      };

      // Call next() to proceed with request processing
      next();
    } catch (error) {
      // Log error and proceed to next middleware
      console.error('Error in metrics middleware:', error);
      next();
    }
  };
}

