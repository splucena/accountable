import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { DataTable, columnHelper } from "../components/DataTable";
import { SearchBox } from "../components/SearchBox";
import { Pagination } from "../components/Pagination";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { NameLink, RowActions } from "../components/RowActions";
import { LateChip, StageChip } from "../components/Chips";
import { DealForm } from "../forms/DealForm";
import { useList, useListState } from "../hooks/common";
import { useDeleteRecord } from "../hooks/records";
import { day, money, percent } from "../lib/format";
import { STAGES } from "../lib/stages";
import type { Deal, Ref } from "../lib/types";

const helper = columnHelper<Deal>();
const FILTERS = ["stage", "late"];

function RefLink({
  to,
  value,
  none,
}: {
  to: string;
  value: Ref | null;
  none: string;
}) {
  return value ? (
    <Link className="record-link" to={`/${to}/${value.id}`}>
      {value.name}
    </Link>
  ) : (
    <span className="muted">{none}</span>
  );
}

export function DealsPage() {
  const navigate = useNavigate();
  const list = useListState("close_date", "asc", FILTERS);
  const result = useList<Deal>("deals", list.query, {
    stage: list.filters.stage ?? "",
    late: list.filters.late ?? "",
  });
  const remove = useDeleteRecord("deals");
  const [form, setForm] = useState<{ open: boolean; record: Deal | null }>({
    open: false,
    record: null,
  });
  const [deleting, setDeleting] = useState<Deal | null>(null);

  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor("name", {
          header: "Name",
          meta: { sort: "name", className: "name" },
          cell: (info) => (
            <span
              style={{ display: "inline-flex", gap: 8, alignItems: "center" }}
            >
              <NameLink to={`/deals/${info.row.original.id}`}>
                {info.getValue()}
              </NameLink>
              {info.row.original.is_late ? <LateChip /> : null}
            </span>
          ),
        }),
        helper.accessor("organization", {
          header: "Organization",
          meta: { sort: "organization" },
          cell: (info) => (
            <RefLink
              to="organizations"
              value={info.getValue()}
              none="No organization"
            />
          ),
        }),
        helper.accessor("contact", {
          header: "Main contact",
          meta: { sort: "contact" },
          cell: (info) => (
            <RefLink to="contacts" value={info.getValue()} none="None" />
          ),
        }),
        helper.accessor("stage", {
          header: "Stage",
          meta: { sort: "stage" },
          cell: (info) => <StageChip stage={info.getValue()} />,
        }),
        helper.accessor("value", {
          header: "Value",
          meta: { sort: "value", numeric: true },
          cell: (info) => money(info.getValue()),
        }),
        helper.accessor("probability", {
          header: "Probability",
          meta: { sort: "probability", numeric: true },
          cell: (info) => percent(info.getValue()),
        }),
        helper.accessor("close_date", {
          header: "Close date",
          meta: { sort: "close_date", numeric: true },
          cell: (info) => (
            <span
              style={
                info.row.original.is_late
                  ? { color: "var(--raspberry-deep)", fontWeight: 600 }
                  : undefined
              }
            >
              {day(info.getValue())}
            </span>
          ),
        }),
        helper.display({
          id: "actions",
          header: () => <span className="visually-hidden">Actions</span>,
          meta: { className: "actions" },
          cell: (info) => (
            <RowActions
              name={info.row.original.name}
              onEdit={() => setForm({ open: true, record: info.row.original })}
              onDelete={() => setDeleting(info.row.original)}
            />
          ),
        }),
      ]),
    [],
  );

  return (
    <>
      <PageHeader
        title="Deals"
        subtitle="Every potential sale, with its stage, value and close date"
      />
      <section className="panel table-panel">
        <div className="toolbar">
          <SearchBox
            label="Search deals"
            value={list.query.q}
            onChange={list.setSearch}
          />
          <select
            className="select"
            style={{ width: 170 }}
            aria-label="Stage"
            value={list.filters.stage ?? ""}
            onChange={(event) => list.setFilter("stage", event.target.value)}
          >
            <option value="">All stages</option>
            {STAGES.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
          <label
            style={{
              display: "inline-flex",
              gap: 8,
              alignItems: "center",
              fontSize: 14,
            }}
          >
            <input
              type="checkbox"
              checked={list.filters.late === "true"}
              onChange={(event) =>
                list.setFilter("late", event.target.checked ? "true" : "")
              }
            />
            Late only
          </label>
          <div className="grow" />
          <button
            type="button"
            className="btn primary"
            onClick={() => setForm({ open: true, record: null })}
          >
            <Plus size={16} aria-hidden /> Add deal
          </button>
        </div>
        <DataTable
          label="Deals"
          columns={columns}
          rows={result.data?.items}
          loading={result.isFetching}
          sort={list.query.sort}
          order={list.query.order}
          onSort={list.toggleSort}
          onOpen={(row) => navigate(`/deals/${row.id}`)}
          empty={
            list.query.q || list.filters.stage || list.filters.late ? (
              <>
                <span>
                  No deals match
                  {list.query.q ? ` “${list.query.q}”` : " these filters"}
                </span>
                <button
                  type="button"
                  className="btn secondary small"
                  onClick={list.clearSearch}
                >
                  Clear search
                </button>
              </>
            ) : (
              <span>No deals yet. Add the first one.</span>
            )
          }
        />
        {result.data ? (
          <Pagination
            page={result.data.page}
            pageSize={result.data.page_size}
            total={result.data.total}
            noun="deals"
            onPage={list.setPage}
          />
        ) : null}
      </section>
      <DealForm
        open={form.open}
        deal={form.record}
        onOpenChange={(open) => setForm((f) => ({ ...f, open }))}
      />
      {deleting ? (
        <ConfirmDelete
          kind="deal"
          id={deleting.id}
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          onConfirm={() => remove.mutateAsync(deleting.id)}
        />
      ) : null}
    </>
  );
}
