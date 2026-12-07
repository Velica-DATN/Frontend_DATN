import React from 'react';
import { Button } from 'antd';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';

export interface PageBackBarProps {
  /** Fallback route when user lands directly with no browser history, or forced target when strictFallback is true */
  fallbackTo?: string;
  /** Force navigating to fallbackTo instead of browser history -1 */
  strictFallback?: boolean;
  /** Optional custom label (defaults to common.back) */
  label?: string;
  /** Optional right-aligned actions on the top bar */
  extra?: React.ReactNode;
}

/**
 * Shared K12Online-style top navigation bar with a back button on the left
 * and optional primary page actions on the right.
 */
export const PageBackBar: React.FC<PageBackBarProps> = ({
  fallbackTo = ROUTE_PATHS.HOME,
  strictFallback = false,
  label,
  extra,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const handleBack = () => {
    const historyIdx = typeof window !== 'undefined' ? window.history.state?.idx : 0;
    if (!strictFallback && typeof historyIdx === 'number' && historyIdx > 0) {
      navigate(-1);
      return;
    }
    navigate(fallbackTo);
  };

  return (
    <div className="velica-back-nav-bar">
      <Button
        type="text"
        icon={<ArrowLeft size={14} />}
        onClick={handleBack}
        className="velica-back-btn"
      >
        {label || t('common.back')}
      </Button>
      {extra ? <div className="d-flex items-center gap-2 flex-wrap">{extra}</div> : null}
    </div>
  );
};
