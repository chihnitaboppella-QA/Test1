

/**
 * Logging Middleware
 * Generates structured logs for all requests with timestamp, request ID, user ID, endpoint, HTTP method, status code, response time, and error details
 */

import express, { RequestHandler, Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';
import { LoggingService, StructuredLog } from '../services/loggingService';
import { AuthenticatedRequest } from './authMiddleware';

/**
 * Logging middleware factory function
 * Creates and returns an Express RequestHandler that generates structured logs for all requests
 *
 * @param loggingService - LoggingService instance for sending logs to Splunk
 * @returns Express RequestHandler middleware function
 */
export function loggingMiddleware(loggingService: LoggingService): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      // Generate UUID for requestId
      const requestId = randomUUID();

      // Store requestId in request.id property
      (req as any).id = requestId;

      // Record request start time using Date.now()
      const startTime = Date.now();

      // Store original res.end method to intercept response completion
      const originalEnd = res.end;

      // Override res.end to capture response details
      res.end = function (...args: any[]): Response {
        // Calculate responseTime as current timestamp minus start time
        const responseTime = Date.now() - startTime;

        // Extract userId from request.user?.userId if authenticated (optional)
        const authenticatedReq = req as AuthenticatedRequest;
        const userId = authenticatedReq.user?.userId;

        // Create StructuredLog object with all required fields
        const structuredLog: StructuredLog = {
          timestamp: new Date().toISOString(), // ISO 8601 format
          requestId,
          ...(userId && { userId }), // Include userId only if available
          endpoint: req.path,
          method: req.method,
          statusCode: res.statusCode,
          responseTime,
          ...(res.statusCode >= 400 && {
            errorDetails: extractErrorDetails(res, args)
          }),
          context: {
            userAgent: req.get('user-agent'),
            ip: req.ip,
            protocol: req.protocol
          }
        };

        // Call loggingService.log() asynchronously without awaiting
        loggingService.log(structuredLog).catch((error) => {
          console.error('Failed to log request:', error);
        });

        // Call original res.end to send response
        return originalEnd.apply(res, args);
      };

      // Call next() to proceed with request processing
      next();
    } catch (error) {
      // Log error and proceed to next middleware
      console.error('Error in logging middleware:', error);
      next();
    }
  };
}

/**
 * Helper function to extract error details from response
 * Attempts to parse error message from response body or error object
 *
 * @param res - Express Response object
 * @param args - Arguments passed to res.end()
 * @returns Error details string
 */
function extractErrorDetails(res: Response, args: any[]): string {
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

