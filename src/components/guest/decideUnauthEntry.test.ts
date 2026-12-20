import { describe, expect, it } from 'vitest';
import { decideUnauthEntry } from './decideUnauthEntry';

const guest = { native: false, installedApp: false, loginRequested: false, mode: 'on' as const, preview: false, hasAccount: false, pathname: '/chat' };

describe('проба или экран входа', () => {
  it('новое устройство, режим «вкл», / или /chat — проба', () => {
    expect(decideUnauthEntry(guest)).toBe('guest');
    expect(decideUnauthEntry({ ...guest, pathname: '/' })).toBe('guest');
  });
  it('устройство, где входили, — вход', () => {
    expect(decideUnauthEntry({ ...guest, hasAccount: true })).toBe('login');
  });
  it('нативная сборка — вход', () => {
    expect(decideUnauthEntry({ ...guest, native: true })).toBe('login');
  });
  // 19.12.2026: человек вошёл в Safari, добавил сайт на экран «Домой» и открыл
  // иконку. У такого приложения на iPhone своё хранилище — ни токена, ни
  // отметки «входили» там нет, и вместо его аккаунта встречала гостевая проба.
  it('запуск с экрана «Домой» (установленное приложение) — вход', () => {
    expect(decideUnauthEntry({ ...guest, installedApp: true })).toBe('login');
    expect(decideUnauthEntry({ ...guest, installedApp: true, pathname: '/' })).toBe('login');
    expect(decideUnauthEntry({ ...guest, installedApp: true, mode: 'preview', preview: true })).toBe('login');
  });
  // Кнопка «Войти» со страницы «Ссылка устарела» (письмо со входом открыли
  // позже 10 минут): человек хочет войти, проба с Романом ему не к месту.
  it('?login=1 — вход, даже на новом устройстве', () => {
    expect(decideUnauthEntry({ ...guest, loginRequested: true })).toBe('login');
    expect(decideUnauthEntry({ ...guest, loginRequested: true, pathname: '/' })).toBe('login');
  });
  it('другие разделы кабинета — вход', () => {
    expect(decideUnauthEntry({ ...guest, pathname: '/studio' })).toBe('login');
    expect(decideUnauthEntry({ ...guest, pathname: '/image-gen' })).toBe('login');
  });
  it('«предпросмотр» — только с ?trial=1, «выкл» и неизвестно — вход', () => {
    expect(decideUnauthEntry({ ...guest, mode: 'preview' })).toBe('login');
    expect(decideUnauthEntry({ ...guest, mode: 'preview', preview: true })).toBe('guest');
    expect(decideUnauthEntry({ ...guest, mode: 'off', preview: true })).toBe('login');
    expect(decideUnauthEntry({ ...guest, mode: null })).toBe('login');
  });
  it('хвостовой слэш в пути не считается другим разделом', () => {
    expect(decideUnauthEntry({ ...guest, pathname: '/chat/' })).toBe('guest');
    expect(decideUnauthEntry({ ...guest, pathname: '//' })).toBe('guest');
    expect(decideUnauthEntry({ ...guest, pathname: '/chatroom' })).toBe('login');
    expect(decideUnauthEntry({ ...guest, pathname: '/studio/' })).toBe('login');
  });
});
