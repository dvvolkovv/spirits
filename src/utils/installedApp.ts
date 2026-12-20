/**
 * Кабинет запущен как установленное приложение — с иконки на экране «Домой»
 * (PWA, manifest `display: standalone`), а не во вкладке браузера.
 *
 * На iPhone у такого приложения своё хранилище, отдельное от Safari: токен и
 * отметка «входили», записанные во вкладке, внутри иконки не видны. Поэтому
 * отсутствие токена здесь не значит «новый человек».
 */
export function isInstalledApp(): boolean {
  if (typeof window === 'undefined') return false;
  // Safari на iPhone/iPad: поле есть только у запуска с экрана «Домой».
  if ((window.navigator as any).standalone === true) return true;
  try {
    return !!window.matchMedia?.('(display-mode: standalone)').matches;
  } catch {
    return false;
  }
}
