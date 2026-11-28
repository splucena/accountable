import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api, queryString } from "../lib/api";
import type { ListQuery, Page, SortOrder } from "../lib/types";

/**
 * Records link to each other (a won deal changes a contact, the dashboard and the board),
 * so every change refreshes everything. With one person's data this stays quick.
 */
export function useRefreshAll() {
  const client = useQueryClient();
  return useCallback(() => client.invalidateQueries(), [client]);
}

/** A change that refreshes everything when it succeeds. */
export function useChange<TInput, TResult>(
  fn: (input: TInput) => Promise<TResult>,
) {
  const refresh = useRefreshAll();
  return useMutation({ mutationFn: fn, onSuccess: () => refresh() });
}

/** A table's search, sort, page and filters, kept in the address so a refresh keeps them. */
export function useListState(
  defaultSort: string,
  defaultOrder: SortOrder = "asc",
  filters: string[] = [],
) {
  const [params, setParams] = useSearchParams();
  const query: ListQuery = {
    q: params.get("q") ?? "",
    sort: params.get("sort") ?? defaultSort,
    order: (params.get("order") as SortOrder) ?? defaultOrder,
    page: Number(params.get("page") ?? 1) || 1,
  };
  const filterValues = Object.fromEntries(
    filters.map((name) => [name, params.get(name) ?? ""]),
  );

  const update = useCallback(
    (changes: Record<string, string | number | null>) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          for (const [key, value] of Object.entries(changes)) {
            if (
              value === null ||
              value === "" ||
              (key === "page" && value === 1)
            )
              next.delete(key);
            else next.set(key, String(value));
          }
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  return {
    query,
    filters: filterValues,
    setSearch: (q: string) => update({ q, page: 1 }),
    setPage: (page: number) => update({ page }),
    setFilter: (name: string, value: string) =>
      update({ [name]: value, page: 1 }),
    // One change to the address: separate ones would each start from the old address.
    clearSearch: () =>
      update({
        q: null,
        page: 1,
        ...Object.fromEntries(filters.map((name) => [name, null])),
      }),
    toggleSort: (key: string) =>
      update({
        sort: key,
        order: query.sort === key && query.order === "asc" ? "desc" : "asc",
        page: 1,
      }),
  };
}

export function useList<T>(
  resource: string,
  query: ListQuery,
  filters: Record<string, string> = {},
) {
  return useQuery({
    queryKey: [resource, "list", query, filters],
    queryFn: () =>
      api.get<Page<T>>(`/${resource}${queryString({ ...query, ...filters })}`),
    placeholderData: keepPreviousData,
  });
}

export function useRecord<T>(resource: string, id: number) {
  return useQuery({
    queryKey: [resource, id],
    queryFn: () => api.get<T>(`/${resource}/${id}`),
    enabled: Number.isFinite(id),
  });
}
