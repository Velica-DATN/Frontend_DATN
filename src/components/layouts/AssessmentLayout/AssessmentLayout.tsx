import React, { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { Spin } from 'antd';

export const AssessmentLayout: React.FC = () => {
  return (
    <div className="velica-assessment-layout-root d-flex flex-column">
      <Suspense
        fallback={
          <div className="d-flex items-center justify-center w-full p-5" style={{ minHeight: '60vh' }}>
            <Spin size="large" />
          </div>
        }
      >
        <Outlet />
      </Suspense>
    </div>
  );
};
