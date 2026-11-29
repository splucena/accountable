import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Plus } from "lucide-react";
import { Fact, PageState, RecordHeader } from "../components/RecordPage";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { LateChip, StageChip } from "../components/Chips";
import { Timeline } from "../components/Timeline";
import { ActivityForm } from "../components/ActivityForm";
import { DealForm } from "../forms/DealForm";
import { useRecord } from "../hooks/common";
import { useDeleteRecord } from "../hooks/records";
import { day, money, percent } from "../lib/format";
import { isOpen, stage as stageInfo } from "../lib/stages";
import type { DealDetail } from "../lib/types";

export function DealPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const record = useRecord<DealDetail>("deals", id);
  const remove = useDeleteRecord("deals");
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [logging, setLogging] = useState(false);

  const deal = record.data;
  if (!deal)
    return <PageState loading={record.isLoading} error={record.error} />;

  return (
    <>
      <RecordHeader
        back={{ to: "/deals", label: "Deals" }}
        title={deal.name}
        badges={
          <>
            <StageChip stage={deal.stage} />
            {deal.is_late ? <LateChip /> : null}
          </>
        }
        noun="deal"
        record={deal}
        onEdit={() => setEditing(true)}
        onDelete={() => setDeleting(true)}
      >
        <div className="facts">
          <Fact label="Value" mono>
            {money(deal.value)}
          </Fact>
          <Fact label="Probability of close" mono>
            {percent(deal.probability)}
          </Fact>
          <Fact label="Expected revenue" mono>
            {money(deal.expected)}
          </Fact>
          <Fact
            label={
              isOpen(deal.stage)
                ? "Expected close"
                : `${stageInfo(deal.stage).label} on`
            }
            mono
            late={deal.is_late}
          >
            {day(deal.close_date)}
          </Fact>
          {deal.stage === "lost" && deal.lost_from_stage ? (
            <Fact label="Lost at">{stageInfo(deal.lost_from_stage).label}</Fact>
          ) : null}
        </div>
      </RecordHeader>

      <div className="record-body">
        <div className="stack">
          <section className="panel" aria-labelledby="deal-org">
            <h2 id="deal-org">Organization</h2>
            {deal.organization ? (
              <ul className="linked-list">
                <li>
                  <Link
                    className="record-link"
                    to={`/organizations/${deal.organization.id}`}
                  >
                    {deal.organization.name}
                  </Link>
                </li>
              </ul>
            ) : (
              <p className="empty-line">
                No organization. Its organization was deleted;{" "}
                <button
                  type="button"
                  className="link-button"
                  onClick={() => setEditing(true)}
                >
                  choose another
                </button>
                .
              </p>
            )}
          </section>
          <section className="panel" aria-labelledby="deal-contact">
            <h2 id="deal-contact">Main contact</h2>
            {deal.contact ? (
              <ul className="linked-list">
                <li>
                  <Link
                    className="record-link"
                    to={`/contacts/${deal.contact.id}`}
                  >
                    {deal.contact.name}
                  </Link>
                </li>
              </ul>
            ) : (
              <p className="empty-line">No main contact.</p>
            )}
          </section>
        </div>

        <section className="panel" aria-labelledby="deal-timeline">
          <div className="head-line">
            <div>
              <h2 id="deal-timeline">Timeline</h2>
              <p className="note">Activities and stage changes, newest first</p>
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
            items={deal.timeline}
            hide="deal"
            empty="Nothing logged yet. Log a call, email or note."
          />
        </section>
      </div>

      <DealForm open={editing} onOpenChange={setEditing} deal={deal} />
      <ActivityForm open={logging} onOpenChange={setLogging} deal={deal} />
      <ConfirmDelete
        kind="deal"
        id={deal.id}
        open={deleting}
        onOpenChange={setDeleting}
        onConfirm={async () => {
          await remove.mutateAsync(deal.id);
          navigate("/deals");
        }}
      />
    </>
  );
}
