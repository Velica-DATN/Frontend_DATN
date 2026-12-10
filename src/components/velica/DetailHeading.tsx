import { SystemTooltip } from "./SystemTooltip";
import { useI18n } from "../../i18n/I18n";
import { Space, Typography } from 'antd';
import type { MouseEvent, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

type BreadcrumbLink = { to: string; label: string };

export function DetailHeading({ title, parent, ancestor, returnTo, onParentClick, currentLabel, metadata, actions }: {
  title: string;
  parent?: BreadcrumbLink;
  ancestor?: BreadcrumbLink;
  returnTo?: BreadcrumbLink;
  onParentClick?: (to: string) => void;
  currentLabel?: string;
  metadata?: ReactNode;
  actions?: ReactNode;
}) {
  const { t: translateUI } = useI18n();
  const follow = (event: MouseEvent<HTMLAnchorElement>, to: string) => {
    if (!onParentClick || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onParentClick(to);
  };

  const hasReturnLink = returnTo && returnTo.to !== parent?.to && returnTo.to !== ancestor?.to;

  return <header className="velica-detail-heading">
    {(parent || hasReturnLink) && <div className="velica-detail-navigation">
    {hasReturnLink && <Link className="velica-return-link" to={returnTo.to}>
      <ArrowLeft size={15} aria-hidden />
      {translateUI(returnTo.label)}
    </Link>}
    {parent && <nav aria-label={translateUI("Đường dẫn trang")} className="velica-breadcrumb">
      <ol>
        {ancestor && <li><SystemTooltip title={translateUI(ancestor.label)}><Link to={ancestor.to} onClick={(event) => follow(event, ancestor.to)}>{translateUI(ancestor.label)}</Link></SystemTooltip></li>}
        <li><SystemTooltip title={translateUI(parent.label)}><Link to={parent.to} onClick={(event) => follow(event, parent.to)}>{translateUI(parent.label)}</Link></SystemTooltip></li>
        <SystemTooltip title={currentLabel ? translateUI(currentLabel) : title}><li aria-current="page"><span>{currentLabel ? translateUI(currentLabel) : title}</span></li></SystemTooltip>
      </ol>
    </nav>}
    </div>}
    <div className="velica-page-header">
      <div className="velica-page-header-start">
        <Typography.Title level={1} className="velica-page-title">{title}</Typography.Title>
        {metadata && <Space wrap size={[8, 4]} className="mt-2">{metadata}</Space>}
      </div>
      {actions && <div className="velica-page-header-end">{actions}</div>}
    </div>
  </header>;
}
