const PAGE_SIZE = 1000;

/** За один запрос база отдаёт не больше 1000 строк, поэтому читаем страницами. */
export async function loadAll<T>(
  loadPage: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<{ data: T[] | null; error: { message: string } | null }> {
  const rows: T[] = [];
  while (true) {
    const { data, error } = await loadPage(
      rows.length,
      rows.length + PAGE_SIZE - 1,
    );
    if (error) return { data: null, error };
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return { data: rows, error: null };
  }
}
