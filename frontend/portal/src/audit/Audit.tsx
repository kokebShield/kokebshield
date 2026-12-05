import type { AuditLogItem } from '@safe-path/shared';
import { Eyebrow } from '@safe-path/ui';
import { useEffect, useState } from 'react';
import { PortalApiError, portalApi } from '../lib/portalApi.js';

export function Audit() {
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');

  useEffect(() => {
    portalApi
      .getAudit(page, 25)
      .then((res) => {
        setItems(res.items);
        setTotal(res.total);
      })
      .catch((err) =>
        setError(err instanceof PortalApiError ? err.message : 'Unable to load audit log'),
      );
  }, [page]);

  return (
    <div className="grid gap-4">
      <header>
        <Eyebrow>Audit</Eyebrow>
        <h1 className="font-display text-2xl">Events, not people</h1>
        <p className="mt-2 text-muted">
          Event metadata only (zero payloads, auto-purged after 7 days). Total rows: {total}.
        </p>
      </header>

      {error ? (
        <p role="alert" className="text-[#c0392b]">
          {error}
        </p>
      ) : null}

      <div className="portal-table-wrap">
        <table className="portal-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Actor</th>
              <th>Action</th>
              <th>Object</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={4}>No audit entries on this page.</td>
              </tr>
            ) : (
              items.map((row) => (
                <tr key={row.id}>
                  <td data-label="Time">{new Date(row.at).toLocaleString()}</td>
                  <td data-label="Actor" className="font-mono text-xs">
                    {row.actorStaffId ?? 'anonymous'}
                  </td>
                  <td data-label="Action">{row.action}</td>
                  <td data-label="Object">
                    {row.objectType}: {row.objectId}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          disabled={page <= 1}
          className="min-h-tap border border-border px-3"
          onClick={() => setPage((p) => Math.max(1, p - 1))}
        >
          Previous
        </button>
        <button
          type="button"
          disabled={page * 25 >= total}
          className="min-h-tap border border-border px-3"
          onClick={() => setPage((p) => p + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
