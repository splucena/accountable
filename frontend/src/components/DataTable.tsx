// The shared table. Sorting, searching and paging happen on the server (R8 to R10);
// TanStack Table lays out the columns and cells.
import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import {
  createColumnHelper,
  tableFeatures,
  useTable,
  type ColumnDef,
} from "@tanstack/react-table";
import type { SortOrder } from "../lib/types";

export interface ColumnMeta {
  /** The sort key the API takes; columns without one can't be sorted. */
  sort?: string;
  numeric?: boolean;
  className?: string;
}

export const features = tableFeatures({ columnMeta: {} as ColumnMeta });
export type Features = typeof features;
export type Columns<T extends object> = ColumnDef<Features, T, unknown>[];

export function columnHelper<T extends object>() {
  return createColumnHelper<Features, T>();
}

const EMPTY: never[] = [];

interface Props<T extends { id: number }> {
  label: string;
  columns: Columns<T>;
  rows: T[] | undefined;
  sort: string;
  order: SortOrder;
  onSort: (key: string) => void;
  onOpen: (row: T) => void;
  loading?: boolean;
  empty: ReactNode;
}

export function DataTable<T extends { id: number }>({
  label,
  columns,
  rows,
  sort,
  order,
  onSort,
  onOpen,
  loading,
  empty,
}: Props<T>) {
  const table = useTable({
    features,
    columns,
    data: rows ?? EMPTY,
    getRowId: (row: T) => String(row.id),
  });

  return (
    <div style={{ overflowX: "auto" }}>
      <table
        className="data"
        aria-label={label}
        aria-busy={loading || undefined}
      >
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const meta = header.column.columnDef.meta;
                const active = meta?.sort && meta.sort === sort;
                const ariaSort = active
                  ? order === "asc"
                    ? "ascending"
                    : "descending"
                  : undefined;
                const content = header.isPlaceholder ? null : (
                  <table.FlexRender header={header} />
                );
                return (
                  <th
                    key={header.id}
                    className={meta?.numeric ? "num" : meta?.className}
                    aria-sort={ariaSort}
                    scope="col"
                  >
                    {meta?.sort ? (
                      <button type="button" onClick={() => onSort(meta.sort!)}>
                        {content}
                        {active ? (
                          order === "asc" ? (
                            <ArrowUp size={13} aria-hidden />
                          ) : (
                            <ArrowDown size={13} aria-hidden />
                          )
                        ) : (
                          <ChevronsUpDown
                            size={13}
                            aria-hidden
                            style={{ opacity: 0.4 }}
                          />
                        )}
                      </button>
                    ) : (
                      content
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr
              key={row.id}
              onClick={(event) => {
                if (!isOnControl(event.target)) onOpen(row.original);
              }}
            >
              {row.getAllCells().map((cell) => {
                const meta = cell.column.columnDef.meta;
                return (
                  <td
                    key={cell.id}
                    className={
                      [meta?.numeric ? "num" : "", meta?.className ?? ""]
                        .join(" ")
                        .trim() || undefined
                    }
                  >
                    <table.FlexRender cell={cell} />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {rows && rows.length === 0 && !loading ? (
        <div className="table-empty">{empty}</div>
      ) : null}
    </div>
  );
}

/** A click on a row's link or button belongs to that control, so it doesn't also open the row. */
function isOnControl(target: EventTarget): boolean {
  return target instanceof Element && target.closest("a, button") !== null;
}
