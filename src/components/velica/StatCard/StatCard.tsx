import React from 'react';

interface StatCardProps {
  title: string;
  value: string | number;
  icon?: React.ReactNode;
  accent?: 'blue' | 'green' | 'orange' | 'purple' | 'red';
  trend?: {
    value: string;
    isPositive?: boolean;
    label?: string;
  };
  subtext?: string;
  sparkline?: 'up' | 'down';
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  icon,
  accent = 'blue',
  sparkline,
  onClick,
}) => {
  const accentCardClass = accent !== 'blue' ? `velica-stat-card-${accent}` : '';
  const accentIconClass = accent !== 'blue' ? `velica-stat-icon-${accent}` : '';

  return (
    <div
      onClick={onClick}
      className={`velica-stat-card ${accentCardClass} ${onClick ? 'velica-stat-card-clickable' : ''}`}
    >
      <div className="velica-stat-top">
        {icon && <div className={`velica-stat-icon-box ${accentIconClass}`}>{icon}</div>}
        <span className="velica-stat-title">{title}</span>
      </div>

      <div className="velica-stat-body">
        <div className="velica-stat-value">{value}</div>
        {sparkline === 'up' && (
          <svg className="velica-stat-sparkline" width="40" height="16" viewBox="0 0 44 18" fill="none">
            <path d="M2 15L14 10L24 13L42 3" stroke="#16A34A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        )}
        {sparkline === 'down' && (
          <svg className="velica-stat-sparkline" width="40" height="16" viewBox="0 0 44 18" fill="none">
            <path d="M2 3L14 8L24 5L42 15" stroke="#EF4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        )}
      </div>
    </div>
  );
};
