import { SystemTooltip } from "./SystemTooltip";
import { useI18n } from "../../i18n/I18n";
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
const defaultColumnWidth = 142;

function columnName<Row extends object>(column: RecordColumn<Row>) {
  return typeof column.title === 'string' ? column.title : String(column.key ?? '');
}

export function RecordTable<Row extends object>({
  pagination, locale, columns, onChange, scroll, loading, embedded = false,
  keepHorizontal = false, primaryColumn, ...props
}: RecordTableProps<Row>) {
  const { t: translateUI } = useI18n();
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

  const primary = (primaryColumn ? columns?.find((column) => columnName(column) === primaryColumn || column.key === primaryColumn) : undefined)
    ?? columns?.[0];
  const controlWidth = numberColumnWidth + (props.rowSelection ? 48 : 0) + (props.expandable ? 48 : 0);
  const primaryMinimum = Math.min(230, Math.max(148, Math.round(availableWidth * 0.34)));
  const widthFor = (column: RecordColumn<Row>) => typeof column.width === 'number' ? column.width : defaultColumnWidth;
  const minimumWidth = columns?.reduce((total, column) => total + (column === primary ? primaryMinimum : widthFor(column)), controlWidth) ?? 0;
  const narrow = canFit && availableWidth > 0 && Math.max(horizontalWidth ?? 0, minimumWidth) > availableWidth;
  let remaining = availableWidth - controlWidth - primaryMinimum - (minimumWidth > availableWidth ? detailsColumnWidth : 0);
  const visible = new Set(primary ? [primary] : []);
  if (narrow && columns) {
    const priority = (column: RecordColumn<Row>) => {
      const key = String(column.key ?? ('dataIndex' in column ? column.dataIndex : '') ?? '').toLowerCase();
      if (['action', 'actions', 'status', 'score', 'row', 'line'].includes(key)) return 0;
      if (/Thao tác|Dòng$|Trạng thái|Tình trạng|Điểm/.test(columnName(column))) return 0;
      return column.width === undefined ? 1 : 2;
    };
    const secondary = columns.filter((column) => column !== primary)
      .sort((a, b) => priority(a) - priority(b));
    for (const column of secondary) {
      const width = widthFor(column);
      if (width > remaining) continue;
      visible.add(column);
      remaining -= width;
    }
  }
  const hidden = narrow ? columns?.filter((column) => !visible.has(column)) ?? [] : [];
  const compact = hidden.length > 0;
  const visibleColumns = narrow ? columns?.filter((column) => visible.has(column)) : columns;
  const flexibleColumns = visibleColumns?.filter((column) => column !== primary && column.width == null) ?? [];
  const fixedWidth = visibleColumns?.reduce((total, column) =>
    column === primary || column.width == null ? total : total + widthFor(column), controlWidth + (compact ? detailsColumnWidth : 0)) ?? 0;
  const flexShare = Math.floor((availableWidth - fixedWidth) / (2 + flexibleColumns.length));
  const secondaryWidth = Math.max(defaultColumnWidth, flexShare);
  const resizeColumns = canFit && availableWidth > 0 &&
    (narrow || (flexibleColumns.length > 0 && (availableWidth - fixedWidth) >= primaryMinimum + flexibleColumns.length * secondaryWidth));
  const displayColumns = visibleColumns?.map((column) => ({
    ...column,
    title: typeof column.title === 'string' ? translateUI(column.title) : column.title,
    ...(resizeColumns && { width: column === primary ? undefined : column.width ?? secondaryWidth }),
    ...(narrow && { fixed: undefined }),
    ...(column === primary && { className: [column.className, 'velica-table-primary-cell'].filter(Boolean).join(' '), ellipsis: false }),
  }));
  const tableColumns: TableProps<Row>['columns'] = displayColumns ? [{
    title: translateUI('STT'), key: 'row-number', width: numberColumnWidth, align: 'center', className: 'velica-row-number',
    render: (_value, _record, index) => offset + index + 1,
  }, ...displayColumns.map((column) => {
    if (!('dataIndex' in column) || column.render) return column;
    return {
      ...column,
      ellipsis: false,
      render: (value: ReactNode) => typeof value === 'string'
        ? <SystemTooltip title={value}><span className="velica-table-cell-text">{value}</span></SystemTooltip> : value,
    };
  }), ...(compact ? [{
    title: translateUI('Chi tiết'), key: 'row-details', width: detailsColumnWidth,
    render: (_: unknown, record: Row, index: number) =>
      <Button size="small" className="velica-row-details-btn"
        aria-label={translateUI('Xem chi tiết dòng {number}', { number: offset + index + 1 })}
        onClick={(event) => {
          event.stopPropagation();
          setRowDetails({ record, index, columns: primary ? [primary, ...hidden] : hidden });
        }}>{translateUI("Xem")}</Button>,
  }] : [])] : columns;

  return <div ref={container} className={embedded ? 'velica-table-container velica-table-container--embedded' : 'velica-table-container'}>
    {showSkeleton ? <LoadingState variant="table" label={translateUI("Đang tải dữ liệu bảng")} />
      : <Table<Row> size="middle" rowKey="id" loading={loading} tableLayout={embedded && typeof scroll?.x !== 'number' ? 'auto' : 'fixed'}
      columns={tableColumns}
      scroll={narrow ? { ...scroll, x: undefined } : horizontalWidth ? { ...scroll, x: horizontalWidth } : scroll}
      onChange={(next, filters, sorter, extra) => {
        if (paging?.current === undefined) setPage(next.current ?? 1);
        if (paging?.pageSize === undefined) setSize(next.pageSize ?? size);
        onChange?.(next, filters, sorter, extra);
      }}
      locale={{ ...locale, emptyText: typeof locale?.emptyText === 'string'
        ? translateUI(locale.emptyText) : locale?.emptyText ?? translateUI('Không có dữ liệu để hiển thị.') }}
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
    {rowDetails && <Modal title={translateUI("Chi tiết bản ghi")} open footer={null} onCancel={() => setRowDetails(undefined)}>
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
            <dt>{translateUI(columnName(column) || 'Thông tin')}</dt>
            <dd>{content && typeof content === 'object' && !isValidElement(content) && 'props' in content
              ? ('children' in content ? content.children as ReactNode : '—')
              : (content as ReactNode) ?? '—'}</dd>
          </div>;
        })}
      </dl>
    </Modal>}
  </div>;
}
