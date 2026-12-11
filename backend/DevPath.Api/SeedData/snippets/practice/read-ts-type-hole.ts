// Shared helpers for list pages: URL query string <-> typed filters.

export type SortDirection = 'asc' | 'desc';

export interface ListQuery {
  page: number;
  pageSize: number;
  search: string;
  status?: 'Pending' | 'Paid' | 'Shipped';
  sort?: string;
  direction: SortDirection;
}

export const DEFAULT_QUERY: ListQuery = {
  page: 1,
  pageSize: 20,
  search: '',
  direction: 'asc',
};

const STATUSES = ['Pending', 'Paid', 'Shipped'] as const;

/** Reads the filters from a query string such as "?page=2&status=Paid". */
export function parseQuery(queryString: string): ListQuery {
  const params = new URLSearchParams(queryString);
  const raw: Record<string, string> = {};
  params.forEach((value, key) => (raw[key] = value));

  return { ...DEFAULT_QUERY, ...(raw as unknown as Partial<ListQuery>) };
}

/** Moves to the next page. */
export function nextPage(query: ListQuery): ListQuery {
  return { ...query, page: query.page + 1 };
}

export function previousPage(query: ListQuery): ListQuery {
  return { ...query, page: Math.max(1, query.page - 1) };
}

/** Builds the query string for a link. Default values are left out to keep URLs short. */
export function toQueryString(query: ListQuery): string {
  const params = new URLSearchParams();
  (Object.keys(query) as (keyof ListQuery)[]).forEach(key => {
    const value = query[key];
    if (value === undefined || value === '' || value === DEFAULT_QUERY[key]) return;
    params.set(key, String(value));
  });
  const text = params.toString();
  return text ? `?${text}` : '';
}

export function isStatus(value: string): value is NonNullable<ListQuery['status']> {
  return (STATUSES as readonly string[]).includes(value);
}

export function withStatus(query: ListQuery, status: string): ListQuery {
  return isStatus(status) ? { ...query, status, page: 1 } : { ...query, status: undefined, page: 1 };
}

export function withSearch(query: ListQuery, search: string): ListQuery {
  return { ...query, search: search.trim(), page: 1 };
}

export function withSort(query: ListQuery, sort: string): ListQuery {
  const direction: SortDirection = query.sort === sort && query.direction === 'asc' ? 'desc' : 'asc';
  return { ...query, sort, direction, page: 1 };
}

/** Index of the first item on the current page, used for "Showing 21-40 of 95". */
export function firstItem(query: ListQuery): number {
  return (query.page - 1) * query.pageSize + 1;
}

export function lastItem(query: ListQuery, total: number): number {
  return Math.min(query.page * query.pageSize, total);
}

export function pageCount(query: ListQuery, total: number): number {
  return Math.max(1, Math.ceil(total / query.pageSize));
}

export function isLastPage(query: ListQuery, total: number): boolean {
  return query.page >= pageCount(query, total);
}

export function visiblePages(query: ListQuery, total: number, around = 2): (number | '...')[] {
  const count = pageCount(query, total);
  const pages: (number | '...')[] = [];
  for (let p = 1; p <= count; p++) {
    const near = Math.abs(p - query.page) <= around;
    if (p === 1 || p === count || near) pages.push(p);
    else if (pages[pages.length - 1] !== '...') pages.push('...');
  }
  return pages;
}

export function sameQuery(a: ListQuery, b: ListQuery): boolean {
  return toQueryString(a) === toQueryString(b);
}

export function resetFilters(query: ListQuery): ListQuery {
  return { ...DEFAULT_QUERY, pageSize: query.pageSize };
}

export interface DateRange {
  from?: string;
  to?: string;
}

/** "2026-01-01..2026-01-31" -> { from, to }. Empty parts are left out. */
export function parseRange(text: string | null): DateRange {
  if (!text) return {};
  const [from, to] = text.split('..');
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  return {
    ...(from && iso.test(from) ? { from } : {}),
    ...(to && iso.test(to) ? { to } : {}),
  };
}

export function formatRange(range: DateRange): string | null {
  if (!range.from && !range.to) return null;
  return `${range.from ?? ''}..${range.to ?? ''}`;
}

export function toggle<T>(selected: readonly T[], item: T): T[] {
  return selected.includes(item) ? selected.filter(x => x !== item) : [...selected, item];
}

export function chunk<T>(items: readonly T[], size: number): T[][] {
  if (size < 1) throw new RangeError('size must be at least 1');
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) result.push(items.slice(i, i + size));
  return result;
}

export function summary(query: ListQuery, total: number): string {
  if (total === 0) return 'No results';
  return `Showing ${firstItem(query)}-${lastItem(query, total)} of ${total}`;
}

// Example use in OrdersPage:
//   const query = parseQuery(location.search);
//   router.navigateByUrl('/orders' + toQueryString(nextPage(query)));
//
// tsconfig has "strict": true. There is no "any" in this file.
