
/**
 * Authorization Middleware
 * Enforces role-based access control ensuring users can only access resources they are authorized for
 */

import express, { RequestHandler, Request, Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './authMiddleware';

/**
 * Authorization middleware factory function
 * Creates and returns an Express RequestHandler that enforces role-based access control
 *
 * @param requiredRoles - Array of roles required to access the resource
 * @returns Express RequestHandler middleware function
 */
export function authorizationMiddleware(requiredRoles: string[]): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      // Cast request to AuthenticatedRequest to access user property
      const authenticatedReq = req as AuthenticatedRequest;

      // Check if request.user exists (verifying authentication middleware ran first)
      if (!authenticatedReq.user) {
        res.status(403).json({ error: 'Forbidden: Insufficient permissions' });
        return;
      }

      // Extract user roles from request.user.roles
      const userRoles = authenticatedReq.user.roles || [];

      // Check if user has at least one role in requiredRoles array using set intersection
      const hasRequiredRole = userRoles.some(role => requiredRoles.includes(role));

      // If user has required role, call next() to proceed
      if (hasRequiredRole) {
        next();
        return;
      }

      // If user lacks required role, return HTTP 403 with error message
      res.status(403).json({ error: 'Forbidden: Insufficient permissions' });
    } catch (error) {
      // Return HTTP 403 on any error during authorization check
      res.status(403).json({ error: 'Forbidden: Insufficient permissions' });
    }
  };
}

/**
 * Convenience function to require a single role
 * Returns middleware that checks if user has the specified role
 *
 * @param role - Single role required to access the resource
 * @returns Express RequestHandler middleware function
 */
export function requireRole(role: string): RequestHandler {
  return authorizationMiddleware([role]);
}

/**
 * Convenience function to require any of multiple roles (OR logic)
 * Returns middleware that checks if user has at least one of the specified roles
 *
 * @param roles - Array of roles, user must have at least one
 * @returns Express RequestHandler middleware function
 */
export function requireAnyRole(roles: string[]): RequestHandler {
  return authorizationMiddleware(roles);
}

/**
 * Convenience function to require all specified roles (AND logic)
 * Returns middleware that checks if user has all of the specified roles
 *
 * @param roles - Array of roles, user must have all of them
 * @returns Express RequestHandler middleware function
 */
export function requireAllRoles(roles: string[]): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      // Cast request to AuthenticatedRequest to access user property
      const authenticatedReq = req as AuthenticatedRequest;

      // Check if request.user exists (verifying authentication middleware ran first)
      if (!authenticatedReq.user) {
        res.status(403).json({ error: 'Forbidden: Insufficient permissions' });
        return;
      }

      // Extract user roles from request.user.roles
      const userRoles = authenticatedReq.user.roles || [];

      // Check if user has all roles in the array (AND logic)
      const hasAllRoles = roles.every(role => userRoles.includes(role));

      // If user has all required roles, call next() to proceed
      if (hasAllRoles) {
        next();
        return;
      }

      // If user lacks any required role, return HTTP 403 with error message
      res.status(403).json({ error: 'Forbidden: Insufficient permissions' });
    } catch (error) {
      // Return HTTP 403 on any error during authorization check
      res.status(403).json({ error: 'Forbidden: Insufficient permissions' });
    }
  };
}

