import type { StaffProfile, StaffStreamEvent } from '@safe-path/shared';
import { useEffect, useState } from 'react';
import { BrowserRouter, MemoryRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminDesk } from './admin/AdminDesk.js';
import { Alerts } from './alerts/Alerts.js';
import { Audit } from './audit/Audit.js';
import { Login } from './auth/Login.js';
import { Capacity } from './capacity/Capacity.js';
import { ConsultantDesk } from './consultant/ConsultantDesk.js';
import { ManageConsultants } from './consultant/ManageConsultants.js';
import { Gaps } from './gaps/Gaps.js';
import { Intake } from './intake/Intake.js';
import { PortalShell } from './layout/PortalShell.js';
import { portalApi } from './lib/portalApi.js';
import './portal-cycle.css';
import { Referrals } from './referrals/Referrals.js';
import { ReportCodes } from './reports/ReportCodes.js';
import { ROLE_DESK_CONFIG } from './roleConfig.js';

export function PortalApp({
  skipSessionCheck = false,
  embedded = false,
  onBackToCalendar,
}: {
  skipSessionCheck?: boolean;
  embedded?: boolean;
  onBackToCalendar?: () => void;
}) {
  const [staff, setStaff] = useState<StaffProfile | null>(null);
  const [checkingSession, setCheckingSession] = useState(!skipSessionCheck);
  const [streamTick, setStreamTick] = useState(0);

  useEffect(() => {
    if (skipSessionCheck) {
      return;
    }
    let mounted = true;
    portalApi
      .getMe()
      .then((res) => {
        if (mounted) {
          setStaff(res.staff);
        }
      })
      .catch(() => {
        if (mounted) {
          setStaff(null);
        }
      })
      .finally(() => {
        if (mounted) {
          setCheckingSession(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, [skipSessionCheck]);

  const handleSignOut = async () => {
    try {
      await portalApi.logout();
    } catch {
      // Ignore logout transport errors locally.
    }
    setStaff(null);
  };

  const handleStreamEvent = (_evt: StaffStreamEvent) => {
    setStreamTick((prev) => prev + 1);
  };

  if (checkingSession) {
    return (
      <main className="org-portal-shell grid place-items-center">
        <p>Checking staff session…</p>
      </main>
    );
  }

  const defaultRoute = staff ? ROLE_DESK_CONFIG[staff.role].defaultRoute : '/intake';
  const routesTree =
    staff && staff.mfaVerified ? (
      <Routes>
        <Route
          element={
            <PortalShell
              staff={staff}
              onExit={() => void handleSignOut()}
              onStreamEvent={handleStreamEvent}
              {...(onBackToCalendar ? { onBackToCalendar } : {})}
            />
          }
        >
          <Route
            path="/intake"
            element={
              staff.role === 'admin' ? (
                <Navigate to="/admin" replace />
              ) : staff.role === 'counsellor' ? (
                <Navigate to="/consultant" replace />
              ) : (
                <Intake staff={staff} refreshKey={streamTick} />
              )
            }
          />
          <Route path="/consultant" element={<ConsultantDesk staff={staff} />} />
          <Route path="/consultants" element={<ManageConsultants staff={staff} />} />
          <Route
            path="/report-codes"
            element={<ReportCodes staff={staff} refreshKey={streamTick} />}
          />
          <Route path="/referrals" element={<Referrals staff={staff} refreshKey={streamTick} />} />
          <Route path="/capacity" element={<Capacity staff={staff} />} />
          <Route path="/gaps" element={<Gaps />} />
          <Route path="/alerts" element={<Alerts refreshKey={streamTick} />} />
          <Route path="/audit" element={<Audit />} />
          <Route path="/admin" element={<AdminDesk />} />
          <Route path="*" element={<Navigate to={defaultRoute} replace />} />
        </Route>
      </Routes>
    ) : (
      <Login
        initialStaff={staff}
        onAuthenticated={(verified) => setStaff(verified)}
        {...(onBackToCalendar ? { onBackToCalendar } : {})}
      />
    );

  return embedded ? (
    <MemoryRouter
      key={staff ? `${staff.id}-${staff.role}-${staff.mfaVerified ? '1' : '0'}` : 'anon'}
      initialEntries={[defaultRoute]}
    >
      {routesTree}
    </MemoryRouter>
  ) : (
    <BrowserRouter>{routesTree}</BrowserRouter>
  );
}
