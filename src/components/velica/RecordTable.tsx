import { Table, type TableProps } from 'antd';
import { useState } from 'react';

type RecordTableProps<Row extends object> = TableProps<Row> & { showRowNumbers?: boolean };

export function RecordTable<Row extends object>({
  pagination, locale, columns, onChange, showRowNumbers = false, ...props
}: RecordTableProps<Row>) {
  const paging = pagination === false ? undefined : pagination;
  const [page, setPage] = useState(paging?.defaultCurrent ?? 1);
  const [size, setSize] = useState(paging?.defaultPageSize ?? 8);
  const pageSize = paging?.pageSize ?? size;
  const total = paging?.total ?? props.dataSource?.length ?? 0;
  const currentPage = Math.min(paging?.current ?? page, Math.max(1, Math.ceil(total / pageSize)));
  const offset = pagination === false ? 0 : (currentPage - 1) * pageSize;
  const tableColumns: TableProps<Row>['columns'] = showRowNumbers && columns ? [{
    title: 'STT', key: 'row-number', width: 52, align: 'center', className: 'velica-row-number',
    render: (_value, _record, index) => offset + index + 1,
  }, ...columns] : columns;

  return <div className="velica-table-container">
    <Table<Row> size="middle" rowKey="id" tableLayout="fixed"
      columns={tableColumns}
      onChange={(next, filters, sorter, extra) => {
        setPage(next.current ?? 1);
        setSize(next.pageSize ?? size);
        onChange?.(next, filters, sorter, extra);
      }}
      locale={{ emptyText: 'Không có dữ liệu để hiển thị.', ...locale }}
      pagination={pagination === false ? false : {
        defaultPageSize: 8,
        pageSizeOptions: [8, 15, 25],
        showSizeChanger: true,
        hideOnSinglePage: true,
        showTotal: (total, [first, last]) => `${first}–${last} / ${total}`,
        ...pagination,
      }}
      {...props} />
  </div>;
}
