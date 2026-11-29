import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Plus } from "lucide-react";
import { Fact, PageState, RecordHeader } from "../components/RecordPage";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { LateChip, StageChip, StatusChip } from "../components/Chips";
import { OrganizationForm } from "../forms/OrganizationForm";
import { ContactForm } from "../forms/ContactForm";
import { DealForm } from "../forms/DealForm";
import { useRecord } from "../hooks/common";
import { useDeleteRecord } from "../hooks/records";
import { day, money } from "../lib/format";
import { isOpen } from "../lib/stages";
import type { Organization } from "../lib/types";

export function OrganizationPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const record = useRecord<Organization>("organizations", id);
  const remove = useDeleteRecord("organizations");
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [adding, setAdding] = useState<"contact" | "deal" | null>(null);

  const org = record.data;
  if (!org)
    return <PageState loading={record.isLoading} error={record.error} />;
  const self = { id: org.id, name: org.name };
  const openDeals = org.deals.filter((d) => isOpen(d.stage));

  return (
    <>
      <RecordHeader
        back={{ to: "/organizations", label: "Organizations" }}
        title={org.name}
        noun="organization"
        record={org}
        onEdit={() => setEditing(true)}
        onDelete={() => setDeleting(true)}
      >
        <div className="facts">
          <Fact label="Industry">{org.industry || "Not set"}</Fact>
          <Fact label="Website">
            {org.website ? (
              <a
                href={
                  /^https?:\/\//.test(org.website)
                    ? org.website
                    : `https://${org.website}`
                }
                target="_blank"
                rel="noreferrer"
              >
                {org.website}
              </a>
            ) : (
              "Not set"
            )}
          </Fact>
          <Fact label="Contacts" mono>
            {org.contacts.length}
          </Fact>
          <Fact label="Open pipeline" mono>
            {money(openDeals.reduce((sum, d) => sum + d.value, 0))}
          </Fact>
        </div>
        {org.notes ? <p className="record-notes">{org.notes}</p> : null}
      </RecordHeader>

      <div className="record-body">
        <section className="panel" aria-labelledby="org-contacts">
          <div className="head-line">
            <div>
              <h2 id="org-contacts">Contacts</h2>
              <p className="note">People at {org.name}</p>
            </div>
            <button
              type="button"
              className="btn secondary small"
              onClick={() => setAdding("contact")}
            >
              <Plus size={14} aria-hidden /> Add contact
            </button>
          </div>
          {org.contacts.length ? (
            <ul className="linked-list">
              {org.contacts.map((c) => (
                <li key={c.id}>
                  <div>
                    <Link className="record-link" to={`/contacts/${c.id}`}>
                      {c.name}
                    </Link>
                    <div className="sub">
                      {[c.job_title, c.email].filter(Boolean).join(" · ") ||
                        "No details yet"}
                    </div>
                  </div>
                  <StatusChip status={c.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-line">No contacts at {org.name} yet.</p>
          )}
        </section>

        <section className="panel" aria-labelledby="org-deals">
          <div className="head-line">
            <div>
              <h2 id="org-deals">Deals</h2>
              <p className="note">Every deal with {org.name}</p>
            </div>
            <button
              type="button"
              className="btn secondary small"
              onClick={() => setAdding("deal")}
            >
              <Plus size={14} aria-hidden /> Add deal
            </button>
          </div>
          {org.deals.length ? (
            <ul className="linked-list">
              {org.deals.map((d) => (
                <li key={d.id}>
                  <div>
                    <Link className="record-link" to={`/deals/${d.id}`}>
                      {d.name}
                    </Link>
                    <div className="sub">
                      {d.contact ? `${d.contact.name} · ` : ""}
                      {isOpen(d.stage) ? "Closes" : "Closed"}{" "}
                      {day(d.close_date)}
                    </div>
                  </div>
                  <div className="right">
                    {d.is_late ? <LateChip /> : null}
                    <StageChip stage={d.stage} />
                    <span
                      className="mono"
                      style={{ minWidth: 84, textAlign: "right" }}
                    >
                      {money(d.value)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-line">No deals with {org.name} yet.</p>
          )}
        </section>
      </div>

      <OrganizationForm
        open={editing}
        onOpenChange={setEditing}
        organization={org}
      />
      <ContactForm
        open={adding === "contact"}
        onOpenChange={(open) => !open && setAdding(null)}
        organization={self}
      />
      <DealForm
        open={adding === "deal"}
        onOpenChange={(open) => !open && setAdding(null)}
        organization={self}
      />
      <ConfirmDelete
        kind="organization"
        id={org.id}
        open={deleting}
        onOpenChange={setDeleting}
        onConfirm={async () => {
          await remove.mutateAsync(org.id);
          navigate("/organizations");
        }}
      />
    </>
  );
}
