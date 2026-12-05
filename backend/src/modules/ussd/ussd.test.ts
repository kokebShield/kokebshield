import { describe, expect, it } from 'vitest';
import { buildApp } from '../../app.js';
import { createTestEnv } from '../../test/pgTestDb.js';

describe('ussd module (simulated)', () => {
  it('returns simulated CON/END USSD menus', async () => {
    const app = await buildApp(createTestEnv());
    try {
      const menuRes = await app.inject({
        method: 'POST',
        url: '/api/v1/ussd',
        payload: { sessionId: 'sim-session-1', serviceCode: '*000#', text: '' },
      });
      expect(menuRes.statusCode).toBe(200);
      expect(menuRes.json().simulated).toBe(true);
      expect(menuRes.json().directive).toBe('CON');

      const stepRes = await app.inject({
        method: 'POST',
        url: '/api/v1/ussd',
        payload: { sessionId: 'sim-session-1', serviceCode: '*000#', text: '1' },
      });
      expect(stepRes.statusCode).toBe(200);
      expect(stepRes.json().simulated).toBe(true);
      expect(stepRes.json().directive).toBe('END');
    } finally {
      await app.close();
    }
  });
});
