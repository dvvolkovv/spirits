// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  allowedDestination,
  forgetPendingDestination,
  rememberPendingDestination,
  takePendingDestination,
} from './pendingDestination';
import { SECTION_LINKS } from './cabinetSections';

const NOW = 1_700_000_000_000;
const HOUR = 60 * 60 * 1000;

describe('раздел, куда человек шёл до входа', () => {
  beforeEach(() => localStorage.clear());

  it('вкладка продуктов запоминается и отдаётся один раз', () => {
    expect(rememberPendingDestination('/studio', '?tab=products', NOW)).toBe(true);
    expect(takePendingDestination(NOW + 1000)).toBe('/studio?tab=products');
    expect(takePendingDestination(NOW + 2000)).toBeNull();
  });

  it('лишние параметры адреса отбрасываются', () => {
    rememberPendingDestination('/studio', '?tab=products&utm_content=sites&lang=en', NOW);
    expect(takePendingDestination(NOW)).toBe('/studio?tab=products');
  });

  // Белый список: иначе адрес из ссылки превратил бы кабинет в открытый редирект.
  it('адреса не из списка не запоминаются', () => {
    const others: [string, string][] = [
      ['/studio', ''],
      ['/admin', '?tab=products'],
      ['//evil.example/studio', '?tab=products'],
      ['/chat', ''],
      ['/studio', '?tab=productsx'],
      ['/studio', '?tab=bots&tab=products'],
      ['/studio', '?tab=other'],
      ['/profile', ''],
      ['/profile', '?open=integrations'],
      ['/profile', '?open=zoom&open=talerid'],
      ['/search', ''],
      ['/settings', '?open=zoom'],
    ];
    for (const [path, search] of others) {
      expect(rememberPendingDestination(path, search, NOW), `${path}${search}`).toBe(false);
    }
    expect(takePendingDestination(NOW)).toBeNull();
  });

  it('через час забывается', () => {
    rememberPendingDestination('/studio', '?tab=products', NOW);
    expect(takePendingDestination(NOW + HOUR - 1)).toBe('/studio?tab=products');
    rememberPendingDestination('/studio', '?tab=products', NOW);
    expect(takePendingDestination(NOW + HOUR)).toBeNull();
    rememberPendingDestination('/studio', '?tab=products', NOW);
    expect(takePendingDestination(NOW + HOUR + 1)).toBeNull();
    expect(localStorage.getItem('pending_destination')).toBeNull();
  });

  it('подменённая запись не уводит за пределы списка', () => {
    localStorage.setItem('pending_destination', JSON.stringify({ value: 'https://evil.example/', expires: NOW + HOUR }));
    expect(takePendingDestination(NOW)).toBeNull();
  });

  it('подменённая запись с разрешённым путём на чужом хосте не отдаётся', () => {
    for (const value of ['https://evil.example/studio?tab=products', '//evil.example/studio?tab=products']) {
      localStorage.setItem('pending_destination', JSON.stringify({ value, expires: NOW + HOUR }));
      expect(takePendingDestination(NOW), value).toBeNull();
    }
  });

  it('отдаётся канонический адрес, а не строка из хранилища', () => {
    localStorage.setItem('pending_destination', JSON.stringify({ value: '/studio?tab=products&next=//evil.example', expires: NOW + HOUR }));
    expect(takePendingDestination(NOW)).toBe('/studio?tab=products');
  });

  it('битая запись не роняет и стирается', () => {
    localStorage.setItem('pending_destination', '{oops');
    expect(takePendingDestination(NOW)).toBeNull();
    expect(localStorage.getItem('pending_destination')).toBeNull();
  });

  it('запись без срока не живёт вечно', () => {
    localStorage.setItem('pending_destination', JSON.stringify({ value: '/studio?tab=products' }));
    expect(takePendingDestination(NOW)).toBeNull();
  });

  it('forget стирает запомненное', () => {
    rememberPendingDestination('/studio', '?tab=products', NOW);
    forgetPendingDestination();
    expect(takePendingDestination(NOW)).toBeNull();
  });

  it('канонический вид адреса', () => {
    expect(allowedDestination('/studio', '?tab=products')).toBe('/studio?tab=products');
    expect(allowedDestination('/studio', '?tab=other')).toBeNull();
  });

  // С 16.12.2026 голый /studio — Изображения, а у Ассистентов свой адрес:
  // теперь и он, и вкладки генераторов переживают вход.
  it('вкладки Студии с генераторами и ассистентами переживают вход', () => {
    for (const tab of ['images', 'video', 'agents']) {
      expect(allowedDestination('/studio', `?tab=${tab}&utm_source=kb`), tab).toBe(`/studio?tab=${tab}`);
    }
  });

  it('ссылка на карточку переживает вход: action с uuid сохраняется, мусор — нет', () => {
    const id = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
    expect(allowedDestination('/studio', `?tab=products&action=${id}`)).toBe(`/studio?tab=products&action=${id}`);
    expect(allowedDestination('/studio', '?tab=products&action=<script>')).toBe('/studio?tab=products');
  });

  it('вкладка Telegram-ботов тоже переживает вход', () => {
    expect(rememberPendingDestination('/studio', '?tab=bots&utm_source=kb', NOW)).toBe(true);
    expect(takePendingDestination(NOW)).toBe('/studio?tab=bots');
  });

  it('ссылка ассистента на карточку профиля переживает вход, лишнее отбрасывается', () => {
    expect(rememberPendingDestination('/profile', '?open=zoom&zoom_connect=ok', NOW)).toBe(true);
    expect(takePendingDestination(NOW)).toBe('/profile?open=zoom');
    expect(allowedDestination('/profile', '?settings=1')).toBe('/profile?settings=1');
  });

  // Тот же перечень, что дают ассистенты (cabinetSections.ts, общая таблица с бэком).
  it('каждый адрес раздела с параметром запоминается как есть, голый — нет', () => {
    for (const link of SECTION_LINKS) {
      const [path, query = ''] = link.split('?');
      expect(allowedDestination(path, query ? `?${query}` : ''), link).toBe(query ? link : null);
    }
  });
});
