import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useDebounce } from '../../../hooks/useDebounce.js';
import { usePagination } from '../../../hooks/usePagination.js';
import { EmptyState } from '../../../components/ui/EmptyState/EmptyState.jsx';
import { FilterChips } from '../../../components/ui/FilterChips/FilterChips.jsx';
import { Pagination } from '../../../components/ui/Pagination/Pagination.jsx';
import { SearchBar } from '../../../components/ui/SearchBar/SearchBar.jsx';
import { Skeleton } from '../../../components/ui/Skeleton/Skeleton.jsx';
import { formatDateTime } from '../../../utils/formatters.js';

export function AdminLogs() {
  const { apiFetch } = useAuth();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('ALL');
  const [membershipFilter, setMembershipFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== 'ALL') params.set('category', category);
      if (membershipFilter !== 'ALL') params.set('membershipType', membershipFilter);
      if (debouncedSearch) params.set('search', debouncedSearch);
      const data = await apiFetch(`/logs?${params.toString()}`);
      setLogs(data.logs || []);
    } finally {
      setLoading(false);
    }
  }, [apiFetch, category, membershipFilter, debouncedSearch]);

  useEffect(() => {
    loadLogs().catch(() => { });
  }, [loadLogs]);

  const pagination = usePagination(logs, 15, `${category}|${membershipFilter}|${debouncedSearch}`);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <span className="eyebrow">Append-Only Audit Trail</span>
        <h1 className="section-title">Centralized History & Logs</h1>
      </div>

      <div className="toolbar-row">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search action, actor, or target..."
        />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          <FilterChips
            options={[
              'ALL',
              'ATTENDANCE',
              'CLIENT',
              'EQUIPMENT',
              'INVENTORY',
              'COACH',
              'ANNOUNCEMENT',
              'STAFF',
              'AUTH'
            ]}
            value={category}
            onChange={setCategory}
          />
          <FilterChips
            options={[
              { value: 'ALL', label: 'All Passes' },
              { value: 'MEMBER', label: 'Monthly Membership' },
              { value: 'NON_MEMBER', label: 'Day Pass' }
            ]}
            value={membershipFilter}
            onChange={setMembershipFilter}
          />
        </div>
      </div>

      <div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Category</th>
                <th>Action</th>
                <th>Actor</th>
                <th>Target</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <Skeleton type="table-rows" rows={6} columns={6} />
              ) : logs.length === 0 ? (
                <EmptyState colSpan={6} description="No audit log entries match your current search or filter." />
              ) : (
                pagination.pageItems.map((log) => (
                  <tr key={log.id}>
                    <td className="font-mono" style={{ fontSize: '0.76rem' }}>
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td>
                      <span className="badge badge-gold">{log.category}</span>
                    </td>
                    <td className="font-mono" style={{ fontSize: '0.78rem' }}>
                      {log.action}
                    </td>
                    <td>
                      <div>{log.actorName}</div>
                      <div className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        {log.actorRole}
                      </div>
                    </td>
                    <td>{log.targetLabel || log.targetId || '—'}</td>
                    <td className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                      {log.metadata && Object.keys(log.metadata).length > 0
                        ? JSON.stringify(log.metadata)
                        : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {!loading && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            startIndex={pagination.startIndex}
            endIndex={pagination.endIndex}
            onPageChange={pagination.setPage}
            label="logs"
          />
        )}
      </div>
    </div>
  );
}
