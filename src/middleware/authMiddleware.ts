
/**
 * Authentication Middleware
 * Validates incoming requests for valid authentication tokens and extracts user identity information
 */

import express, { Request, Response, NextFunction, RequestHandler } from 'express';
import { TokenValidator, TokenPayload } from '../services/tokenValidator';

/**
 * AuthenticatedRequest interface
 * Extends express.Request with authenticated user information
 */
export interface AuthenticatedRequest extends express.Request {
  user?: {
    userId: string;
    email: string;
    roles: string[];
  };
}

/**
 * Authentication middleware factory function
 * Creates and returns an Express RequestHandler that validates JWT tokens
 *
 * @param tokenValidator - TokenValidator instance for token validation
 * @returns Express RequestHandler middleware function
 */
export function authMiddleware(tokenValidator: TokenValidator): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Extract Authorization header
      const authHeader = req.headers.authorization;

      // Validate header exists
      if (!authHeader) {
        res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
        return;
      }

      // Validate Bearer token format
      const parts = authHeader.split(' ');
      if (parts.length !== 2 || parts[0] !== 'Bearer') {
        res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
        return;
      }

      // Extract token string
      const token = parts[1];

      // Validate token using TokenValidator (async operation)
      const decodedToken = await tokenValidator.validateToken(token);

      // Attach decoded token to request.user
      (req as AuthenticatedRequest).user = {
        userId: decodedToken.userId,
        email: decodedToken.email,
        roles: decodedToken.roles
      };

      // Proceed to next middleware/route handler
      next();
    } catch (error) {
      // Return HTTP 401 on validation failure
      res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
    }
  };
}

