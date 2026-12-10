import { Space, Typography } from 'antd';
import type { MouseEvent, ReactNode } from 'react';
import { Link } from 'react-router-dom';

type BreadcrumbLink = { to: string; label: string };

export function DetailHeading({ title, parent, ancestor, onParentClick, currentLabel, metadata, actions }: {
  title: string;
  parent?: BreadcrumbLink;
  ancestor?: BreadcrumbLink;
  onParentClick?: (to: string) => void;
  currentLabel?: string;
  metadata?: ReactNode;
  actions?: ReactNode;
}) {
  const follow = (event: MouseEvent<HTMLAnchorElement>, to: string) => {
    if (!onParentClick || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onParentClick(to);
  };

  return <header className="velica-detail-heading">
    {parent && <nav aria-label="Đường dẫn trang" className="velica-breadcrumb">
      <ol>
        {ancestor && <li><Link to={ancestor.to} title={ancestor.label} onClick={(event) => follow(event, ancestor.to)}>{ancestor.label}</Link></li>}
        <li><Link to={parent.to} title={parent.label} onClick={(event) => follow(event, parent.to)}>{parent.label}</Link></li>
        <li aria-current="page" title={currentLabel ?? title}><span>{currentLabel ?? title}</span></li>
      </ol>
    </nav>}
    <div className="velica-page-header">
      <div className="velica-page-header-start">
        <Typography.Title level={1} className="velica-page-title">{title}</Typography.Title>
        {metadata && <Space wrap size={[8, 4]} className="mt-2">{metadata}</Space>}
      </div>
      {actions && <div className="velica-page-header-end">{actions}</div>}
    </div>
  </header>;
}
