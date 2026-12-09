import { Button, Space, Typography } from 'antd';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';

export function DetailHeading({ title, backTo, backLabel, metadata, actions }: {
  title: string;
  backTo?: string;
  backLabel?: string;
  metadata?: ReactNode;
  actions?: ReactNode;
}) {
  const navigate = useNavigate();
  return <header className="mb-3">
    {backTo && <div className="velica-back-nav-bar">
      <Button type="text" className="velica-back-btn" icon={<ArrowLeft size={14} />} onClick={() => navigate(backTo)}>
        {backLabel ?? 'Quay lại danh sách'}
      </Button>
    </div>}
    <div className="velica-page-header d-flex flex-wrap gap-3 align-items-start">
      <div style={{ minWidth: 0 }}>
        <Typography.Title level={4} className="velica-page-title m-0" style={{ overflowWrap: 'anywhere' }}>{title}</Typography.Title>
        {metadata && <Space wrap size={[8, 4]} className="mt-2">{metadata}</Space>}
      </div>
      {actions && <Space wrap>{actions}</Space>}
    </div>
  </header>;
}
