import { describe, it, expect, vi, afterEach } from 'vitest';
import { syncTimezone } from './syncTimezone';

describe('пояс браузера в профиль', () => {
  afterEach(() => vi.restoreAllMocks());
  const zone = (timeZone: string | undefined) =>
    vi.spyOn(Intl, 'DateTimeFormat').mockReturnValue({ resolvedOptions: () => ({ timeZone }) } as any);

  it('в профиле пусто — один запрос с поясом браузера', () => {
    zone('Europe/Moscow');
    const post = vi.fn(async () => undefined);
    syncTimezone(undefined, post);
    expect(post.mock.calls).toEqual([['/webhook/profile-update', { timezone: 'Europe/Moscow' }]]);
  });
  it('пояс уже есть — поездка его не меняет', () => {
    zone('Asia/Dubai');
    const post = vi.fn(async () => undefined);
    syncTimezone('Europe/Moscow', post);
    expect(post).not.toHaveBeenCalled();
  });
  it('UTC — это защита от слежки, а не город: не записываем, ассистент спросит', () => {
    const post = vi.fn(async () => undefined);
    for (const tz of ['UTC', 'GMT', 'Etc/UTC', 'Etc/GMT-3']) { zone(tz); syncTimezone(null, post); }
    expect(post).not.toHaveBeenCalled();
  });
  it('браузер пояса не знает — молчим; сбой запроса наружу не летит', async () => {
    zone(undefined);
    const post = vi.fn(async () => undefined);
    syncTimezone(null, post);
    expect(post).not.toHaveBeenCalled();
    zone('Europe/Moscow');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    syncTimezone(null, async () => { throw new Error('offline'); });
    await new Promise((r) => setTimeout(r, 0));
    expect(warn).toHaveBeenCalled();
  });
});
