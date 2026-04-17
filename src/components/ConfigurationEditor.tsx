
/**
 * ConfigurationEditor Component
 * Provides a form interface for creating and editing test configurations with real-time validation
 */

import React, { useState, useEffect } from 'react';
import { ApiClient } from '../services/apiClient';
import { Configuration, CreateConfigurationRequest, UpdateConfigurationRequest, validateConfiguration } from '../models/configuration';

/**
 * Props interface for ConfigurationEditor component
 */
interface ConfigurationEditorProps {
  apiClient: ApiClient;
  configId?: string;
  onSave?: (config: Configuration) => void;
}

/**
 * ConfigurationEditor functional component
 * Provides form interface for creating and editing test configurations
 * Includes real-time validation and error display
 *
 * @param props - Component props containing apiClient, optional configId, and optional onSave callback
 * @returns JSX.Element
 */
export const ConfigurationEditor: React.FC<ConfigurationEditorProps> = ({ apiClient, configId, onSave }) => {
  const [formData, setFormData] = useState<CreateConfigurationRequest>({
    name: '',
    description: '',
    parameters: {},
    settings: {}
  });

  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<boolean>(false);
  const [parametersJsonError, setParametersJsonError] = useState<string | null>(null);
  const [settingsJsonError, setSettingsJsonError] = useState<string | null>(null);

  /**
   * Load configuration data if configId is provided
   */
  useEffect(() => {
    if (configId) {
      const loadConfiguration = async () => {
        try {
          setLoading(true);
          const config = await apiClient.getConfiguration(configId);
          setFormData({
            name: config.name,
            description: config.description || '',
            parameters: config.parameters,
            settings: config.settings
          });
          setLoading(false);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to load configuration');
          setLoading(false);
        }
      };
      loadConfiguration();
    }
  }, [configId, apiClient]);

  /**
   * Handles input change for text fields with real-time validation
   * @param field - Field name
   * @param value - New value
   */
  const handleInputChange = (field: string, value: string) => {
    const updatedFormData = {
      ...formData,
      [field]: value
    };
    setFormData(updatedFormData);

    // Clear validation error for this field
    const newErrors = { ...validationErrors };
    delete newErrors[field];
    setValidationErrors(newErrors);

    // Perform real-time validation
    const validationResult = validateConfiguration(updatedFormData);
    if (!validationResult.valid) {
      const fieldErrors: Record<string, string> = {};
      validationResult.errors.forEach(error => {
        if (error.includes('Name')) {
          fieldErrors['name'] = error;
        } else if (error.includes('Parameters')) {
          fieldErrors['parameters'] = error;
        } else if (error.includes('Settings')) {
          fieldErrors['settings'] = error;
        }
      });
      setValidationErrors(fieldErrors);
    }
  };

  /**
   * Handles parameters JSON input change
   * @param value - JSON string value
   */
  const handleParametersChange = (value: string) => {
    try {
      const parsedParameters = value.trim() === '' ? {} : JSON.parse(value);
      setFormData({
        ...formData,
        parameters: parsedParameters
      });
      setParametersJsonError(null);

      // Clear validation error for parameters
      const newErrors = { ...validationErrors };
      delete newErrors['parameters'];
      setValidationErrors(newErrors);
    } catch (err) {
      setParametersJsonError('Invalid JSON format for parameters');
    }
  };

  /**
   * Handles settings JSON input change
   * @param value - JSON string value
   */
  const handleSettingsChange = (value: string) => {
    try {
      const parsedSettings = value.trim() === '' ? {} : JSON.parse(value);
      setFormData({
        ...formData,
        settings: parsedSettings
      });
      setSettingsJsonError(null);

      // Clear validation error for settings
      const newErrors = { ...validationErrors };
      delete newErrors['settings'];
      setValidationErrors(newErrors);
    } catch (err) {
      setSettingsJsonError('Invalid JSON format for settings');
    }
  };

  /**
   * Handles form submission
   * @param e - Form event
   */
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // Validate entire form
    const validationResult = validateConfiguration(formData);
    if (!validationResult.valid) {
      const fieldErrors: Record<string, string> = {};
      validationResult.errors.forEach(error => {
        if (error.includes('Name')) {
          fieldErrors['name'] = error;
        } else if (error.includes('Parameters')) {
          fieldErrors['parameters'] = error;
        } else if (error.includes('Settings')) {
          fieldErrors['settings'] = error;
        }
      });
      setValidationErrors(fieldErrors);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      let savedConfig: Configuration;
      if (configId) {
        // Update existing configuration
        const updateData: UpdateConfigurationRequest = {
          name: formData.name,
          description: formData.description,
          parameters: formData.parameters,
          settings: formData.settings
        };
        savedConfig = await apiClient.updateConfiguration(configId, updateData);
      } else {
        // Create new configuration
        savedConfig = await apiClient.createConfiguration(formData);
      }

      setSuccess(true);
      if (onSave) {
        onSave(savedConfig);
      }

      // Clear form after 2 seconds
      setTimeout(() => {
        setSuccess(false);
        if (!configId) {
          setFormData({
            name: '',
            description: '',
            parameters: {},
            settings: {}
          });
        }
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save configuration');
    } finally {
      setLoading(false);
    }
  };

  const hasValidationErrors = Object.keys(validationErrors).length > 0 || parametersJsonError !== null || settingsJsonError !== null;

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto', padding: '20px' }}>
      <h2>{configId ? 'Edit Configuration' : 'Create Configuration'}</h2>

      {error && (
        <div style={{ color: 'red', marginBottom: '15px', padding: '10px', border: '1px solid red', borderRadius: '4px' }}>
          <p>{error}</p>
          <button onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}

      {success && (
        <div style={{ color: 'green', marginBottom: '15px', padding: '10px', border: '1px solid green', borderRadius: '4px' }}>
          <p>Configuration saved successfully!</p>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        {/* Name Field */}
        <div style={{ marginBottom: '15px' }}>
          <label htmlFor="name" style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
            Name *
          </label>
          <input
            id="name"
            type="text"
            value={formData.name}
            onChange={(e) => handleInputChange('name', e.target.value)}
            placeholder="Enter configuration name"
            style={{
              width: '100%',
              padding: '8px',
              border: validationErrors['name'] ? '2px solid red' : '1px solid #ccc',
              borderRadius: '4px',
              boxSizing: 'border-box'
            }}
          />
          {validationErrors['name'] && (
            <p style={{ color: 'red', fontSize: '12px', marginTop: '5px' }}>{validationErrors['name']}</p>
          )}
        </div>

        {/* Description Field */}
        <div style={{ marginBottom: '15px' }}>
          <label htmlFor="description" style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
            Description
          </label>
          <textarea
            id="description"
            value={formData.description || ''}
            onChange={(e) => handleInputChange('description', e.target.value)}
            placeholder="Enter configuration description (optional)"
            rows={3}
            style={{
              width: '100%',
              padding: '8px',
              border: '1px solid #ccc',
              borderRadius: '4px',
              boxSizing: 'border-box',
              fontFamily: 'Arial, sans-serif'
            }}
          />
        </div>

        {/* Parameters Field */}
        <div style={{ marginBottom: '15px' }}>
          <label htmlFor="parameters" style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
            Parameters (JSON)
          </label>
          <textarea
            id="parameters"
            value={JSON.stringify(formData.parameters, null, 2)}
            onChange={(e) => handleParametersChange(e.target.value)}
            placeholder="Enter parameters as JSON object"
            rows={4}
            style={{
              width: '100%',
              padding: '8px',
              border: parametersJsonError ? '2px solid red' : '1px solid #ccc',
              borderRadius: '4px',
              boxSizing: 'border-box',
              fontFamily: 'monospace'
            }}
          />
          {parametersJsonError && (
            <p style={{ color: 'red', fontSize: '12px', marginTop: '5px' }}>{parametersJsonError}</p>
          )}
          {validationErrors['parameters'] && (
            <p style={{ color: 'red', fontSize: '12px', marginTop: '5px' }}>{validationErrors['parameters']}</p>
          )}
        </div>

        {/* Settings Field */}
        <div style={{ marginBottom: '15px' }}>
          <label htmlFor="settings" style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
            Settings (JSON)
          </label>
          <textarea
            id="settings"
            value={JSON.stringify(formData.settings, null, 2)}
            onChange={(e) => handleSettingsChange(e.target.value)}
            placeholder="Enter settings as JSON object"
            rows={4}
            style={{
              width: '100%',
              padding: '8px',
              border: settingsJsonError ? '2px solid red' : '1px solid #ccc',
              borderRadius: '4px',
              boxSizing: 'border-box',
              fontFamily: 'monospace'
            }}
          />
          {settingsJsonError && (
            <p style={{ color: 'red', fontSize: '12px', marginTop: '5px' }}>{settingsJsonError}</p>
          )}
          {validationErrors['settings'] && (
            <p style={{ color: 'red', fontSize: '12px', marginTop: '5px' }}>{validationErrors['settings']}</p>
          )}
        </div>

        {/* Form Actions */}
        <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
          <button
            type="submit"
            disabled={hasValidationErrors || loading}
            style={{
              padding: '10px 20px',
              backgroundColor: hasValidationErrors || loading ? '#ccc' : '#007bff',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: hasValidationErrors || loading ? 'not-allowed' : 'pointer',
              fontSize: '14px'
            }}
          >
            {loading ? 'Saving...' : configId ? 'Update Configuration' : 'Create Configuration'}
          </button>
          <button
            type="button"
            onClick={() => {
              setFormData({
                name: '',
                description: '',
                parameters: {},
                settings: {}
              });
              setValidationErrors({});
              setParametersJsonError(null);
              setSettingsJsonError(null);
              setError(null);
            }}
            style={{
              padding: '10px 20px',
              backgroundColor: '#6c757d',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '14px'
            }}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
};

