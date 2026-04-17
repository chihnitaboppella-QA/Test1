
/**
 * ResultsViewer Component
 * Displays detailed test execution results including status, logs, metrics, and navigation between test runs
 */

import React, { useState, useEffect } from 'react';
import { ApiClient } from '../services/apiClient';
import { TestRun } from '../models/testRun';
import { ExecutionLogsViewer } from './ExecutionLogsViewer';
import { PerformanceMetricsDisplay } from './PerformanceMetricsDisplay';

/**
 * Props interface for ResultsViewer component
 */
interface ResultsViewerProps {
  apiClient: ApiClient;
  testRunId: string;
  configurationId: string;
}

/**
 * ResultsViewer functional component
 * Displays detailed test execution results with navigation between test runs
 *
 * @param props - Component props containing apiClient, testRunId, and configurationId
 * @returns JSX.Element
 */
export const ResultsViewer: React.FC<ResultsViewerProps> = ({ apiClient, testRunId, configurationId }) => {
  const [testRun, setTestRun] = useState<TestRun | null>(null);
  const [allTestRuns, setAllTestRuns] = useState<TestRun[]>([]);
  const [currentRunIndex, setCurrentRunIndex] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  /**
   * Fetches test run data and all test runs for the configuration on component mount
   */
  useEffect(() => {
    const fetchTestRunData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Fetch current test run
        const currentTestRun = await apiClient.getTestStatus(testRunId);
        setTestRun(currentTestRun);

        // Fetch all test runs for the configuration
        const testRuns = await apiClient.listTestRuns(configurationId);
        setAllTestRuns(testRuns);

        // Find current run index in the array
        const runIndex = testRuns.findIndex((run) => run.id === testRunId);
        if (runIndex !== -1) {
          setCurrentRunIndex(runIndex);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch test run data');
      } finally {
        setLoading(false);
      }
    };

    fetchTestRunData();
  }, [testRunId, configurationId, apiClient]);

  /**
   * Handles navigation to previous test run
   */
  const handlePreviousRun = async () => {
    if (currentRunIndex > 0) {
      const newIndex = currentRunIndex - 1;
      setCurrentRunIndex(newIndex);
      try {
        const previousRun = allTestRuns[newIndex];
        const fetchedRun = await apiClient.getTestStatus(previousRun.id);
        setTestRun(fetchedRun);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch previous test run');
      }
    }
  };

  /**
   * Handles navigation to next test run
   */
  const handleNextRun = async () => {
    if (currentRunIndex < allTestRuns.length - 1) {
      const newIndex = currentRunIndex + 1;
      setCurrentRunIndex(newIndex);
      try {
        const nextRun = allTestRuns[newIndex];
        const fetchedRun = await apiClient.getTestStatus(nextRun.id);
        setTestRun(fetchedRun);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch next test run');
      }
    }
  };

  /**
   * Handles re-execution of the test
   */
  const handleReexecute = async () => {
    try {
      setLoading(true);
      setError(null);
      const result = await apiClient.executeTest(configurationId);
      // Navigate to new test run results
      const newTestRun = await apiClient.getTestStatus(result.testRunId);
      setTestRun(newTestRun);
      // Refresh all test runs
      const testRuns = await apiClient.listTestRuns(configurationId);
      setAllTestRuns(testRuns);
      const runIndex = testRuns.findIndex((run) => run.id === result.testRunId);
      if (runIndex !== -1) {
        setCurrentRunIndex(runIndex);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to re-execute test');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Formats date to readable string
   */
  const formatDate = (date: Date | undefined): string => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleString();
  };

  /**
   * Renders loading indicator
   */
  if (loading) {
    return (
      <div style={{ padding: '24px', textAlign: 'center' }}>
        <p style={{ fontSize: '16px', color: '#666' }}>Loading test results...</p>
      </div>
    );
  }

  /**
   * Renders error message with retry button
   */
  if (error) {
    return (
      <div style={{ padding: '24px', backgroundColor: '#ffebee', borderRadius: '4px', border: '1px solid #ef5350' }}>
        <p style={{ color: '#c62828', margin: '0 0 12px 0' }}>Error: {error}</p>
        <button
          onClick={() => window.location.reload()}
          style={{
            padding: '8px 16px',
            backgroundColor: '#1976d2',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '14px'
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  if (!testRun) {
    return (
      <div style={{ padding: '24px', textAlign: 'center' }}>
        <p style={{ fontSize: '16px', color: '#666' }}>No test run data available</p>
      </div>
    );
  }

  return (
    <div style={{ padding: '24px' }}>
      {/* Overall Status Badge */}
      <div style={{ marginBottom: '24px' }}>
        <div
          style={{
            display: 'inline-block',
            padding: '12px 24px',
            borderRadius: '4px',
            fontSize: '18px',
            fontWeight: '600',
            backgroundColor:
              testRun.status === 'completed'
                ? '#c8e6c9'
                : testRun.status === 'failed'
                  ? '#ffcdd2'
                  : testRun.status === 'running'
                    ? '#bbdefb'
                    : '#f0f0f0',
            color:
              testRun.status === 'completed'
                ? '#2e7d32'
                : testRun.status === 'failed'
                  ? '#c62828'
                  : testRun.status === 'running'
                    ? '#1565c0'
                    : '#666'
          }}
        >
          Status: {testRun.status.toUpperCase()}
        </div>
      </div>

      {/* Completion Timestamp */}
      <div style={{ marginBottom: '24px', padding: '12px', backgroundColor: '#f5f5f5', borderRadius: '4px' }}>
        <p style={{ margin: '0 0 8px 0', fontSize: '14px', fontWeight: '600', color: '#333' }}>Execution Details</p>
        <p style={{ margin: '4px 0', fontSize: '13px', color: '#666' }}>
          Started: {formatDate(testRun.startedAt)}
        </p>
        <p style={{ margin: '4px 0', fontSize: '13px', color: '#666' }}>
          Completed: {formatDate(testRun.completedAt)}
        </p>
        {testRun.executionDuration && (
          <p style={{ margin: '4px 0', fontSize: '13px', color: '#666' }}>
            Duration: {(testRun.executionDuration / 1000).toFixed(2)}s
          </p>
        )}
      </div>

      {/* Execution Logs Viewer */}
      <ExecutionLogsViewer logs={testRun.resultSummary?.logs as any} />

      {/* Performance Metrics Display */}
      <PerformanceMetricsDisplay metrics={testRun.resultSummary?.metrics as any} />

      {/* Error Details Section */}
      {testRun.errorDetails && (
        <div style={{ marginTop: '24px', padding: '12px', backgroundColor: '#ffebee', borderRadius: '4px', border: '1px solid #ef5350' }}>
          <h3 style={{ margin: '0 0 12px 0', fontSize: '16px', fontWeight: '600', color: '#c62828' }}>Error Details</h3>
          <p style={{ margin: '0 0 8px 0', fontSize: '13px', color: '#666' }}>{testRun.errorDetails}</p>
          {testRun.resultSummary?.stackTrace && (
            <details style={{ marginTop: '8px' }}>
              <summary style={{ cursor: 'pointer', color: '#1976d2' }}>Stack Trace</summary>
              <pre
                style={{
                  backgroundColor: '#f5f5f5',
                  padding: '8px',
                  borderRadius: '3px',
                  overflow: 'auto',
                  fontSize: '11px',
                  margin: '8px 0 0 0'
                }}
              >
                {testRun.resultSummary.stackTrace}
              </pre>
            </details>
          )}
        </div>
      )}

      {/* Navigation Controls */}
      <div style={{ marginTop: '24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <button
          onClick={handlePreviousRun}
          disabled={currentRunIndex === 0}
          style={{
            padding: '8px 16px',
            backgroundColor: currentRunIndex === 0 ? '#ccc' : '#1976d2',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: currentRunIndex === 0 ? 'not-allowed' : 'pointer',
            fontSize: '14px'
          }}
        >
          Previous Run
        </button>

        <span style={{ fontSize: '14px', fontWeight: '600', color: '#666' }}>
          Run {currentRunIndex + 1} of {allTestRuns.length}
        </span>

        <button
          onClick={handleNextRun}
          disabled={currentRunIndex >= allTestRuns.length - 1}
          style={{
            padding: '8px 16px',
            backgroundColor: currentRunIndex >= allTestRuns.length - 1 ? '#ccc' : '#1976d2',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: currentRunIndex >= allTestRuns.length - 1 ? 'not-allowed' : 'pointer',
            fontSize: '14px'
          }}
        >
          Next Run
        </button>
      </div>

      {/* Re-execute Test Button */}
      <div style={{ marginTop: '16px', textAlign: 'center' }}>
        <button
          onClick={handleReexecute}
          style={{
            padding: '10px 24px',
            backgroundColor: '#4caf50',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '14px',
            fontWeight: '600'
          }}
        >
          Re-execute Test
        </button>
      </div>
    </div>
  );
};

