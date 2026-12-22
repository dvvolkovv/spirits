import i18n from '../i18n';
import { resolveLanguage } from '../i18n/languages';
import { tokenManager } from '../utils/tokenManager';
import { apiClient } from './apiClient';
import { vkReachGoal } from './vkPixel';
import { getSource } from './eventsClient';
import { AuthResponse, RefreshResponse, SMSResponse } from '../types/auth';
import type { Identity, OAuthProviderId } from '../types/auth';

const BASE_URL = import.meta.env.VITE_BACKEND_URL || '';

/**
 * Код ошибки «вход прошёл, но сессию негде хранить»: localStorage переполнен
 * или недоступен (приватный режим, встроенный webview). Отличается от ошибок
 * самого кода — на экране это разные подсказки.
 */
export const STORAGE_FULL = 'Storage unavailable';

/** Итог входа по коду из письма. */
export type EmailCodeResult =
  | { status: 'ok'; accessToken: string }
  | { status: 'link_required'; ticket: string; hint: string }
  | { status: 'wrong' | 'tooMany' | 'storage' | 'error' };

// Атрибуция шага регистрации: прокидываем сессию и источник (utm:vk/cpc и пр.)
// в otp_request/otp_verified, чтобы воронка ПОСЛЕ клика по рекламе перестала
// быть слепой (видеть, где обрывается путь: телефон-стена vs SMS vs дальше).
function attribQuery(): string {
  try {
    const sid = sessionStorage.getItem('linkeon_session_id') || '';
    const src = getSource() || '';
    const p = new URLSearchParams();
    if (sid) p.set('sid', sid);
    if (src) p.set('src', src);
    // Язык интерфейса — чтобы SMS с кодом пришла на нём, а не по-русски.
    // На момент входа профиля ещё нет, читать язык серверу неоткуда.
    p.set('lang', resolveLanguage(i18n.language));
    const s = p.toString();
    return s ? `?${s}` : '';
  } catch {
    return '';
  }
}

/** Неотрицательное число секунд из тела или заголовка Retry-After, иначе null. */
function secondsFrom(value: unknown): number | null {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
}

class AuthService {
  async requestSMSCode(phone: string): Promise<SMSResponse> {
    try {
      const cleanPhone = phone.replace(/\D/g, '');
      const response = await fetch(`${BASE_URL}/webhook/898c938d-f094-455c-86af-969617e62f7a/sms/${cleanPhone}${attribQuery()}`, {
        method: 'GET',
      });

      if (response.ok) {
        return { success: true, message: 'SMS sent' };
      } else if (response.status === 429) {
        // Лимит отправки SMS: сервер говорит, через сколько секунд можно снова.
        const body = await response.json().catch(() => null);
        const retryAfterSec = secondsFrom(body?.retryAfterSec) ?? secondsFrom(response.headers.get('Retry-After')) ?? 60;
        // Вверх до минуты, от часа — вверх до часа: суточный лимит в минутах
        // («через 1378 минут») не читается. Срок не занижаем — иначе человек
        // вернётся раньше и снова упрётся в отказ.
        const minutes = Math.max(1, Math.ceil(retryAfterSec / 60));
        return {
          success: false,
          error: 'too_many_requests',
          retryAfterSec,
          message: minutes < 60
            ? i18n.t('auth.sms.tooManyRequests', { count: minutes })
            : i18n.t('auth.sms.tooManyRequestsHours', { count: Math.ceil(minutes / 60) }),
        };
      } else if (response.status === 400) {
        const body = await response.json().catch(() => null);
        if (body?.error === 'invalid_phone') {
          return { success: false, error: 'invalid_phone', message: i18n.t('auth.sms.invalidPhone') };
        }
        return { success: false, message: 'Failed to send SMS' };
      } else if (response.status === 403) {
        const errorText = await response.text();
        return { success: false, message: errorText || 'User blocked' };
      } else {
        return { success: false, message: 'Failed to send SMS' };
      }
    } catch (error) {
      console.error('Error requesting SMS code:', error);
      return { success: false, message: 'Network error' };
    }
  }

