import { Button, Modal, Table, type TableProps } from 'antd';
import { isValidElement, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useListViewState } from '../../router/useListViewState';
import { LoadingState } from './LoadingState';

type RecordColumn<Row extends object> = NonNullable<TableProps<Row>['columns']>[number];

type RecordTableProps<Row extends object> = TableProps<Row> & {
  embedded?: boolean;
  keepHorizontal?: boolean;
  primaryColumn?: string;
};

const numberColumnWidth = 52;
const detailsColumnWidth = 74;

function columnName<Row extends object>(column: RecordColumn<Row>) {
  return typeof column.title === 'string' ? column.title : String(column.key ?? '');
}

export function RecordTable<Row extends object>({
  pagination, locale, columns, onChange, scroll, loading, embedded = false,
  keepHorizontal = false, primaryColumn, ...props
}: RecordTableProps<Row>) {
  const container = useRef<HTMLDivElement>(null);
  const [availableWidth, setAvailableWidth] = useState(0);
  const [rowDetails, setRowDetails] = useState<{ record: Row; index: number; columns: RecordColumn<Row>[] }>();
  const paging = pagination === false ? undefined : pagination;
  const tableId = columns?.map(columnName).join('|');
  const [page, setPage] = useListViewState(`table:${tableId}:page`, paging?.defaultCurrent ?? 1);
  const [size, setSize] = useListViewState(`table:${tableId}:size`, paging?.defaultPageSize ?? 8);
  const pageSize = paging?.pageSize ?? size;
  const total = paging?.total ?? props.dataSource?.length ?? 0;
  const currentPage = Math.min(paging?.current ?? page, Math.max(1, Math.ceil(total / pageSize)));
  const isLoading = typeof loading === 'object' ? Boolean(loading.spinning ?? true) : Boolean(loading);
  const showSkeleton = isLoading && !props.dataSource?.length;
  const offset = pagination === false ? 0 : (currentPage - 1) * pageSize;
  const horizontalWidth = typeof scroll?.x === 'number' ? scroll.x + numberColumnWidth : undefined;
  const canFit = !keepHorizontal && !props.summary && Boolean(horizontalWidth);

  useLayoutEffect(() => {
    const element = container.current;
    if (!canFit || !element) return;
    const measure = () => setAvailableWidth(element.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [canFit]);

  const narrow = canFit && availableWidth > 0 && (horizontalWidth ?? 0) > availableWidth;
  const primary = (primaryColumn ? columns?.find((column) => columnName(column) === primaryColumn || column.key === primaryColumn) : undefined)
    ?? columns?.[0];
  let remaining = availableWidth - numberColumnWidth - detailsColumnWidth - 124
    - (props.rowSelection ? 48 : 0) - (props.expandable ? 48 : 0);
  const visible = new Set(primary ? [primary] : []);
  if (narrow && columns) {
    const priority = (name: string) => /Thao tác|Dòng$|Trạng thái|Tình trạng|Điểm|Lịch/.test(name) ? 0 : 1;
    const secondary = columns.filter((column) => column !== primary)
      .sort((a, b) => priority(columnName(a)) - priority(columnName(b)));
    for (const column of secondary) {
      const width = typeof column.width === 'number' ? column.width : 144;
      if (width > remaining) continue;
      visible.add(column);
      remaining -= width;
    }
  }
  const hidden = narrow ? columns?.filter((column) => !visible.has(column)) ?? [] : [];
  const compact = hidden.length > 0;
  const displayColumns = narrow
    ? columns?.filter((column) => visible.has(column)).map((column) =>
      column === primary ? { ...column, width: undefined, fixed: undefined } :
        { ...column, width: column.width ?? 144, fixed: undefined })
    : columns;
  const tableColumns: TableProps<Row>['columns'] = displayColumns ? [{
    title: 'STT', key: 'row-number', width: numberColumnWidth, align: 'center', className: 'velica-row-number',
    render: (_value, _record, index) => offset + index + 1,
  }, ...displayColumns.map((column) => {
    if (!('dataIndex' in column) || column.render || column.ellipsis) return column;
    return {
      ...column,
      render: (value: ReactNode) => typeof value === 'string'
        ? <span className="velica-table-cell-ellipsis" title={value}>{value}</span> : value,
    };
  }), ...(compact ? [{
    title: 'Chi tiết', key: 'row-details', width: detailsColumnWidth,
    render: (_: unknown, record: Row, index: number) =>
      <Button size="small" className="velica-row-details-btn"
        aria-label={'Xem chi tiết dòng ' + (offset + index + 1)}
        onClick={(event) => {
          event.stopPropagation();
          setRowDetails({ record, index, columns: primary ? [primary, ...hidden] : hidden });
        }}>Xem</Button>,
  }] : [])] : columns;

  return <div ref={container} className={embedded ? 'velica-table-container velica-table-container--embedded' : 'velica-table-container'}>
    {showSkeleton ? <LoadingState variant="table" label="Đang tải dữ liệu bảng" />
      : <Table<Row> size="middle" rowKey="id" loading={loading} tableLayout={embedded && typeof scroll?.x !== 'number' ? 'auto' : 'fixed'}
      columns={tableColumns}
      scroll={narrow ? { ...scroll, x: undefined } : horizontalWidth ? { ...scroll, x: horizontalWidth } : scroll}
      onChange={(next, filters, sorter, extra) => {
        if (paging?.current === undefined) setPage(next.current ?? 1);
        if (paging?.pageSize === undefined) setSize(next.pageSize ?? size);
        onChange?.(next, filters, sorter, extra);
      }}
      locale={{ emptyText: 'Không có dữ liệu để hiển thị.', ...locale }}
      pagination={pagination === false ? false : {
        current: currentPage,
        pageSize,
        pageSizeOptions: [8, 15, 25],
        showSizeChanger: true,
        hideOnSinglePage: true,
        showTotal: (total, [first, last]) => `${first}–${last} / ${total}`,
        ...pagination,
      }}
      {...props} />}
    {rowDetails && <Modal title="Chi tiết bản ghi" open footer={null} onCancel={() => setRowDetails(undefined)}>
      <dl className="velica-table-record-details">
        {rowDetails.columns.map((column, index) => {
          const { record, index: rowIndex } = rowDetails;
          const fields = 'dataIndex' in column && column.dataIndex != null ? [column.dataIndex].flat() : [];
          const value = fields.reduce<unknown>((current, field) =>
            current && typeof current === 'object' && (typeof field === 'string' || typeof field === 'number')
              ? Reflect.get(current, field) : undefined, record);
          const content = 'render' in column && column.render ? column.render(value, record, rowIndex)
            : typeof value === 'string' || typeof value === 'number' ? value : null;
          return <div key={column.key ?? index}>
            <dt>{columnName(column) || 'Thông tin'}</dt>
            <dd>{content && typeof content === 'object' && !isValidElement(content) && 'props' in content
              ? ('children' in content ? content.children as ReactNode : '—')
              : (content as ReactNode) ?? '—'}</dd>
          </div>;
        })}
      </dl>
    </Modal>}
  </div>;
}
