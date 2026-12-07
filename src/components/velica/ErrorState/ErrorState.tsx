import React from 'react';
import { Button } from 'antd';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title,
  message,
  onRetry,
}) => {
  const { t } = useTranslation();
  const resolvedTitle = title ?? t('components.errorState.title');
  const resolvedMsg = message ?? t('components.errorState.message');

  return (
    <div className="velica-errorstate-container">
      <div className="velica-errorstate-icon-wrap">
        <AlertCircle size={24} />
      </div>
      <h3 className="velica-errorstate-title">
        {resolvedTitle}
      </h3>
      <p className={`velica-errorstate-message ${onRetry ? 'velica-errorstate-message-with-retry' : ''}`}>
        {resolvedMsg}
      </p>
      {onRetry && (
        <Button
          danger
          onClick={onRetry}
          icon={<RefreshCw size={14} />}
          className="velica-errorstate-retry-btn"
        >
          {t('components.errorState.retry')}
        </Button>
      )}
    </div>
  );
};
