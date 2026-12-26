export const PAGE_SIZE = 20;

export const offsetFor = (page: number) => (page - 1) * PAGE_SIZE;

export const toPage = <T>(items: T[], total: number, page: number) => ({
  items,
  total,
  page,
  pageSize: PAGE_SIZE,
});

/** A pattern for `ilike` that treats the user's % and _ as plain characters. */
export const containsPattern = (search: string) => `%${search.replace(/[\\%_]/g, "\\$&")}%`;
