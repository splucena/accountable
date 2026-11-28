import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import * as ToggleGroup from "@radix-ui/react-toggle-group";
import { PageHeader } from "../components/PageHeader";
import { DataTable, columnHelper } from "../components/DataTable";
import { SearchBox } from "../components/SearchBox";
import { Pagination } from "../components/Pagination";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { NameLink, RowActions } from "../components/RowActions";
import { StatusChip } from "../components/Chips";
import { ContactForm } from "../forms/ContactForm";
import { useList, useListState } from "../hooks/common";
import { useDeleteRecord } from "../hooks/records";
import { STATUSES } from "../lib/stages";
import type { ContactRow } from "../lib/types";

const helper = columnHelper<ContactRow>();
const FILTERS = ["status"];

export function ContactsPage() {
  const navigate = useNavigate();
  const list = useListState("name", "asc", FILTERS);
  const status = list.filters.status ?? "";
  const result = useList<ContactRow>("contacts", list.query, { status });
  const remove = useDeleteRecord("contacts");
  const [form, setForm] = useState<{
    open: boolean;
    record: ContactRow | null;
  }>({ open: false, record: null });
  const [deleting, setDeleting] = useState<ContactRow | null>(null);

  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor("name", {
          header: "Name",
          meta: { sort: "name", className: "name" },
          cell: (info) => (
            <NameLink to={`/contacts/${info.row.original.id}`}>
              {info.getValue()}
            </NameLink>
          ),
        }),
        helper.accessor("organization", {
          header: "Organization",
          meta: { sort: "organization" },
          cell: (info) => {
            const org = info.getValue();
            return org ? (
              <Link className="record-link" to={`/organizations/${org.id}`}>
                {org.name}
              </Link>
            ) : (
              <span className="muted">No organization</span>
            );
          },
        }),
        helper.accessor("job_title", {
          header: "Job title",
          meta: { sort: "job_title" },
          cell: (info) => info.getValue() ?? "",
        }),
        helper.accessor("email", {
          header: "Email",
          meta: { sort: "email" },
          cell: (info) => info.getValue() ?? "",
        }),
        helper.accessor("phone", {
          header: "Phone",
          meta: { sort: "phone", className: "mono" },
          cell: (info) => info.getValue() ?? "",
        }),
        helper.accessor("status", {
          header: "Status",
          meta: { sort: "status" },
          cell: (info) => <StatusChip status={info.getValue()} />,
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

  const filterLabel = STATUSES.find(
    (s) => s.key === status,
  )?.label.toLowerCase();

  return (
    <>
      <PageHeader
        title="Contacts"
        subtitle="The people you deal with: leads, qualified contacts and customers"
      />
      <section className="panel table-panel">
        <div className="toolbar">
          <SearchBox
            label="Search contacts"
            value={list.query.q}
            onChange={list.setSearch}
          />
          <ToggleGroup.Root
            type="single"
            className="segmented"
            aria-label="Status"
            value={status || "all"}
            onValueChange={(value) =>
              value && list.setFilter("status", value === "all" ? "" : value)
            }
          >
            <ToggleGroup.Item value="all">All</ToggleGroup.Item>
            {STATUSES.map((s) => (
              <ToggleGroup.Item key={s.key} value={s.key}>
                {s.label}
              </ToggleGroup.Item>
            ))}
          </ToggleGroup.Root>
          <div className="grow" />
          <button
            type="button"
            className="btn primary"
            onClick={() => setForm({ open: true, record: null })}
          >
            <Plus size={16} aria-hidden /> Add contact
          </button>
        </div>
        <DataTable
          label="Contacts"
          columns={columns}
          rows={result.data?.items}
          loading={result.isFetching}
          sort={list.query.sort}
          order={list.query.order}
          onSort={list.toggleSort}
          onOpen={(row) => navigate(`/contacts/${row.id}`)}
          empty={
            list.query.q || status ? (
              <>
                <span>
                  No {filterLabel ? `${filterLabel} ` : ""}contacts
                  {list.query.q ? ` match “${list.query.q}”` : ""}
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
              <span>No contacts yet. Add the first one.</span>
            )
          }
        />
        {result.data ? (
          <Pagination
            page={result.data.page}
            pageSize={result.data.page_size}
            total={result.data.total}
            noun="contacts"
            onPage={list.setPage}
          />
        ) : null}
      </section>
      <ContactForm
        open={form.open}
        contact={form.record}
        onOpenChange={(open) => setForm((f) => ({ ...f, open }))}
      />
      {deleting ? (
        <ConfirmDelete
          kind="contact"
          id={deleting.id}
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          onConfirm={() => remove.mutateAsync(deleting.id)}
        />
      ) : null}
    </>
  );
}
