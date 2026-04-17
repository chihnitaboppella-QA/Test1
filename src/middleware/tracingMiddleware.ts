


/**
 * Tracing Middleware
 * Generates distributed traces for each request and propagates trace context to external service calls
 * Tracks request processing with trace IDs, span IDs, and contextual tags
 */

import express, { RequestHandler, Request, Response, NextFunction } from 'express';
import { TracingService } from '../services/tracingService';
import { AuthenticatedRequest } from './authMiddleware';

/**
 * TracingRequest interface
 * Extends express.Request with tracing context information
 */
export interface TracingRequest extends express.Request {
  traceId?: string;
  spanId?: string;
  traceHeaders?: Record<string, string>;
}

/**
 * Tracing middleware factory function
 * Creates and returns an Express RequestHandler that generates distributed traces for all requests
 * Propagates trace context to external services via headers
 *
 * @param tracingService - TracingService instance for trace generation and management
 * @returns Express RequestHandler middleware function
 */
export function tracingMiddleware(tracingService: TracingService): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      // Call tracingService.startTrace() with operation name (method + path)
      const operationName = `${req.method} ${req.path}`;
      const traceId = tracingService.startTrace(operationName);

      // Store traceId in request.traceId property
      (req as TracingRequest).traceId = traceId;

      // Call tracingService.startSpan() to start root span
      const spanId = tracingService.startSpan(traceId, 'request-processing');

      // Store spanId in request.spanId property
      (req as TracingRequest).spanId = spanId;

      // Add HTTP method tag
      tracingService.addTagToSpan(traceId, spanId, 'http.method', req.method);

      // Add URL tag
      tracingService.addTagToSpan(traceId, spanId, 'http.url', req.path);

      // If request.user exists, add user ID tag
      const authenticatedReq = req as AuthenticatedRequest;
      if (authenticatedReq.user) {
        tracingService.addTagToSpan(traceId, spanId, 'user.id', authenticatedReq.user.userId);
      }

      // Store original res.end method to intercept response completion
      const originalEnd = res.end;

      // Override res.end to capture response and end trace
      res.end = function (...args: any[]): Response {
        // Determine span status based on statusCode
        const statusCode = res.statusCode;
        const status = statusCode < 400 ? 'success' : 'error';

        // Extract error message if statusCode >= 400
        let errorMessage: string | undefined;
        if (statusCode >= 400) {
          errorMessage = extractErrorMessage(res, args);
        }

        // Call tracingService.endSpan() with status and error message
        tracingService.endSpan(traceId, spanId, status, errorMessage);

        // Get trace context headers from tracingService.getTraceContext()
        const traceHeaders = tracingService.getTraceContext(traceId);

        // Store trace context headers in request.traceHeaders for propagation to external services
        (req as TracingRequest).traceHeaders = traceHeaders;

        // Call tracingService.endTrace() asynchronously without awaiting
        tracingService.endTrace(traceId).catch((error) => {
          console.error('Failed to end trace:', error);
        });

        // Call original res.end to send response
        return originalEnd.apply(res, args);
      };

      // Call next() to proceed with request processing
      next();
    } catch (error) {
      // Log error and proceed to next middleware
      console.error('Error in tracing middleware:', error);
      next();
    }
  };
}

/**
 * Helper function to extract error message from response
 * Attempts to parse error message from response body or error object
 *
 * @param res - Express Response object
 * @param args - Arguments passed to res.end()
 * @returns Error message string
 */
function extractErrorMessage(res: Response, args: any[]): string {
  try {
    // Check if response has error property
    if ((res as any).error) {
      return (res as any).error.message || String((res as any).error);
    }

    // Check if args contain error information
    if (args && args.length > 0) {
      const firstArg = args[0];
      if (typeof firstArg === 'string') {
        try {
          const parsed = JSON.parse(firstArg);
          if (parsed.error) {
            return parsed.error;
          }
          if (parsed.message) {
            return parsed.message;
          }
        } catch (e) {
          // If not JSON, return as is
          return firstArg;
        }
      }
    }

    // Default error message
    return `HTTP ${res.statusCode} Error`;
  } catch (error) {
    return 'Unknown error';
  }
}

