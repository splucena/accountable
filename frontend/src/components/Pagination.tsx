import { ChevronLeft, ChevronRight } from "lucide-react";

interface Props {
  page: number;
  pageSize: number;
  total: number;
  noun: string;
  onPage: (page: number) => void;
}

/** 25 rows a page, with next and previous, the page number and the total (R10). */
export function Pagination({ page, pageSize, total, noun, onPage }: Props) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <nav className="pagination" aria-label="Pages">
      <span>
        {total.toLocaleString("en-US")}{" "}
        {total === 1 ? noun.replace(/s$/, "") : noun}
      </span>
      <div className="pages">
        <button
          type="button"
          className="btn secondary small"
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
        >
          <ChevronLeft size={14} aria-hidden /> Previous
        </button>
        <span aria-live="polite">
          Page {Math.min(page, pages)} of {pages}
        </span>
        <button
          type="button"
          className="btn secondary small"
          onClick={() => onPage(page + 1)}
          disabled={page >= pages}
        >
          Next <ChevronRight size={14} aria-hidden />
        </button>
      </div>
    </nav>
  );
}
