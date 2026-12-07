import React from 'react';
import { useTranslation } from 'react-i18next';

export type BadgeStatusType =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'PUBLISHED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'GRADED'
  | 'PENDING'
  | 'PENDING_MANUAL'
  | 'AUTO_GRADED'
  | 'APPROVED'
  | 'REJECTED'
  | 'SUSPENDED'
  | 'ARCHIVED'
  | 'CLOSED'
  | 'ACTIVE'
  | 'INACTIVE'
  | string;

interface StatusBadgeProps {
  status: BadgeStatusType;
  label?: string;
  size?: 'sm' | 'md';
}

const STATUS_CLASS_MAP: Record<string, string> = {
  DRAFT: 'velica-badge-draft',
  SCHEDULED: 'velica-badge-scheduled',
  PUBLISHED: 'velica-badge-published',
  IN_PROGRESS: 'velica-badge-in_progress',
  COMPLETED: 'velica-badge-completed',
  GRADED: 'velica-badge-graded',
  AUTO_GRADED: 'velica-badge-auto_graded',
  PENDING: 'velica-badge-pending',
  PENDING_MANUAL: 'velica-badge-pending_manual',
  APPROVED: 'velica-badge-approved',
  REJECTED: 'velica-badge-rejected',
  SUSPENDED: 'velica-badge-rejected',
  ARCHIVED: 'velica-badge-closed',
  CLOSED: 'velica-badge-closed',
  ACTIVE: 'velica-badge-active',
  INACTIVE: 'velica-badge-inactive',
  SUBMITTED: 'velica-badge-completed',
  TIMED_OUT: 'velica-badge-rejected',
  NOT_STARTED: 'velica-badge-draft',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, label, size = 'md' }) => {
  const { t } = useTranslation();
  const normalizedKey = status.toUpperCase();
  const badgeClass = STATUS_CLASS_MAP[normalizedKey] || 'velica-badge-draft';

  const translatedLabel = t(`statuses.${normalizedKey}`, { defaultValue: status });
  const displayText = label || translatedLabel;
  const isSm = size === 'sm';

  return (
    <span
      className={`velica-badge-pill ${isSm ? 'velica-badge-pill-sm' : 'velica-badge-pill-md'} ${badgeClass}`}
    >
      {displayText}
    </span>
  );
};
