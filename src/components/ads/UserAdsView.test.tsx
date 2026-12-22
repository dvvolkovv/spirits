// @vitest-environment jsdom
/**
 * Раздел «Реклама»: что видит человек.
 *
 * Главное — обязательная фраза у «Отключить» (иначе человек считает, что
 * отозвал доступ), строка «Без кампании» (иначе итог не сходится с суммой
 * строк) и то, что введённый секрет не оседает ни в хранилище браузера, ни в адресе.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { byButton, byLabel, byLink, clickAsync, flush, mount, tRu, type, visibleText } from '../../test/dom';
import type { Mounted } from '../../test/dom';
import UserAdsView, { VK_API_ACCESS_URL } from './UserAdsView';
import { apiClient } from '../../services/apiClient';

vi.mock('react-i18next', async () => {
  const { tRu: t } = await import('../../test/dom');
  return { useTranslation: () => ({ t, i18n: { language: 'ru' } }) };
});
vi.mock('../../services/apiClient', () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));

const api = vi.mocked(apiClient);
const ok = (body: unknown) => ({ ok: true, json: async () => body }) as any;
const fail = (body: unknown) => ({ ok: false, status: 400, json: async () => body }) as any;
const settle = async () => { await flush(); await flush(); await flush(); };

const SECRET = 'СЕКРЕТ-ЗНАЧЕНИЕ-12345';
const dashboard = {
  campaigns: [
    { planId: 1, name: 'Весенняя акция', state: 'delivering', shows: 1000, clicks: 50, spent: 500, ctr: 5, cpc: 10, banners: [] },
  ],
  unassignedBanners: [{ bannerId: 77, name: '', state: 'unknown', shows: 200, clicks: 0, spent: 40 }],
  totals: { shows: 1200, clicks: 50, spent: 540 },
  updatedAt: '2026-12-17T10:00:00.000Z',
};
const connected = { connected: true, cabinetName: 'Салон Анны', checkedAt: '2026-12-17T10:00:00.000Z', lastReason: null };

let view: Mounted | null = null;
const render = () => { view = mount(<UserAdsView />); return view.container; };

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); sessionStorage.clear(); window.history.replaceState({}, '', '/ads'); });
afterEach(() => { view?.unmount(); view = null; });

describe('раздел «Реклама»: не подключён', () => {
  beforeEach(() => {
    api.get.mockResolvedValue(ok({ connected: false, cabinetName: null, checkedAt: null, lastReason: null }));
  });

  it('форма с двумя полями и подсказкой, как получить ключ; без рекламного жаргона', async () => {
    const c = render();
    await settle();
    expect(byLabel(c, /client_id/)).not.toBeNull();
    expect(byLabel(c, /client_secret/)).not.toBeNull();
    expect(byLabel(c, /client_secret/)!.type).toBe('password');
    const text = visibleText(c);
    expect(text).toContain(tRu('ads.step1'));
    expect(text).toContain(tRu('ads.step4'));
    expect(byLink(c, new RegExp(tRu('ads.open_vk')))!.getAttribute('href')).toBe(VK_API_ACCESS_URL);
    expect(text).not.toMatch(/CTR|CPC|CPM|impression/i);
  });

  it('ключи уходят одним POST /connect и нигде не остаются: ни в хранилище, ни в адресе, ни в полях', async () => {
    api.post.mockResolvedValue(ok({ connected: true, cabinetName: 'Салон Анны' }));
    const c = render();
    await settle();
    type(byLabel(c, /client_id/)!, '  cid-1 ');
    type(byLabel(c, /client_secret/)!, SECRET);
    api.get.mockImplementation(async (url: string) => (url.includes('dashboard') ? ok(dashboard) : ok(connected)));
    await clickAsync(byButton(c, new RegExp(tRu('ads.connect_button')))!);
    await settle();

    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post).toHaveBeenCalledWith('/webhook/vk-ads/connect', { clientId: 'cid-1', clientSecret: SECRET });
    const dump = JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + window.location.href;
    expect(dump).not.toContain(SECRET);
    // Ни в одном GET секрета нет — он ходит только телом POST.
    expect(JSON.stringify(api.get.mock.calls)).not.toContain(SECRET);
    // После подключения поле секрета не рендерится вовсе.
    expect(visibleText(c)).toContain('Салон Анны');
    expect(c.querySelector('input[type=password]')).toBeNull();
  });

  it('отказ VK объясняется человеческим текстом по коду причины; ключ не очищается', async () => {
    api.post.mockResolvedValue(fail({ error: 'bad_key', message: 'ТЕКСТ СЕРВЕРА' }));
    const c = render();
    await settle();
    type(byLabel(c, /client_id/)!, 'cid');
    type(byLabel(c, /client_secret/)!, SECRET);
    await clickAsync(byButton(c, new RegExp(tRu('ads.connect_button')))!);
    await settle();
    expect(visibleText(c)).toContain(tRu('ads.err_bad_key'));
    expect(visibleText(c)).not.toContain('ТЕКСТ СЕРВЕРА');
  });

  it('пустые поля — запрос не уходит', async () => {
    const c = render();
    await settle();
    await clickAsync(byButton(c, new RegExp(tRu('ads.connect_button')))!);
    expect(api.post).not.toHaveBeenCalled();
    expect(visibleText(c)).toContain(tRu('ads.fill_both'));
  });
});

describe('раздел «Реклама»: подключён', () => {
  beforeEach(() => {
    api.get.mockImplementation(async (url: string) => (url.includes('dashboard') ? ok(dashboard) : ok(connected)));
  });

  it('у кнопки «Отключить» — обязательная фраза и ссылка на место в VK', async () => {
    const c = render();
    await settle();
    expect(byButton(c, new RegExp(tRu('ads.disconnect_button')))).not.toBeNull();
    expect(visibleText(c)).toContain(
      'Отключение удалит ключ у нас. Сам ключ останется рабочим, пока вы не удалите приложение в своём кабинете VK',
    );
    expect(byLink(c, new RegExp(tRu('ads.disconnect_vk_link')))!.getAttribute('href')).toBe(VK_API_ACCESS_URL);
  });

  it('имя кабинета, время проверки, кампании и итог; «Без кампании» показана, итог сходится', async () => {
    const c = render();
    await settle();
    const text = visibleText(c);
    expect(text).toContain('Салон Анны');
    expect(text).toContain('Весенняя акция');
    expect(text).toContain(tRu('ads.unassigned_title'));
    expect(text).toContain(tRu('ads.unnamed_banner', { id: 77 }));
    // 500 + 40 = 540: итог равен сумме видимых строк
    expect(text).toMatch(/540,00\s*₽/);
    expect(api.get).toHaveBeenCalledWith('/webhook/vk-ads/dashboard?windowDays=30');
  });

  it('у включённой кампании рядом с цифрами стоит предупреждение: VK считает с опозданием', async () => {
    // Статистика VK запаздывает на ЧАСЫ (проверено живыми запусками 21.12.2026):
    // нули у свежей кампании — «VK ещё не посчитал», а не «показов не было».
    const c = render();
    await settle();
    expect(visibleText(c)).toContain(tRu('ads.stats_lag_hint'));
  });

  it('все кампании на паузе — предупреждения нет: цифры уже досчитаны', async () => {
    api.get.mockImplementation(async (url: string) =>
      url.includes('dashboard')
        ? ok({ ...dashboard, campaigns: [{ ...dashboard.campaigns[0], state: 'paused' }] })
        : ok(connected));
    const c = render();
    await settle();
    expect(visibleText(c)).not.toContain(tRu('ads.stats_lag_hint'));
  });

  it('последняя проверка не удалась — причина словами, без свободного текста', async () => {
    api.get.mockImplementation(async (url: string) =>
      url.includes('dashboard') ? ok(dashboard) : ok({ ...connected, lastReason: 'no_rights' }));
    const c = render();
    await settle();
    expect(visibleText(c)).toContain(tRu('ads.reason_no_rights'));
  });

  it('«Отключить» шлёт DELETE и возвращает форму', async () => {
    api.delete.mockResolvedValue({ ok: true, status: 204 } as any);
    const c = render();
    await settle();
    api.get.mockResolvedValue(ok({ connected: false, cabinetName: null, checkedAt: null, lastReason: null }));
    await clickAsync(byButton(c, new RegExp(tRu('ads.disconnect_button')))!);
    await settle();
    expect(api.delete).toHaveBeenCalledWith('/webhook/vk-ads/account');
    expect(byLabel(c, /client_secret/)).not.toBeNull();
  });

  it('цифр ещё нет — объясняет, а не рисует нули', async () => {
    api.get.mockImplementation(async (url: string) =>
      url.includes('dashboard')
        ? ok({ campaigns: [], unassignedBanners: [], totals: { shows: 0, clicks: 0, spent: 0 }, updatedAt: null })
        : ok(connected));
    const c = render();
    await settle();
    expect(visibleText(c)).toContain(tRu('ads.no_data'));
  });

  it('сводка не загрузилась (500, сбой сети, битый ответ) — отдельный текст, а не «цифр пока нет»', async () => {
    const cases: Array<() => Promise<any>> = [
      async () => ({ ok: false, status: 500, json: async () => ({}) }),
      async () => { throw new Error('network'); },
      async () => ok({ nonsense: true }),
    ];
    for (const bad of cases) {
      api.get.mockImplementation(async (url: string) => (url.includes('dashboard') ? bad() : ok(connected)));
      const c = render();
      await settle();
      expect(visibleText(c)).toContain(tRu('ads.stats_error'));
      expect(visibleText(c)).not.toContain(tRu('ads.no_data'));
      view?.unmount(); view = null;
    }
  });
});

// Раздел переехал вкладкой в Студию (18.12.2026). Во вкладке заголовок рисует
// сама Студия: своя шапка здесь задвоила бы название, а свой overflow-y-auto
// дал бы вторую полосу прокрутки внутри уже прокручиваемой страницы.
describe('раздел внутри Студии', () => {
  beforeEach(() => {
    api.get.mockResolvedValue(ok({ connected: false, cabinetName: null, checkedAt: null, lastReason: null }));
  });

  it('embedded: без своей шапки и без своей прокрутки, содержимое на месте', async () => {
    view = mount(<UserAdsView embedded />);
    await settle();
    // Проверяем заголовок разметкой, а не текстом: слово «Реклама» встречается
    // и в теле («кабинет VK Реклама»), поиском по тексту шапку не отличить.
    expect(view.container.querySelector('h1')).toBeNull();
    expect(visibleText(view.container)).toContain(tRu('ads.connect_title'));
    expect(view.container.querySelector('.overflow-y-auto')).toBeNull();
  });

  it('своим экраном шапка остаётся', async () => {
    const c = render();
    await settle();
    expect(c.querySelector('h1')?.textContent).toContain(tRu('ads.title'));
  });
});

// Кампании в разделе: список приходит отдельным запросом, а отключение при
// идущей кампании — не ошибка, а развилка «остановить и отключить» (§5 спеки).
describe('кампании в разделе', () => {
  const draftRow = {
    id: 'd1', state: 'awaiting', objective: 'site', title: 'Весенняя акция',
    targetUrl: 'https://example.ru/', amountRub: 3000, dateStart: '2026-12-20', dateEnd: '2026-12-27',
    geoRegions: [188], ageFrom: 25, ageTo: 45, sex: 'any', headline: 'Косметолог рядом',
    body: 'Первая консультация', cta: 'learnMore', creatives: [], version: 2,
    confirmedAmountRub: null, confirmedAt: null, lastReason: null, updatedAt: null, missing: [],
  };
  const route = (url: string) => {
    if (url.includes('/vk-ads/account')) return ok(connected);
    if (url.includes('/vk-ads/dashboard')) return ok(dashboard);
    if (url.includes('/vk-ads/drafts')) return ok({ drafts: [draftRow] });
    return ok({});
  };

  it('кампания показана с суммой и кнопкой «Запустить»', async () => {
    api.get.mockImplementation(async (url: string) => route(url));
    const c = render();
    await settle();

    const text = visibleText(c);
    expect(text).toContain(tRu('ads.campaigns_title'));
    expect(text).toContain('Весенняя акция');
    expect(text).toContain('3 000');
    expect(byButton(c, new RegExp(tRu('ads.launch_button')))).not.toBeNull();
  });

  it('«Запустить» шлёт версию и сумму на ручку запуска', async () => {
    api.get.mockImplementation(async (url: string) => route(url));
    api.post.mockResolvedValue(ok({ state: 'running' }));
    const c = render();
    await settle();

    await clickAsync(byButton(c, new RegExp(tRu('ads.launch_button')))!);

    expect(api.post).toHaveBeenCalledWith('/webhook/vk-ads/drafts/d1/launch', { version: 2, amountRub: 3000 });
  });

  it('отключение при идущей кампании предлагает остановить и отключить', async () => {
    api.get.mockImplementation(async (url: string) => route(url));
    api.delete.mockResolvedValueOnce(fail({ error: 'campaigns_running', count: 1 }));
    const c = render();
    await settle();

    await clickAsync(byButton(c, new RegExp(tRu('ads.disconnect_button')))!);

    expect(visibleText(c)).toContain(tRu('ads.disconnect_stop_first'));
    const again = byButton(c, new RegExp(tRu('ads.disconnect_stop_and_go')))!;
    api.delete.mockResolvedValueOnce(ok({}));
    await clickAsync(again);
    expect(api.delete).toHaveBeenLastCalledWith('/webhook/vk-ads/account?stopRunning=1');
  });
});
