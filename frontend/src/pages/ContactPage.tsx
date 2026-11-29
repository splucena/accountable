import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Plus } from "lucide-react";
import { Fact, PageState, RecordHeader } from "../components/RecordPage";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { LateChip, StageChip, StatusChip } from "../components/Chips";
import { Timeline } from "../components/Timeline";
import { ActivityForm } from "../components/ActivityForm";
import { ContactForm } from "../forms/ContactForm";
import { DealForm } from "../forms/DealForm";
import { useRecord } from "../hooks/common";
import { useDeleteRecord } from "../hooks/records";
import { day, money } from "../lib/format";
import { isOpen } from "../lib/stages";
import type { Contact } from "../lib/types";

export function ContactPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const record = useRecord<Contact>("contacts", id);
  const remove = useDeleteRecord("contacts");
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [logging, setLogging] = useState(false);
  const [addingDeal, setAddingDeal] = useState(false);

  const contact = record.data;
  if (!contact)
    return <PageState loading={record.isLoading} error={record.error} />;
  const self = { id: contact.id, name: contact.name };

  return (
    <>
      <RecordHeader
        back={{ to: "/contacts", label: "Contacts" }}
        title={contact.name}
        badges={<StatusChip status={contact.status} />}
        noun="contact"
        record={contact}
        onEdit={() => setEditing(true)}
        onDelete={() => setDeleting(true)}
      >
        <div className="facts">
          <Fact label="Job title">{contact.job_title || "Not set"}</Fact>
          <Fact label="Organization">
            {contact.organization ? (
              <Link
                className="record-link"
                to={`/organizations/${contact.organization.id}`}
              >
                {contact.organization.name}
              </Link>
            ) : (
              "No organization"
            )}
          </Fact>
          <Fact label="Email">
            {contact.email ? (
              <a href={`mailto:${contact.email}`}>{contact.email}</a>
            ) : (
              "Not set"
            )}
          </Fact>
          <Fact label="Phone" mono>
            {contact.phone || "Not set"}
          </Fact>
        </div>
      </RecordHeader>

      <div className="record-body">
        <div className="stack">
          <section className="panel" aria-labelledby="contact-org">
            <h2 id="contact-org">Organization</h2>
            {contact.organization ? (
              <ul className="linked-list">
                <li>
                  <Link
                    className="record-link"
                    to={`/organizations/${contact.organization.id}`}
                  >
                    {contact.organization.name}
                  </Link>
                </li>
              </ul>
            ) : (
              <p className="empty-line">
                {contact.name} isn't linked to an organization.
              </p>
            )}
          </section>
          <section className="panel" aria-labelledby="contact-deals">
            <div className="head-line">
              <div>
                <h2 id="contact-deals">Deals</h2>
                <p className="note">Where {contact.name} is the main contact</p>
              </div>
              <button
                type="button"
                className="btn secondary small"
                onClick={() => setAddingDeal(true)}
              >
                <Plus size={14} aria-hidden /> Add deal
              </button>
            </div>
            {contact.deals.length ? (
              <ul className="linked-list">
                {contact.deals.map((d) => (
                  <li key={d.id}>
                    <div>
                      <Link className="record-link" to={`/deals/${d.id}`}>
                        {d.name}
                      </Link>
                      <div className="sub">
                        {d.organization?.name ?? "No organization"} ·{" "}
                        {isOpen(d.stage) ? "Closes" : "Closed"}{" "}
                        {day(d.close_date)}
                      </div>
                    </div>
                    <div className="right">
                      {d.is_late ? <LateChip /> : null}
                      <StageChip stage={d.stage} />
                      <span className="mono">{money(d.value)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty-line">
                {contact.name} isn't the main contact on any deals.
              </p>
            )}
          </section>
        </div>

        <section className="panel" aria-labelledby="contact-timeline">
          <div className="head-line">
            <div>
              <h2 id="contact-timeline">Timeline</h2>
              <p className="note">
                Everything that has happened with {contact.name}, newest first
              </p>
            </div>
            <button
              type="button"
              className="btn primary small"
              onClick={() => setLogging(true)}
            >
              <Plus size={14} aria-hidden /> Log activity
            </button>
          </div>
          <Timeline
            items={contact.timeline}
            hide="contact"
            empty="Nothing logged yet. Log a call, email or note."
          />
        </section>
      </div>

      <ContactForm open={editing} onOpenChange={setEditing} contact={contact} />
      <ActivityForm open={logging} onOpenChange={setLogging} contact={self} />
      <DealForm
        open={addingDeal}
        onOpenChange={setAddingDeal}
        organization={contact.organization}
        contact={self}
      />
      <ConfirmDelete
        kind="contact"
        id={contact.id}
        open={deleting}
        onOpenChange={setDeleting}
        onConfirm={async () => {
          await remove.mutateAsync(contact.id);
          navigate("/contacts");
        }}
      />
    </>
  );
}