  async verifyCode(phone: string, code: string): Promise<AuthResponse> {
    try {
      const cleanPhone = phone.replace(/\D/g, '');
      const response = await fetch(`${BASE_URL}/webhook/a376a8ed-3bf7-4f23-aaa5-236eea72871b/check-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: cleanPhone,
          code,
          ...Object.fromEntries(new URLSearchParams(attribQuery())),
        }),
      });

      if (response.ok) {
        const contentType = response.headers.get('content-type');

        if (contentType && contentType.includes('application/json')) {
          const data = await response.json();

          if (data['access-token'] && data['refresh-token']) {
            // Сервер код уже принял и погасил — второй раз его не ввести.
            // Если сессию некуда записать, это надо сказать прямо, а не выдавать
            // за неверный код (инцидент 2026-08-07).
            if (!tokenManager.saveTokens(data['access-token'], data['refresh-token'])) {
              return { success: false, error: STORAGE_FULL };
            }
            // Новый пользователь → фиксируем регистрацию в VK-пикселе (цель для
            // оптимизации рекламных кампаний на реальные регистрации).
            if (data['is-new-user']) vkReachGoal('registration');
            return {
              success: true,
              tokens: {
                'access-token': data['access-token'],
                'refresh-token': data['refresh-token']
              }
            };
          }

          return { success: false, error: 'Invalid token response' };
        } else {
          const text = await response.text();
          if (text.trim() === 'Confirmed') {
            return { success: true };
          }

          return { success: false, error: text };
        }
      } else {
        const errorText = await response.text();

        if (errorText.includes('Wrong code')) {
          return { success: false, error: 'Wrong code' };
        } else if (errorText.includes('Code not found')) {
          return { success: false, error: 'Code not found' };
        } else if (errorText.includes('User disable')) {
          return { success: false, error: 'User disable' };
        }

        return { success: false, error: errorText || 'Verification failed' };
      }
    } catch (error) {
      console.error('Error verifying code:', error);
      return { success: false, error: 'Network error' };
    }
  }

  async refreshTokens(): Promise<RefreshResponse | null> {
    const refreshToken = tokenManager.getRefreshToken();

    if (!refreshToken) {
      console.warn('No refresh token available for refresh');
      return null;
    }

    // Проверяем, не истек ли refresh token
    if (tokenManager.isTokenExpired(refreshToken)) {
      console.error('Refresh token has expired');
      tokenManager.clearTokens();
      return null;
    }

    try {
      const response = await fetch(`${BASE_URL}/webhook/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${refreshToken}`,
        },
      });

      if (response.ok) {
        const data = await response.json();

        if (data['access-token'] && data['refresh-token']) {
          // Сохраняем новые токены
          tokenManager.saveTokens(data['access-token'], data['refresh-token']);
          console.log('Tokens successfully refreshed and saved');
          return {
            'access-token': data['access-token'],
            'refresh-token': data['refresh-token']
          };
        } else {
          console.error('Invalid token response format from refresh endpoint');
          return null;
        }
      } else if (response.status === 401) {
        // Refresh token тоже невалиден или истек
        console.error('Refresh token rejected by server (401), clearing tokens');
        tokenManager.clearTokens();
        return null;
      } else {
        console.error(`Token refresh failed with status: ${response.status}`);
        const errorText = await response.text().catch(() => 'Unknown error');
        console.error('Error response:', errorText);
        return null;
      }
    } catch (error) {
      console.error('Network error during token refresh:', error);
      return null;
    }
  }

  async registerReferral(): Promise<void> {
    const slug = localStorage.getItem('referral_slug');
    const expires = Number(localStorage.getItem('referral_slug_expires') || 0);
    if (!slug || Date.now() >= expires) {
      localStorage.removeItem('referral_slug');
      localStorage.removeItem('referral_slug_expires');
      return;
    }
    try {
      const r = await apiClient.post('/webhook/referral/register', { slug });
      const d = await r.json().catch(() => null);
      // ③ CONVERT: запоминаем приветствие рефери (кто пригласил + бонус) для
      // one-time баннера message-match (ReferralWelcomeBanner).
      if (r.ok && d?.success) {
        localStorage.setItem('ll_referral_welcome', JSON.stringify({
          name: d.leader_name || null,
          bonus: d.bonus_tokens || 0,
        }));
      }
    } catch (error) {
      console.error('Error registering referral:', error);
    } finally {
      localStorage.removeItem('referral_slug');
      localStorage.removeItem('referral_slug_expires');
    }
  }

  async requestMagicLink(email: string): Promise<{ sent: boolean }> {
    const resp = await apiClient.post('/webhook/auth/email/request', { email });
    if (!resp.ok) {
      const body = await resp.json().catch(() => ({} as Record<string, unknown>));
      throw new Error((body as Record<string, unknown>)?.error as string || 'request failed');
    }
    return await resp.json();
  }

  /**
   * Вход по коду из письма — в той же вкладке, где запрашивали письмо (ссылка
   * часто открывается в другом браузере). Через fetch, а не apiClient: тот на
   * 401 пытается обновить токен и уводит на экран входа, а 401 здесь — просто
   * «код не подошёл».
   */
  async verifyEmailCode(email: string, code: string): Promise<EmailCodeResult> {
    try {
      const response = await fetch(`${BASE_URL}/webhook/auth/email/verify-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code }),
      });
      const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      if (response.status === 409 && data.error === 'link_required') {
        return { status: 'link_required', ticket: String(data.linkTicket || ''), hint: String(data.phoneHint || '') };
      }
      if (response.status === 401) return { status: data.error === 'too_many_attempts' ? 'tooMany' : 'wrong' };
      if (response.status === 400) return { status: 'wrong' };
      const access = data['access-token'];
      const refresh = data['refresh-token'];
      if (!response.ok || typeof access !== 'string' || typeof refresh !== 'string') return { status: 'error' };
      // Код уже погашен сервером — «неверный» тут сказать нельзя (как у SMS).
      if (!tokenManager.saveTokens(access, refresh)) return { status: 'storage' };
      if (data['is-new-user']) vkReachGoal('registration');
      return { status: 'ok', accessToken: access };
    } catch {
      return { status: 'error' };
    }
  }

  async oauthInit(provider: OAuthProviderId, intent: 'login' | 'link' = 'login'): Promise<{ authorizeUrl: string }> {
    const resp = await apiClient.post('/webhook/auth/oauth/init', { provider, intent });
    // 503 — провайдер объявлен, но ключи на сервере не прописаны. Отличаем
    // от сбоя: «попробуйте позже» тут вводит в заблуждение, пока ключей нет,
    // ответ не изменится.
    if (resp.status === 503) throw new Error('oauth provider not configured');
    if (!resp.ok) throw new Error('oauth init failed');
    return await resp.json();
  }

  /**
   * Вход через Taler ID — отдельный путь, а не общий /auth/oauth/init.
   *
   * Taler ID уже подключён к Linkeon как экосистемный партнёр: там свой
   * зарегистрированный OAuth-клиент и свой redirect_uri. Заводить рядом
   * второго клиента ради входа значило бы держать две регистрации ради
   * одного и того же обмена.
   */
  async taleridLoginStart(): Promise<{ authorizeUrl: string }> {
    const resp = await apiClient.post('/webhook/ecosystem/talerid/login/start', {});
    if (!resp.ok) throw new Error('talerid login start failed');
    return await resp.json();
  }

  async listIdentities(): Promise<Identity[]> {
    const resp = await apiClient.get('/webhook/auth/identities');
    if (!resp.ok) throw new Error('list identities failed');
    return await resp.json();
  }

  async unlinkIdentity(id: string): Promise<{ ok: boolean }> {
    const resp = await apiClient.delete(`/webhook/auth/identities/${id}`);
    return { ok: resp.ok };
  }

  /**
   * Привязать телефон к уже авторизованному аккаунту.
   *
   * SMS шлём через тот же публичный эндпоинт, что и при входе (requestSMSCode),
   * но код здесь НЕ логинит, а привязывается: /auth/identities/link/phone
   * проверяет код и добавляет способ входа к текущему аккаунту. Если этот номер
   * уже занят другим аккаунтом — сервер вернёт 409 (reason=conflict), и человек
   * может слить аккаунты как при OAuth.
   */
  async linkPhone(phone: string, code: string): Promise<{ ok: boolean; reason?: string }> {
    const cleanPhone = phone.replace(/\D/g, '');
    const resp = await apiClient.post('/webhook/auth/identities/link/phone', { phone: cleanPhone, code });
    if (resp.ok) return { ok: true };
    const body = await resp.json().catch(() => ({}));
    return { ok: false, reason: (body as any)?.error || 'link_failed' };
  }

  logout(): void {
    tokenManager.clearTokens();
  }
}

export const authService = new AuthService();
