import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { DataTable, columnHelper } from "../components/DataTable";
import { SearchBox } from "../components/SearchBox";
import { Pagination } from "../components/Pagination";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { NameLink, RowActions } from "../components/RowActions";
import { OrganizationForm } from "../forms/OrganizationForm";
import { useList, useListState } from "../hooks/common";
import { useDeleteRecord } from "../hooks/records";
import type { OrganizationRow } from "../lib/types";

const helper = columnHelper<OrganizationRow>();

export function OrganizationsPage() {
  const navigate = useNavigate();
  const list = useListState("name");
  const result = useList<OrganizationRow>("organizations", list.query);
  const remove = useDeleteRecord("organizations");
  const [form, setForm] = useState<{
    open: boolean;
    record: OrganizationRow | null;
  }>({ open: false, record: null });
  const [deleting, setDeleting] = useState<OrganizationRow | null>(null);

  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor("name", {
          header: "Name",
          meta: { sort: "name", className: "name" },
          cell: (info) => (
            <NameLink to={`/organizations/${info.row.original.id}`}>
              {info.getValue()}
            </NameLink>
          ),
        }),
        helper.accessor("industry", {
          header: "Industry",
          meta: { sort: "industry" },
          cell: (info) => info.getValue() ?? "",
        }),
        helper.accessor("website", {
          header: "Website",
          meta: { sort: "website" },
          cell: (info) => info.getValue() ?? "",
        }),
        helper.accessor("contacts_count", {
          header: "Contacts",
          meta: { sort: "contacts_count", numeric: true },
        }),
        helper.accessor("deals_count", {
          header: "Deals",
          meta: { sort: "deals_count", numeric: true },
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
        title="Organizations"
        subtitle="The companies you do business with"
      />
      <section className="panel table-panel">
        <div className="toolbar">
          <SearchBox
            label="Search organizations"
            value={list.query.q}
            onChange={list.setSearch}
          />
          <div className="grow" />
          <button
            type="button"
            className="btn primary"
            onClick={() => setForm({ open: true, record: null })}
          >
            <Plus size={16} aria-hidden /> Add organization
          </button>
        </div>
        <DataTable
          label="Organizations"
          columns={columns}
          rows={result.data?.items}
          loading={result.isFetching}
          sort={list.query.sort}
          order={list.query.order}
          onSort={list.toggleSort}
          onOpen={(row) => navigate(`/organizations/${row.id}`)}
          empty={
            list.query.q ? (
              <>
                <span>No organizations match “{list.query.q}”</span>
                <button
                  type="button"
                  className="btn secondary small"
                  onClick={() => list.setSearch("")}
                >
                  Clear search
                </button>
              </>
            ) : (
              <span>No organizations yet. Add the first one.</span>
            )
          }
        />
        {result.data ? (
          <Pagination
            page={result.data.page}
            pageSize={result.data.page_size}
            total={result.data.total}
            noun="organizations"
            onPage={list.setPage}
          />
        ) : null}
      </section>
      <OrganizationForm
        open={form.open}
        organization={form.record}
        onOpenChange={(open) => setForm((f) => ({ ...f, open }))}
      />
      {deleting ? (
        <ConfirmDelete
          kind="organization"
          id={deleting.id}
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          onConfirm={() => remove.mutateAsync(deleting.id)}
        />
      ) : null}
    </>
  );
}
