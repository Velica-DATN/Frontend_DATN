import React from 'react';
import { Button } from 'antd';
import { Inbox } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface EmptyStateProps {
  title?: string;
  description?: string;
  actionText?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionText,
  onAction,
  icon,
}) => {
  const { t } = useTranslation();
  const resolvedTitle = title ?? t('components.emptyState.title');
  const resolvedDesc = description ?? t('components.emptyState.description');

  return (
    <div className="velica-emptystate-container">
      <div className="velica-emptystate-icon-wrap">
        {icon || <Inbox size={28} />}
      </div>
      <h3 className="velica-emptystate-title">
        {resolvedTitle}
      </h3>
      <p className={`velica-emptystate-desc ${actionText ? 'velica-emptystate-desc-with-action' : ''}`}>
        {resolvedDesc}
      </p>
      {actionText && onAction && (
        <Button
          type="primary"
          onClick={onAction}
          className="velica-emptystate-btn"
        >
          {actionText}
        </Button>
      )}
    </div>
  );
};
