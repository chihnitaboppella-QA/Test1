
/**
 * ExecutionLogsViewer Component
 * Displays detailed test execution logs with step names, assertions, status, and error details
 */

import React, { useState, useMemo } from 'react';
import { TestRunLog } from '../models/testRun';

/**
 * Props interface for ExecutionLogsViewer component
 */
interface ExecutionLogsViewerProps {
  logs?: TestRunLog[];
}

/**
 * ExecutionLogsViewer functional component
 * Renders a list of test execution logs with status indicators and error details
 *
 * @param props - Component props containing logs array
 * @returns JSX.Element
 */
export const ExecutionLogsViewer: React.FC<ExecutionLogsViewerProps> = ({ logs = [] }) => {
  // State for filter status (all, passed, failed)
  const [filterStatus, setFilterStatus] = useState<'all' | 'passed' | 'failed'>('all');
  
  // State for search query
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  // State for expanded log ID (null means no log is expanded)
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  // Memoized filtered logs based on status filter and search query
  const filteredLogs = useMemo(() => {
    let result = [...logs];
    
    // Filter by status if not 'all'
    if (filterStatus !== 'all') {
      result = result.filter(log => log.status === filterStatus);
    }
    
    // Filter by search query (case-insensitive substring match on stepName and errorMessage)
    if (searchQuery.trim() !== '') {
      const query = searchQuery.toLowerCase();
      result = result.filter(log => 
        log.stepName.toLowerCase().includes(query) || 
        (log.errorMessage && log.errorMessage.toLowerCase().includes(query))
      );
    }
    
    // Return logs in reverse chronological order (newest first)
    return result.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [logs, filterStatus, searchQuery]);

  // Calculate summary statistics
  const passedCount = logs.filter(log => log.status === 'passed').length;
  const failedCount = logs.filter(log => log.status === 'failed').length;

  // Handle filter status change
  const handleFilterChange = (status: 'all' | 'passed' | 'failed') => {
    setFilterStatus(status);
  };

  // Handle search query change
  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(event.target.value);
  };

  // Handle expand/collapse toggle for detailed error information
  const handleToggleExpand = (logId: string) => {
    setExpandedLogId(expandedLogId === logId ? null : logId);
  };

  if (!logs || logs.length === 0) {
    return (
      <div style={{ padding: '16px', backgroundColor: '#f5f5f5', borderRadius: '4px' }}>
        <p style={{ color: '#666', margin: 0 }}>No execution logs available</p>
      </div>
    );
  }

  return (
    <div style={{ marginTop: '16px' }}>
      <h3 style={{ marginTop: 0, marginBottom: '16px', fontSize: '16px', fontWeight: '600' }}>Execution Logs</h3>
      
      {/* Filter buttons with visual indication of selected filter */}
      <div style={{ marginBottom: '16px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <button
          onClick={() => handleFilterChange('all')}
          style={{
            padding: '8px 16px',
            borderRadius: '4px',
            border: 'none',
            cursor: 'pointer',
            backgroundColor: filterStatus === 'all' ? '#1976d2' : '#e0e0e0',
            color: filterStatus === 'all' ? '#fff' : '#333',
            fontWeight: filterStatus === 'all' ? '600' : '400',
            fontSize: '14px',
            transition: 'all 0.2s ease'
          }}
        >
          All
        </button>
        <button
          onClick={() => handleFilterChange('passed')}
          style={{
            padding: '8px 16px',
            borderRadius: '4px',
            border: 'none',
            cursor: 'pointer',
            backgroundColor: filterStatus === 'passed' ? '#4caf50' : '#e0e0e0',
            color: filterStatus === 'passed' ? '#fff' : '#333',
            fontWeight: filterStatus === 'passed' ? '600' : '400',
            fontSize: '14px',
            transition: 'all 0.2s ease'
          }}
        >
          Passed
        </button>
        <button
          onClick={() => handleFilterChange('failed')}
          style={{
            padding: '8px 16px',
            borderRadius: '4px',
            border: 'none',
            cursor: 'pointer',
            backgroundColor: filterStatus === 'failed' ? '#f44336' : '#e0e0e0',
            color: filterStatus === 'failed' ? '#fff' : '#333',
            fontWeight: filterStatus === 'failed' ? '600' : '400',
            fontSize: '14px',
            transition: 'all 0.2s ease'
          }}
        >
          Failed
        </button>
      </div>

      {/* Search input field */}
      <div style={{ marginBottom: '16px' }}>
        <input
          type="text"
          placeholder="Search logs by step name or error message"
          value={searchQuery}
          onChange={handleSearchChange}
          style={{
            width: '100%',
            padding: '10px 12px',
            borderRadius: '4px',
            border: '1px solid #ddd',
            fontSize: '14px',
            boxSizing: 'border-box',
            fontFamily: 'inherit'
          }}
        />
      </div>

      {/* Summary statistics */}
      <div style={{ marginBottom: '16px', display: 'flex', gap: '24px', fontSize: '14px' }}>
        <div>
          <span style={{ fontWeight: '600', color: '#333' }}>Total:</span>
          <span style={{ marginLeft: '8px', color: '#666' }}>{logs.length}</span>
        </div>
        <div>
          <span style={{ fontWeight: '600', color: '#4caf50' }}>Passed:</span>
          <span style={{ marginLeft: '8px', color: '#666' }}>{passedCount}</span>
        </div>
        <div>
          <span style={{ fontWeight: '600', color: '#f44336' }}>Failed:</span>
          <span style={{ marginLeft: '8px', color: '#666' }}>{failedCount}</span>
        </div>
      </div>

      {/* Logs list or 'No logs found' message */}
      {filteredLogs.length === 0 ? (
        <div style={{ padding: '16px', backgroundColor: '#f5f5f5', borderRadius: '4px', textAlign: 'center' }}>
          <p style={{ color: '#666', margin: 0 }}>No logs found</p>
        </div>
      ) : (
        <div style={{ border: '1px solid #ddd', borderRadius: '4px', overflow: 'hidden' }}>
          {filteredLogs.map((log, index) => {
            const isExpanded = expandedLogId === log.id;
            return (
              <div
                key={log.id || index}
                style={{
                  padding: '12px',
                  borderBottom: index < filteredLogs.length - 1 ? '1px solid #eee' : 'none',
                  backgroundColor: log.status === 'passed' ? '#f0f8f0' : '#fff8f0'
                }}
              >
                {/* Log header with step name, status badge, and expand/collapse button */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
                    <span
                      style={{
                        display: 'inline-block',
                        width: '12px',
                        height: '12px',
                        borderRadius: '50%',
                        backgroundColor: log.status === 'passed' ? '#4caf50' : '#f44336',
                        marginRight: '8px'
                      }}
                    />
                    <strong style={{ fontSize: '14px' }}>{log.stepName}</strong>
                    <span
                      style={{
                        marginLeft: '8px',
                        padding: '2px 8px',
                        borderRadius: '3px',
                        fontSize: '12px',
                        backgroundColor: log.status === 'passed' ? '#c8e6c9' : '#ffcdd2',
                        color: log.status === 'passed' ? '#2e7d32' : '#c62828'
                      }}
                    >
                      {log.status.toUpperCase()}
                    </span>
                  </div>
                  {/* Expand/collapse button */}
                  <button
                    onClick={() => handleToggleExpand(log.id)}
                    style={{
                      padding: '4px 12px',
                      marginLeft: '12px',
                      borderRadius: '3px',
                      border: '1px solid #ddd',
                      backgroundColor: '#fff',
                      cursor: 'pointer',
                      fontSize: '12px',
                      fontWeight: '500',
                      color: '#1976d2',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    {isExpanded ? '▼ Collapse' : '▶ Expand'}
                  </button>
                </div>

                {/* Collapsed view: show timestamp and assertion */}
                {!isExpanded && (
                  <div style={{ marginLeft: '20px', fontSize: '13px', color: '#555' }}>
                    <p style={{ margin: '4px 0', fontFamily: 'monospace' }}>Assertion: {log.assertion}</p>
                    <p style={{ margin: '4px 0', fontSize: '12px', color: '#999' }}>
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                )}

                {/* Expanded view: show full details including error message and stack trace */}
                {isExpanded && (
                  <div style={{ marginLeft: '20px', fontSize: '13px', color: '#555', marginTop: '12px' }}>
                    <div style={{ marginBottom: '12px' }}>
                      <p style={{ margin: '4px 0', fontWeight: '600', color: '#333' }}>Assertion:</p>
                      <p style={{ margin: '4px 0', fontFamily: 'monospace', backgroundColor: '#f5f5f5', padding: '8px', borderRadius: '3px' }}>
                        {log.assertion}
                      </p>
                    </div>
                    {log.errorMessage && (
                      <div style={{ marginBottom: '12px' }}>
                        <p style={{ margin: '4px 0', fontWeight: '600', color: '#d32f2f' }}>Error Message:</p>
                        <p style={{ margin: '4px 0', color: '#d32f2f', backgroundColor: '#ffebee', padding: '8px', borderRadius: '3px' }}>
                          {log.errorMessage}
                        </p>
                      </div>
                    )}
                    {log.stackTrace && (
                      <div style={{ marginBottom: '12px' }}>
                        <p style={{ margin: '4px 0', fontWeight: '600', color: '#333' }}>Stack Trace:</p>
                        <pre
                          style={{
                            backgroundColor: '#f5f5f5',
                            padding: '8px',
                            borderRadius: '3px',
                            overflow: 'auto',
                            fontSize: '11px',
                            margin: '4px 0',
                            border: '1px solid #ddd'
                          }}
                        >
                          {log.stackTrace}
                        </pre>
                      </div>
                    )}
                    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #eee' }}>
                      <p style={{ margin: '0', fontSize: '12px', color: '#999' }}>
                        {new Date(log.timestamp).toLocaleString()}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

