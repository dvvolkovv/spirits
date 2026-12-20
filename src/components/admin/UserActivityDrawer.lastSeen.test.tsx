// @vitest-environment jsdom
/**
 * Карточка человека в админке. 20.12.2026 владелец спросил про двух новичков:
 * «зарегистрировались, но не зашли, пользовались только как-то снаружи».
 * Оба входили — «актив» в карточке считается по списаниям, а заход виден
 * только по устройствам. И разговор из пробы без входа переезжает в аккаунт
 * с исходным временем — раньше регистрации, без расхода. Такие реплики
 * помечаются «из пробы».
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flush, mount, type Mounted } from '../../test/dom';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../../services/apiClient', () => ({ apiClient: { get } }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string, d?: unknown) => (typeof d === 'string' ? d : k) }),
}));
vi.mock('./devices/UserDevicesList', () => ({ default: () => null }));
vi.mock('./UserCallsList', () => ({ UserCallsList: () => null }));
vi.mock('./UserLlmProviderControl', () => ({ UserLlmProviderControl: () => null }));

import UserActivityDrawer from './UserActivityDrawer';

const ACTIVITY = {
  user: {
    phone: '79137566412',
    registered_at: '2026-12-18T08:02:16Z',
    balance: 45000,
    email: null,
    identities: [],
    isadmin: false,
    preferred_agent: null,
    paid_count: 0,
    paid_rub: 0,
    referral_leader_name: null,
    last_active: null,
    last_seen: '2026-01-05T12:00:00Z',
  },
  totals: { spent_total: 0, spent_period: 0, queries_total: 0, queries_period: 0, images_count: 0, videos_count: 0, calls_count: 0 },
  series: [],
  byAssistant: [],
  transactions: [],
  topups: [],
  topupTotals: [],
  recentMessages: [
    { id: '2', created_at: '2026-12-18T09:00:00Z', agent_id: 12, agent_name: 'Роман', role: 'human', preview: 'после входа', source: 'web', channel_title: null, from_trial: false },
    { id: '1', created_at: '2026-12-18T06:51:23Z', agent_id: 12, agent_name: 'Роман', role: 'human', preview: 'Я бухгалтер', source: 'web', channel_title: null, from_trial: true },
  ],
  payments: [],
};

const ok = (body: unknown) => Promise.resolve({ ok: true, status: 200, json: async () => body });

let view: Mounted | null = null;
afterEach(() => { view?.unmount(); view = null; get.mockReset(); });

async function open() {
  get.mockImplementation((url: string) => (url.includes('/activity') ? ok(ACTIVITY) : ok([])));
  view = mount(<UserActivityDrawer phone="79137566412" onClose={() => {}} />);
  for (let i = 0; i < 6; i++) await flush();
}

describe('UserActivityDrawer — заход и реплики из пробы', () => {
  it('показывает последний заход, когда расхода не было', async () => {
    await open();
    expect(view!.container.textContent).toContain('заход: 05.01.2026');
  });

  it('реплика из пробы помечена, обычная — нет', async () => {
    await open();
    const text = view!.container.textContent ?? '';
    expect(text.match(/из пробы/g)?.length).toBe(1);
  });
});
