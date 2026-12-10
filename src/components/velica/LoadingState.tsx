import { Skeleton, Spin } from 'antd';

type LoadingStateProps = {
  label: string;
  variant?: 'page' | 'content' | 'table' | 'inline';
};

export function LoadingState({ label, variant = 'content' }: LoadingStateProps) {
  if (variant === 'inline') {
    return <div className="velica-loading-inline" role="status">
      <span aria-hidden="true"><Spin size="small" /></span>
      <span>{label}</span>
    </div>;
  }

  return <div className={`velica-loading-state velica-loading-state--${variant}`} role="status">
    <span className="visually-hidden">{label}</span>
    <div aria-hidden="true">
      {variant === 'page' && <Skeleton active title paragraph={false} />}
      {variant === 'table' && <div className="velica-loading-table-head" />}
      <div className="velica-loading-body">
        <Skeleton active title={variant !== 'table'} paragraph={{ rows: variant === 'content' ? 3 : 5 }} />
      </div>
    </div>
  </div>;
}
