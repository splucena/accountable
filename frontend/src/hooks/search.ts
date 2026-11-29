import { useQuery } from "@tanstack/react-query";
import { api, queryString } from "../lib/api";
import type { SearchResults } from "../lib/types";

/**
 * The top bar's search (R58 to R60). Each text is its own query, so a slow answer to
 * earlier text can never replace the answer to what's in the box now.
 */
export function useSearch(text: string) {
  const q = text.trim();
  return useQuery({
    queryKey: ["search", q],
    queryFn: () => api.get<SearchResults>(`/search${queryString({ q })}`),
    enabled: q !== "",
    staleTime: 0,
  });
}
