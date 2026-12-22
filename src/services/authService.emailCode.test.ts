import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';

vi.mock('./apiClient', () => ({ apiClient: {} }));
vi.mock('./vkPixel', () => ({ vkReachGoal: vi.fn() }));
vi.mock('./eventsClient', () => ({ getSource: () => null }));
vi.mock('../utils/tokenManager', () => ({ tokenManager: { saveTokens: vi.fn(() => true) } }));

import { authService } from './authService';
import { tokenManager } from '../utils/tokenManager';
import { vkReachGoal } from './vkPixel';

/**
 * Вход по коду из письма (POST /webhook/auth/email/verify-code). Через fetch,
 * а не apiClient: тот на 401 пытается обновить токен и уводит на экран
 * входа — а 401 здесь просто «код не подошёл».
 */
const fetchMock = vi.fn();
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

beforeAll(() => vi.stubGlobal('fetch', fetchMock));
afterEach(() => { fetchMock.mockReset(); vi.mocked(tokenManager.saveTokens).mockReset().mockReturnValue(true); vi.mocked(vkReachGoal).mockReset(); });
afterAll(() => vi.unstubAllGlobals());

describe('authService.verifyEmailCode', () => {
  it('верный код — токены сохранены, ok с access-токеном', async () => {
    fetchMock.mockResolvedValueOnce(reply(200, { 'access-token': 'acc', 'refresh-token': 'ref', 'is-new-user': true }));
    expect(await authService.verifyEmailCode('a@example.com', '012345')).toEqual({ status: 'ok', accessToken: 'acc' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/webhook\/auth\/email\/verify-code$/);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ email: 'a@example.com', code: '012345' });
    expect(tokenManager.saveTokens).toHaveBeenCalledWith('acc', 'ref');
    expect(vkReachGoal).toHaveBeenCalledWith('registration');
  });

  it('не новый пользователь — без цели регистрации', async () => {
    fetchMock.mockResolvedValueOnce(reply(200, { 'access-token': 'acc', 'refresh-token': 'ref', 'is-new-user': false }));
    await authService.verifyEmailCode('a@example.com', '012345');
    expect(vkReachGoal).not.toHaveBeenCalled();
  });

  it('неверный код — wrong', async () => {
    fetchMock.mockResolvedValueOnce(reply(401, { error: 'invalid_code' }));
    expect(await authService.verifyEmailCode('a@example.com', '999999')).toEqual({ status: 'wrong' });
  });

  it('попытки кончились — tooMany', async () => {
    fetchMock.mockResolvedValueOnce(reply(401, { error: 'too_many_attempts' }));
    expect(await authService.verifyEmailCode('a@example.com', '999999')).toEqual({ status: 'tooMany' });
  });

  it('почта в анкете другого аккаунта — link_required с билетом и подсказкой', async () => {
    fetchMock.mockResolvedValueOnce(reply(409, { error: 'link_required', linkTicket: 't-1', phoneHint: '+7 900 ***-**-00' }));
    expect(await authService.verifyEmailCode('a@example.com', '012345')).toEqual({ status: 'link_required', ticket: 't-1', hint: '+7 900 ***-**-00' });
  });

  it('сессию некуда записать — storage (код уже погашен, «неверный» сказать нельзя)', async () => {
    vi.mocked(tokenManager.saveTokens).mockReturnValue(false);
    fetchMock.mockResolvedValueOnce(reply(200, { 'access-token': 'acc', 'refresh-token': 'ref' }));
    expect(await authService.verifyEmailCode('a@example.com', '012345')).toEqual({ status: 'storage' });
  });

  it('сбой сети и 5xx — error', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    expect(await authService.verifyEmailCode('a@example.com', '012345')).toEqual({ status: 'error' });
    fetchMock.mockResolvedValueOnce(reply(502, { error: 'bad gateway' }));
    expect(await authService.verifyEmailCode('a@example.com', '012345')).toEqual({ status: 'error' });
  });
});
