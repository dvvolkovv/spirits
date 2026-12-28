import { clientTimeZone } from './uploadLimits';

/**
 * Пояс браузера — в профиль, рядом с языком: по нему бэкенд считает время
 * событий и напоминаний. Только если в профиле пусто: поездка не должна сама
 * сдвигать расписание, пояс человек меняет словами ассистенту. UTC отдают
 * браузеры с защитой от слежки — это не город: пусть лучше ассистент спросит.
 */
export function syncTimezone(
  profileTimezone: unknown,
  post: (url: string, body: { timezone: string }) => Promise<unknown>,
): void {
  if (profileTimezone) return;
  const timezone = clientTimeZone();
  if (!timezone || /^(UTC|GMT|Etc\/.*)$/.test(timezone)) return;
  Promise.resolve(post('/webhook/profile-update', { timezone }))
    .catch((e) => console.warn('Не удалось сохранить часовой пояс в профиль:', e));
}
