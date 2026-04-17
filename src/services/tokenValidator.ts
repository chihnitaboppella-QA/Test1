
/**
 * Token Validator Service
 * Validates JWT tokens and integrates with identity providers using OAuth 2.0 and OpenID Connect
 */

import * as jwt from 'jsonwebtoken';
import axios from 'axios';
import { createHmac } from 'crypto';

/**
 * Interface representing token payload with user identity information
 */
export interface TokenPayload {
  userId: string;
  email: string;
  roles: string[];
  iat: number;
  exp: number;
}

/**
 * Interface representing token validator configuration
 */
export interface TokenValidatorConfig {
  jwtSecret: string;
  identityProviderUrl: string;
  clientId: string;
  clientSecret: string;
  tokenIntrospectionEndpoint: string;
}

/**
 * TokenValidator class
 * Validates JWT tokens and integrates with identity providers for token verification and management
 */
export class TokenValidator {
  private jwtSecret: string;
  private identityProviderUrl: string;
  private clientId: string;
  private clientSecret: string;
  private tokenIntrospectionEndpoint: string;

  /**
   * Constructor accepting configuration object with identity provider details
   * @param config - TokenValidatorConfig object with JWT secret and identity provider settings
   */
  constructor(config: TokenValidatorConfig) {
    this.jwtSecret = config.jwtSecret;
    this.identityProviderUrl = config.identityProviderUrl;
    this.clientId = config.clientId;
    this.clientSecret = config.clientSecret;
    this.tokenIntrospectionEndpoint = config.tokenIntrospectionEndpoint;
  }

  /**
   * Validates a JWT token using signature verification and identity provider introspection
   * Attempts JWT verification first, falls back to introspection on failure
   *
   * @param token - JWT token string to validate
   * @returns Promise<TokenPayload> - Decoded token with user information
   * @throws Error if token validation fails
   */
  async validateToken(token: string): Promise<TokenPayload> {
    try {
      // Attempt JWT signature verification
      const decoded = jwt.verify(token, this.jwtSecret) as any;
      
      // Validate required fields
      if (!decoded.userId || !decoded.email || !Array.isArray(decoded.roles)) {
        throw new Error('Invalid token structure: missing required fields');
      }

      return {
        userId: decoded.userId,
        email: decoded.email,
        roles: decoded.roles,
        iat: decoded.iat || Math.floor(Date.now() / 1000),
        exp: decoded.exp || Math.floor(Date.now() / 1000) + 3600
      };
    } catch (error) {
      // If JWT verification fails due to expiration, try introspection
      if (error instanceof jwt.TokenExpiredError) {
        try {
          const introspectionResult = await this.introspectToken(token);
          if (!introspectionResult.active) {
            throw new Error('Token validation failed: Invalid or expired token');
          }
          return {
            userId: introspectionResult.userId,
            email: introspectionResult.email,
            roles: introspectionResult.roles,
            iat: Math.floor(Date.now() / 1000),
            exp: Math.floor(Date.now() / 1000) + 3600
          };
        } catch (introspectionError) {
          throw new Error('Token validation failed: Invalid or expired token');
        }
      }
      throw new Error(`Token validation failed: ${(error as Error).message}`);
    }
  }

  /**
   * Introspects a token with the identity provider to verify its validity
   * Sends token to identity provider's introspection endpoint
   *
   * @param token - Token to introspect
   * @returns Promise with active status and user information
   * @throws Error if introspection request fails
   */
  private async introspectToken(token: string): Promise<{ active: boolean; userId: string; email: string; roles: string[] }> {
    try {
      const response = await axios.post(
        this.tokenIntrospectionEndpoint,
        {
          token,
          client_id: this.clientId,
          client_secret: this.clientSecret
        },
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          }
        }
      );

      return {
        active: response.data.active || false,
        userId: response.data.userId || response.data.sub || '',
        email: response.data.email || '',
        roles: response.data.roles || []
      };
    } catch (error) {
      throw new Error(`Token introspection failed: ${(error as Error).message}`);
    }
  }

  /**
   * Refreshes an access token using a refresh token
   * Sends refresh token to identity provider's token endpoint
   *
   * @param refreshToken - Refresh token to exchange for new access token
   * @returns Promise with new access token and refresh token
   * @throws Error if refresh request fails
   */
  async refreshToken(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
    try {
      const response = await axios.post(
        `${this.identityProviderUrl}/token`,
        {
          grant_type: 'refresh_token',
          refresh_token: refreshToken,
          client_id: this.clientId,
          client_secret: this.clientSecret
        },
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          }
        }
      );

      return {
        accessToken: response.data.access_token || '',
        refreshToken: response.data.refresh_token || refreshToken
      };
    } catch (error) {
      throw new Error(`Token refresh failed: ${(error as Error).message}`);
    }
  }

  /**
   * Revokes a token with the identity provider
   * Sends token to identity provider's revocation endpoint
   *
   * @param token - Token to revoke
   * @returns Promise<void> - Resolves when token is revoked
   * @throws Error if revocation request fails
   */
  async revokeToken(token: string): Promise<void> {
    try {
      await axios.post(
        `${this.identityProviderUrl}/revoke`,
        {
          token,
          client_id: this.clientId,
          client_secret: this.clientSecret
        },
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          }
        }
      );
    } catch (error) {
      throw new Error(`Token revocation failed: ${(error as Error).message}`);
    }
  }

  /**
   * Creates a JWT token with user information
   * Used for testing and token generation
   *
   * @param userId - User ID
   * @param email - User email
   * @param roles - Array of user roles
   * @param expiresIn - Token expiration time (default: '1h')
   * @returns JWT token string
   */
  createToken(userId: string, email: string, roles: string[], expiresIn: string = '1h'): string {
    return jwt.sign(
      {
        userId,
        email,
        roles
      },
      this.jwtSecret,
      { expiresIn }
    );
  }
}

