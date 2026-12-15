import React from 'react';
import { Button } from 'antd';
import { Inbox } from 'lucide-react';
import { useI18n } from '../../../i18n/I18n';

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
  const { t } = useI18n();
  const resolvedTitle = title ?? t('Không có dữ liệu');
  const resolvedDescription = description ?? t('Hiện chưa có mục nào trong danh sách này.');

  return (
    <div className="velica-emptystate-container">
      <div className="velica-emptystate-icon-wrap">
        {icon || <Inbox size={28} />}
      </div>
      <h3 className="velica-emptystate-title">
        {resolvedTitle}
      </h3>
      <p className={`velica-emptystate-desc ${actionText ? 'velica-emptystate-desc-with-action' : ''}`}>
        {resolvedDescription}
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
