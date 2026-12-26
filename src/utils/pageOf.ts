export interface PageQuery { page?: number; limit?: number; search?: string }

/** One page of a list the server sends whole: search it, then cut out the page */
export function pageOf<T>(rows: T[], { page = 1, limit = 10, search }: PageQuery, text: (row: T) => (string | undefined | null)[]) {
  const q = search?.trim().toLowerCase();
  const found = q ? rows.filter((r) => text(r).some((t) => t?.toLowerCase().includes(q))) : rows;
  return {
    rows: found.slice((page - 1) * limit, page * limit),
    pagination: { currentPage: page, totalPages: Math.max(1, Math.ceil(found.length / limit)), totalItems: found.length, itemsPerPage: limit },
  };
}
