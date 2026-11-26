import { useEffect, useMemo, useState } from 'react';

export function getPageRange(currentPage, totalPages) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) pages.push('...');
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < totalPages - 1) pages.push('...');
  pages.push(totalPages);

  return pages;
}

export function usePagination(items = [], pageSize = 10, resetKey) {
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (resetKey !== undefined) {
      setPage(1);
    }
  }, [resetKey]);

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);

  const startIndex = totalItems === 0 ? 0 : (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);

  const pageItems = useMemo(
    () => items.slice(startIndex, endIndex),
    [items, startIndex, endIndex]
  );

  return {
    page: safePage,
    setPage,
    pageSize,
    totalItems,
    totalPages,
    startIndex,
    endIndex,
    pageItems
  };
}
