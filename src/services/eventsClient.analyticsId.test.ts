import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { analyticsUserId } from './eventsClient';

/**
 * Фронтовые события (app_open, file_pick, chat_files_* …) уходили только при
 * user.phone. У вошедших по почте, Google, Яндексу user.phone пустой — их
 * событий не было вовсе: 22.12.2026 у семи почтовых и OAuth-аккаунтов из 22
 * регистраций за месяц ни одного app_open. user_id события — внутренний id
 * аккаунта (backendUserId из профиля: номер у телефонных, UUID у остальных).
 */
describe('analyticsUserId', () => {
  it('внутренний id из профиля — в первую очередь', () => {
    expect(analyticsUserId({ backendUserId: '60b1126c-fcca-450e-ad67-e98ea4f43155', phone: '' })).toBe('60b1126c-fcca-450e-ad67-e98ea4f43155');
    expect(analyticsUserId({ backendUserId: '79137566412', phone: '+79137566412' })).toBe('79137566412');
  });

  it('профиль ещё не загрузился — номер', () => {
    expect(analyticsUserId({ phone: '79137566412' })).toBe('79137566412');
  });

  it('нет ни того, ни другого — null (событие не шлётся)', () => {
    expect(analyticsUserId({ phone: '' })).toBeNull();
    expect(analyticsUserId(null)).toBeNull();
    expect(analyticsUserId(undefined)).toBeNull();
  });
});

describe('потребители шлют события по analyticsUserId, а не по user.phone', () => {
  const app = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');
  const chat = readFileSync(join(__dirname, '..', 'components', 'chat', 'ChatInterface.tsx'), 'utf8');

  it('app_open — и у вошедших по почте/OAuth', () => {
    expect(app).toMatch(/trackAuthed\('app_open', analyticsId\)/);
    expect(app).toContain('analyticsUserId(user)');
    expect(app).not.toMatch(/trackAuthed\('app_open', user\.phone\)/);
  });

  it('в ChatInterface ни одно trackAuthed не берёт user.phone', () => {
    expect(chat).not.toMatch(/trackAuthed\([^)]*user\??\.phone/);
    expect(chat).toContain('analyticsIdRef.current = analyticsUserId(user)');
  });
});
