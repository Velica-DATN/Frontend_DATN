import { LanguageSwitcher } from '../../../i18n/I18n';
import React from 'react';
import { Outlet } from 'react-router-dom';

export const AssessmentLayout: React.FC = () => {
  return (
    <div className="velica-assessment-layout-root d-flex flex-column">
      <div className="d-flex justify-content-end px-3 pt-2"><LanguageSwitcher /></div>
      <Outlet />
    </div>
  );
};
