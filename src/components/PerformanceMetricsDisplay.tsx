
/**
 * PerformanceMetricsDisplay Component
 * Displays performance metrics from test execution including latency, throughput, and resource usage
 */

import React from 'react';
import { TestRunMetric } from '../models/testRun';

/**
 * Props interface for PerformanceMetricsDisplay component
 */
interface PerformanceMetricsDisplayProps {
  metrics?: TestRunMetric[];
}

/**
 * PerformanceMetricsDisplay functional component
 * Renders a list of performance metrics with values and units
 *
 * @param props - Component props containing metrics array
 * @returns JSX.Element
 */
export const PerformanceMetricsDisplay: React.FC<PerformanceMetricsDisplayProps> = ({ metrics = [] }) => {
  if (!metrics || metrics.length === 0) {
    return (
      <div style={{ padding: '16px', backgroundColor: '#f5f5f5', borderRadius: '4px' }}>
        <p style={{ color: '#666', margin: 0 }}>No performance metrics available</p>
      </div>
    );
  }

  // Group metrics by category for better organization
  const groupedMetrics: Record<string, TestRunMetric[]> = {};
  metrics.forEach((metric) => {
    const category = metric.metricName.split('_')[0] || 'Other';
    if (!groupedMetrics[category]) {
      groupedMetrics[category] = [];
    }
    groupedMetrics[category].push(metric);
  });

  return (
    <div style={{ marginTop: '16px' }}>
      <h3 style={{ marginTop: 0, marginBottom: '12px', fontSize: '16px', fontWeight: '600' }}>Performance Metrics</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '12px' }}>
        {Object.entries(groupedMetrics).map(([category, categoryMetrics]) => (
          <div
            key={category}
            style={{
              border: '1px solid #ddd',
              borderRadius: '4px',
              padding: '12px',
              backgroundColor: '#fafafa'
            }}
          >
            <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', fontWeight: '600', color: '#333' }}>
              {category}
            </h4>
            <div>
              {categoryMetrics.map((metric, index) => (
                <div
                  key={metric.id || index}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 0',
                    borderBottom: index < categoryMetrics.length - 1 ? '1px solid #eee' : 'none'
                  }}
                >
                  <div>
                    <p style={{ margin: '0 0 4px 0', fontSize: '13px', fontWeight: '500', color: '#555' }}>
                      {metric.metricName}
                    </p>
                    <p style={{ margin: 0, fontSize: '11px', color: '#999' }}>
                      {new Date(metric.timestamp).toLocaleString()}
                    </p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <p style={{ margin: 0, fontSize: '14px', fontWeight: '600', color: '#1976d2' }}>
                      {metric.metricValue.toFixed(2)}
                    </p>
                    <p style={{ margin: '4px 0 0 0', fontSize: '11px', color: '#999' }}>{metric.unit}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

