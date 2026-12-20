import type { GuestMode } from './guestTypes';

export type UnauthEntry = 'guest' | 'login';

export interface EntryInput {
  /** Нативная сборка (Capacitor): там вход открывается из лаунчера, проба не нужна. */
  native: boolean;
  /** Запуск с иконки на экране «Домой» (PWA). На iPhone у неё своё хранилище,
   * без токена из Safari, — пустое хранилище тут не значит «новый человек». */
  installedApp: boolean;
  /** Адрес с ?login=1 — человек нажал «Войти» (например, на странице
   * «Ссылка устарела»), ему нужен вход, а не проба. */
  loginRequested: boolean;
  /** Режим с сервера; null — сервер не ответил. */
  mode: GuestMode | null;
  /** Вкладка открыта с ?trial=1. */
  preview: boolean;
  /** С этого устройства уже входили. */
  hasAccount: boolean;
  pathname: string;
}

/**
 * Кого кабинет без входа встречает пробой (spec 2026-10-30-guest-trial):
 * новое устройство на / или /chat в вебе. Все остальные — экраном входа, как раньше.
 * Иконку на экране «Домой» ставят те, кто уже пришёл к нам, — им нужен их аккаунт.
 */
export function decideUnauthEntry(i: EntryInput): UnauthEntry {
  if (i.native || i.installedApp || i.loginRequested || i.hasAccount) return 'login';
  const path = i.pathname.replace(/\/+$/, '') || '/';
  if (path !== '/' && path !== '/chat') return 'login';
  if (i.mode === 'on') return 'guest';
  if (i.mode === 'preview' && i.preview) return 'guest';
  return 'login';
}
