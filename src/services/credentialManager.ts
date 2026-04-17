
/**
 * Credential Manager Service
 * Securely stores and manages identity provider credentials with encryption
 */

import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Interface representing identity provider credentials
 */
export interface IdentityProviderCredentials {
  clientId: string;
  clientSecret: string;
  apiKey?: string;
  tokenIntrospectionEndpoint: string;
  tokenRefreshEndpoint: string;
  tokenRevocationEndpoint: string;
}

/**
 * CredentialManager class
 * Manages secure storage and retrieval of identity provider credentials with AES-256 encryption
 */
export class CredentialManager {
  private encryptionKey: Buffer;
  private credentialsDir: string;

  /**
   * Constructor accepting encryption key for AES-256 encryption
   * @param encryptionKey - 32-byte string for AES-256 encryption
   */
  constructor(encryptionKey: string) {
    // Validate encryption key length (32 bytes for AES-256)
    if (encryptionKey.length !== 32) {
      throw new Error('Encryption key must be exactly 32 bytes for AES-256');
    }
    this.encryptionKey = Buffer.from(encryptionKey);
    this.credentialsDir = path.join(process.cwd(), '.ecg', 'credentials');
    
    // Ensure credentials directory exists
    if (!fs.existsSync(this.credentialsDir)) {
      fs.mkdirSync(this.credentialsDir, { recursive: true });
    }
  }

  /**
   * Encrypts plaintext using AES-256-CBC with random IV
   * @param plaintext - String to encrypt
   * @returns Base64-encoded string of IV concatenated with encrypted data
   */
  private encrypt(plaintext: string): string {
    // Generate random initialization vector (16 bytes for AES)
    const iv = crypto.randomBytes(16);
    
    // Create cipher using AES-256-CBC
    const cipher = crypto.createCipheriv('aes-256-cbc', this.encryptionKey, iv);
    
    // Encrypt plaintext
    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    // Concatenate IV and encrypted data, then encode as base64
    const ivAndEncrypted = Buffer.concat([
      iv,
      Buffer.from(encrypted, 'hex')
    ]);
    
    return ivAndEncrypted.toString('base64');
  }

  /**
   * Decrypts ciphertext using AES-256-CBC
   * @param ciphertext - Base64-encoded string of IV concatenated with encrypted data
   * @returns Decrypted plaintext string
   */
  private decrypt(ciphertext: string): string {
    // Decode base64 ciphertext
    const ivAndEncrypted = Buffer.from(ciphertext, 'base64');
    
    // Extract IV (first 16 bytes) and encrypted data
    const iv = ivAndEncrypted.slice(0, 16);
    const encrypted = ivAndEncrypted.slice(16).toString('hex');
    
    // Create decipher using AES-256-CBC
    const decipher = crypto.createDecipheriv('aes-256-cbc', this.encryptionKey, iv);
    
    // Decrypt data
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }

  /**
   * Stores credentials to file with encryption of sensitive fields
   * @param providerId - Identifier for the identity provider
   * @param credentials - IdentityProviderCredentials object to store
   * @returns Promise<void>
   * @throws Error if storage fails
   */
  async storeCredentials(providerId: string, credentials: IdentityProviderCredentials): Promise<void> {
    try {
      // Create a copy to avoid modifying the original
      const credentialsCopy = { ...credentials };
      
      // Encrypt sensitive fields
      credentialsCopy.clientSecret = this.encrypt(credentials.clientSecret);
      if (credentials.apiKey) {
        credentialsCopy.apiKey = this.encrypt(credentials.apiKey);
      }
      
      // Write to file
      const filePath = path.join(this.credentialsDir, `${providerId}.json`);
      fs.writeFileSync(filePath, JSON.stringify(credentialsCopy, null, 2));
    } catch (error) {
      throw new Error(`Failed to store credentials for provider ${providerId}: ${(error as Error).message}`);
    }
  }

  /**
   * Retrieves credentials from file with decryption of sensitive fields
   * @param providerId - Identifier for the identity provider
   * @returns Promise<IdentityProviderCredentials> - Decrypted credentials object
   * @throws Error if file not found or decryption fails
   */
  async retrieveCredentials(providerId: string): Promise<IdentityProviderCredentials> {
    try {
      // Read from file
      const filePath = path.join(this.credentialsDir, `${providerId}.json`);
      
      if (!fs.existsSync(filePath)) {
        throw new Error(`Credentials file not found for provider ${providerId}`);
      }
      
      const fileContent = fs.readFileSync(filePath, 'utf8');
      const credentials = JSON.parse(fileContent) as IdentityProviderCredentials;
      
      // Decrypt sensitive fields
      credentials.clientSecret = this.decrypt(credentials.clientSecret);
      if (credentials.apiKey) {
        credentials.apiKey = this.decrypt(credentials.apiKey);
      }
      
      return credentials;
    } catch (error) {
      if ((error as Error).message.includes('Credentials file not found')) {
        throw error;
      }
      throw new Error(`Failed to retrieve credentials for provider ${providerId}: ${(error as Error).message}`);
    }
  }

  /**
   * Deletes credentials file for a provider
   * @param providerId - Identifier for the identity provider
   * @returns Promise<void>
   * @throws Error if file not found or deletion fails
   */
  async deleteCredentials(providerId: string): Promise<void> {
    try {
      const filePath = path.join(this.credentialsDir, `${providerId}.json`);
      
      if (!fs.existsSync(filePath)) {
        throw new Error(`Credentials file not found for provider ${providerId}`);
      }
      
      fs.unlinkSync(filePath);
    } catch (error) {
      if ((error as Error).message.includes('Credentials file not found')) {
        throw error;
      }
      throw new Error(`Failed to delete credentials for provider ${providerId}: ${(error as Error).message}`);
    }
  }

  /**
   * Updates existing credentials by merging with provided updates
   * @param providerId - Identifier for the identity provider
   * @param credentials - Partial IdentityProviderCredentials object with updates
   * @returns Promise<void>
   * @throws Error if retrieval, merge, or storage fails
   */
  async updateCredentials(providerId: string, credentials: Partial<IdentityProviderCredentials>): Promise<void> {
    try {
      // Retrieve existing credentials
      const existingCredentials = await this.retrieveCredentials(providerId);
      
      // Merge with updates
      const mergedCredentials: IdentityProviderCredentials = {
        ...existingCredentials,
        ...credentials
      };
      
      // Store merged credentials
      await this.storeCredentials(providerId, mergedCredentials);
    } catch (error) {
      throw new Error(`Failed to update credentials for provider ${providerId}: ${(error as Error).message}`);
    }
  }
}

