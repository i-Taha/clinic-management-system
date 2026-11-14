import type { ReactNode } from 'react';
import { EmptyState } from './empty-state';

export interface DataColumn<T> {
  key: string;
  header: string;
  Cell: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  columns: DataColumn<T>[];
  rows: T[];
  RowKey: (row: T) => string;
  caption: string;
  emptyTitle?: string;
  emptyMessage?: string;
}

export function DataTable<T>({
  columns,
  rows,
  RowKey,
  caption,
  emptyTitle = 'Nothing to show',
  emptyMessage,
}: DataTableProps<T>) {
  if (rows.length === 0) return <EmptyState title={emptyTitle} message={emptyMessage} />;
  return (
    <div className="cms-table-wrap">
      <table className="cms-table">
        <caption className="cms-no-print cms-visually-hidden">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col">
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={RowKey(row)}>
              {columns.map((column) => (
                <td key={column.key}>{column.Cell(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
