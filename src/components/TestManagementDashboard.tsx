
/**
 * TestManagementDashboard Component
 * Displays a list of all test configurations with their names, status, and recent test run summaries
 * Provides CRUD operations for managing configurations
 */

import React, { useState, useEffect } from 'react';
import { ApiClient } from '../services/apiClient';
import { Configuration } from '../models/configuration';
import { TestRun } from '../models/testRun';

/**
 * Props interface for TestManagementDashboard component
 */
interface TestManagementDashboardProps {
  apiClient: ApiClient;
}

/**
 * TestManagementDashboard functional component
 * Fetches and displays test configurations with edit, delete, and create actions
 *
 * @param props - Component props containing apiClient instance
 * @returns JSX.Element
 */
export const TestManagementDashboard: React.FC<TestManagementDashboardProps> = ({ apiClient }) => {
  const [configurations, setConfigurations] = useState<Configuration[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [testRunData, setTestRunData] = useState<Record<string, TestRun | null>>({});
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ configId: string; configName: string } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  /**
   * Fetches configurations from API on component mount
   */
  const fetchConfigurations = async () => {
    try {
      setLoading(true);
      setError(null);
      const fetchedConfigurations = await apiClient.listConfigurations();
      setConfigurations(fetchedConfigurations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch configurations');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Fetches test run data for a specific configuration
   * This would typically fetch the most recent test run for the configuration
   */
  const fetchTestRunData = async (configId: string) => {
    try {
      // Note: This is a placeholder for fetching test run data
      // In a real implementation, you would have an API endpoint to fetch test runs by configuration ID
      // For now, we'll set it to null to indicate no test run data is available
      setTestRunData(prev => ({ ...prev, [configId]: null }));
    } catch (err) {
      console.error(`Failed to fetch test run data for config ${configId}:`, err);
    }
  };

  /**
   * Effect hook to fetch configurations on component mount
   */
  useEffect(() => {
    fetchConfigurations();
  }, []);

  /**
   * Effect hook to fetch test run data for each configuration
   */
  useEffect(() => {
    configurations.forEach(config => {
      fetchTestRunData(config.id);
    });
  }, [configurations]);

  /**
   * Handles configuration deletion with confirmation
   */
  const handleDeleteConfiguration = async () => {
    if (!deleteConfirmation) return;

    try {
      setDeleteError(null);
      await apiClient.deleteConfiguration(deleteConfirmation.configId);
      setConfigurations(prev => prev.filter(config => config.id !== deleteConfirmation.configId));
      setDeleteConfirmation(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete configuration');
    }
  };

  /**
   * Handles navigation to configuration editor for creating new configuration
   */
  const handleCreateNewConfiguration = () => {
    // In a real implementation, this would navigate to the ConfigurationEditor component
    // For now, we'll just log the action
    console.log('Navigate to ConfigurationEditor for creating new configuration');
  };

  /**
   * Handles navigation to configuration editor for editing existing configuration
   */
  const handleEditConfiguration = (configId: string) => {
    // In a real implementation, this would navigate to the ConfigurationEditor component with configId
    console.log(`Navigate to ConfigurationEditor for editing configuration: ${configId}`);
  };

  /**
   * Formats date to readable string
   */
  const formatDate = (date: Date | string): string => {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    return dateObj.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  // Render loading indicator
  if (loading) {
    return (
      <div className="test-management-dashboard loading">
        <p>Loading configurations...</p>
      </div>
    );
  }

  // Render error message with retry button
  if (error) {
    return (
      <div className="test-management-dashboard error">
        <p>Error: {error}</p>
        <button onClick={fetchConfigurations} className="retry-button">
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="test-management-dashboard">
      <div className="dashboard-header">
        <h1>Test Management Dashboard</h1>
        <button onClick={handleCreateNewConfiguration} className="create-button">
          Create New Configuration
        </button>
      </div>

      {configurations.length === 0 ? (
        <div className="no-configurations">
          <p>No configurations found. Create one to get started.</p>
        </div>
      ) : (
        <table className="configurations-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Status</th>
              <th>Created Date</th>
              <th>Last Run Date</th>
              <th>Pass Count</th>
              <th>Fail Count</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {configurations.map(config => {
              const testRun = testRunData[config.id];
              const lastRunDate = testRun?.completedAt ? formatDate(testRun.completedAt) : 'N/A';
              const passCount = testRun?.resultSummary?.passCount || 0;
              const failCount = testRun?.resultSummary?.failCount || 0;

              return (
                <tr key={config.id}>
                  <td>{config.name}</td>
                  <td>
                    <span className={`status-badge status-${config.status}`}>
                      {config.status}
                    </span>
                  </td>
                  <td>{formatDate(config.createdAt)}</td>
                  <td>{lastRunDate}</td>
                  <td>{passCount}</td>
                  <td>{failCount}</td>
                  <td>
                    <button
                      onClick={() => handleEditConfiguration(config.id)}
                      className="action-button edit-button"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => setDeleteConfirmation({ configId: config.id, configName: config.name })}
                      className="action-button delete-button"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {/* Delete Confirmation Dialog */}
      {deleteConfirmation && (
        <div className="confirmation-dialog-overlay">
          <div className="confirmation-dialog">
            <h2>Confirm Deletion</h2>
            <p>Are you sure you want to delete the configuration "{deleteConfirmation.configName}"?</p>
            {deleteError && <p className="error-message">{deleteError}</p>}
            <div className="dialog-actions">
              <button onClick={handleDeleteConfiguration} className="confirm-button">
                Delete
              </button>
              <button
                onClick={() => {
                  setDeleteConfirmation(null);
                  setDeleteError(null);
                }}
                className="cancel-button"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

