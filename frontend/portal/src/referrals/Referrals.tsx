import type { ReferralResponse, Service, StaffIntakeItem, StaffProfile } from '@safe-path/shared';
import { Badge, Button, Card, Eyebrow } from '@safe-path/ui';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { toServiceFallbackList } from '../lib/demoAccounts.js';
import { PortalApiError, portalApi } from '../lib/portalApi.js';
import { ROLE_DESK_CONFIG } from '../roleConfig.js';

export function Referrals({ staff, refreshKey }: { staff: StaffProfile; refreshKey: number }) {
  const [referrals, setReferrals] = useState<ReferralResponse[]>([]);
  const [intakeItems, setIntakeItems] = useState<StaffIntakeItem[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [passportId, setPassportId] = useState('');
  const [toServiceId, setToServiceId] = useState('');
  const [error, setError] = useState('');

  const roleConfig = ROLE_DESK_CONFIG[staff.role];

  const loadData = useCallback(async () => {
    if (staff.id.startsWith('demo-')) {
      const otherServices = toServiceFallbackList().filter((s) => s.id !== staff.serviceId);
      setServices(otherServices);
      setToServiceId((prev) => prev || otherServices[0]?.id || '');
      return;
    }
    try {
      const [refRes, intakeRes, svcRes] = await Promise.all([
        portalApi.listReferrals(),
        portalApi.listIntake(),
        portalApi.listServices(),
      ]);
      setReferrals(refRes.items);
      const referable = intakeRes.items.filter(
        (p) => p.status === 'redeemed' || p.status === 'accepted' || p.status === 'referred',
      );
      setIntakeItems(referable);
      const otherServices = svcRes.items.filter((s) => s.id !== staff.serviceId);
      const recommendedSet = new Set(roleConfig.referrals.recommendedTypes);
      const prioritized = [
        ...otherServices.filter((s) => recommendedSet.has(s.type)),
        ...otherServices.filter((s) => !recommendedSet.has(s.type)),
      ];
      setServices(prioritized);
      setPassportId((prev) => prev || referable[0]?.id || '');
      setToServiceId((prev) => prev || prioritized[0]?.id || '');
    } catch (err) {
      setError(err instanceof PortalApiError ? err.message : 'Failed to load referrals');
    }
  }, [staff.id, staff.serviceId, roleConfig.referrals.recommendedTypes]);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshKey]);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (!passportId || !toServiceId) return;
    setError('');
    try {
      await portalApi.createReferral(passportId, toServiceId);
      await loadData();
    } catch (err) {
      setError(err instanceof PortalApiError ? err.message : 'Unable to create referral');
    }
  }

  async function handleUpdate(id: string, status: 'accepted' | 'declined' | 'completed') {
    setError('');
    try {
      await portalApi.updateReferralStatus(id, status);
      await loadData();
    } catch (err) {
      setError(err instanceof PortalApiError ? err.message : 'Unable to update referral');
    }
  }

  const recommendedTypes = new Set(roleConfig.referrals.recommendedTypes);
  const recommendedServices = services.filter((s) => recommendedTypes.has(s.type));
  const otherPartnerServices = services.filter((s) => !recommendedTypes.has(s.type));

  return (
    <div className="grid gap-4">
      <header>
        <Eyebrow>{roleConfig.navLabels.referrals}</Eyebrow>
        <h1 className="font-display text-2xl">{roleConfig.referrals.heading}</h1>
        <p className="mt-2 text-muted">{roleConfig.referrals.subtitle}</p>
      </header>

      <Card className="org-portal-card max-w-xl bg-white p-5">
        <form className="grid min-w-0 gap-4" onSubmit={(e) => void handleCreate(e)}>
          <label className="grid min-w-0 gap-1.5">
            <span>Active passport</span>
            <select
              className="org-input"
              value={passportId}
              onChange={(e) => setPassportId(e.target.value)}
            >
              {intakeItems.length === 0 ? (
                <option value="">No referable passports in intake</option>
              ) : (
                intakeItems.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id.slice(0, 8)} ({p.status})
                  </option>
                ))
              )}
            </select>
          </label>
          <label className="grid min-w-0 gap-1.5">
            <span>Target partner organization</span>
            <select
              className="org-input"
              value={toServiceId}
              onChange={(e) => setToServiceId(e.target.value)}
            >
              {recommendedServices.length > 0 ? (
                <optgroup label={roleConfig.referrals.recommendedHeading}>
                  {recommendedServices.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.names.en} ({s.capacity_status})
                    </option>
                  ))}
                </optgroup>
              ) : null}
              {otherPartnerServices.length > 0 ? (
                <optgroup label="Other registered organizations">
                  {otherPartnerServices.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.names.en} ({s.capacity_status})
                    </option>
                  ))}
                </optgroup>
              ) : null}
            </select>
          </label>
          <Button type="submit" disabled={!passportId || !toServiceId}>
            Create warm referral
          </Button>
        </form>
      </Card>

      {error ? (
        <p role="alert" className="text-[#c0392b]">
          {error}
        </p>
      ) : null}

      <div className="portal-table-wrap">
        <table className="portal-table">
          <thead>
            <tr>
              <th>Referral ID</th>
              <th>Passport</th>
              <th>From</th>
              <th>To</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {referrals.length === 0 ? (
              <tr>
                <td colSpan={6}>No referrals yet for {staff.serviceId}.</td>
              </tr>
            ) : (
              referrals.map((row) => {
                const canAct = staff.role === 'admin' || row.toServiceId === staff.serviceId;
                return (
                  <tr key={row.id}>
                    <td data-label="Referral ID" className="font-mono text-xs">
                      {row.id.slice(0, 8)}
                    </td>
                    <td data-label="Passport" className="font-mono text-xs">
                      {row.passportId.slice(0, 8)}
                    </td>
                    <td data-label="From">{row.fromServiceId}</td>
                    <td data-label="To">{row.toServiceId}</td>
                    <td data-label="Status">
                      <Badge tone={row.status === 'declined' ? 'warning' : 'info'}>
                        {row.status}
                      </Badge>
                    </td>
                    <td data-label="Actions" className="flex flex-wrap gap-2">
                      {canAct && row.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            className="border border-border px-2 py-1 text-sm"
                            onClick={() => void handleUpdate(row.id, 'accepted')}
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            className="border border-border px-2 py-1 text-sm"
                            onClick={() => void handleUpdate(row.id, 'declined')}
                          >
                            Decline
                          </button>
                        </>
                      )}
                      {canAct && row.status === 'accepted' && (
                        <button
                          type="button"
                          className="border border-border px-2 py-1 text-sm"
                          onClick={() => void handleUpdate(row.id, 'completed')}
                        >
                          Mark completed
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
