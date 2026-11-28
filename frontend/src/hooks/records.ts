// The changes each resource supports. Every change refreshes everything it could affect.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import type {
  Activity,
  Contact,
  Deal,
  DealDetail,
  Organization,
  Stage,
} from "../lib/types";
import { useChange } from "./common";

export interface OrganizationBody {
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
}

export interface ContactBody {
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  status: string;
}

export interface DealBody {
  name: string;
  organization_id: number | null;
  contact_id: number | null;
  stage: Stage;
  value: number;
  probability: number;
  close_date: string;
}

export interface ActivityBody {
  type: string;
  description: string;
  occurred_at: string;
  contact_id: number | null;
  deal_id: number | null;
  follow_up_date: string | null;
  follow_up_done?: boolean;
}

type Save<T> = { id?: number; body: T };

function saver<TBody, TResult>(resource: string) {
  return ({ id, body }: Save<TBody>) =>
    id === undefined
      ? api.post<TResult>(`/${resource}`, body)
      : api.put<TResult>(`/${resource}/${id}`, body);
}

export const useSaveOrganization = () =>
  useChange(saver<OrganizationBody, Organization>("organizations"));
export const useSaveContact = () =>
  useChange(saver<ContactBody, Contact>("contacts"));
export const useSaveDeal = () =>
  useChange(saver<DealBody, DealDetail>("deals"));
export const useSaveActivity = () =>
  useChange(saver<ActivityBody, Activity>("activities"));

/**
 * Delete a record. Its own queries (its page, its delete-impact counts) are left out of
 * the refresh, so nothing asks the server for a record that's gone.
 */
export function useDeleteRecord(
  resource: "organizations" | "contacts" | "deals" | "activities",
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/${resource}/${id}`),
    onSuccess: (_result, id) =>
      client.invalidateQueries({
        predicate: (query) =>
          !(query.queryKey[0] === resource && query.queryKey[1] === id),
      }),
  });
}

export const useMarkDone = () =>
  useChange(({ id, done }: { id: number; done: boolean }) =>
    api.post<Activity>(`/activities/${id}/done`, { done }),
  );

export const useMoveDeal = () =>
  useChange(
    ({
      id,
      stage,
      before_id,
      after_id,
    }: {
      id: number;
      stage: Stage;
      before_id: number | null;
      after_id: number | null;
    }) => api.post<Deal>(`/deals/${id}/move`, { stage, before_id, after_id }),
  );
