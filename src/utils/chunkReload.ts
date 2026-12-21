/**
 * Самолечение сорвавшейся загрузки куска бандла.
 *
 * Кабинет грузится по частям: экран подтягивается динамическим `import()` в тот
 * момент, когда человек на него заходит. Если этот запрос сорвётся — медленная
 * сеть, обрыв, мгновение между выкатами, — браузер запомнит ОТКАЗ на всю жизнь
 * страницы и второй раз за файлом не пойдёт. Экран остаётся сломанным, пока
 * человек сам не нажмёт F5; сам он об этом не догадывается, а видит английский
 * `TypeError`.
 *
 * Поэтому: один автоматический перезапуск страницы на такой срыв. Ровно один —
 * отметка в `sessionStorage` держит минуту, иначе страница с настоящей
 * поломкой зациклилась бы в перезагрузках.
 */

/** Отметка времени последней автоматической; живёт во вкладке, не переживает её. */
export const CHUNK_RELOAD_KEY = 'linkeon_chunk_reload_at';

/** Пока отметка свежа, второй перезагрузки не будет. */
const COOLDOWN_MS = 60_000;

const CHUNK_PATTERNS = [
  /dynamically imported module/i,   // Chrome, Firefox
  /Importing a module script failed/i, // Safari
  /Unable to preload CSS/i,         // помощник Vite на стилях чанка
];

/**
 * Срыв загрузки чанка, а не ошибка в коде. Намеренно принимаем только объекты
 * ошибок: голая строка «Failed to fetch» приходит из сетевых мест, где
 * перезагружать страницу нечего.
 */
export function isChunkLoadError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { message?: unknown; name?: unknown };
  if (e.name === 'ChunkLoadError') return true;
  const message = typeof e.message === 'string' ? e.message : '';
  return CHUNK_PATTERNS.some((re) => re.test(message));
}

function readMark(): number {
  try {
    const raw = sessionStorage.getItem(CHUNK_RELOAD_KEY);
    const n = raw === null ? NaN : Number(raw);
    return Number.isFinite(n) ? n : 0;
  } catch {
    // Приватное окно или запрет на хранилище: отметки нет — ведём себя как при первом срыве.
    return 0;
  }
}

function writeMark(now: number): void {
  try {
    sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now));
  } catch {
    /* хранилище недоступно — перезагрузку это не отменяет */
  }
}

/**
 * Перезагрузить страницу, если с прошлой автоперезагрузки прошла минута.
 * Возвращает, была ли перезагрузка: по этому ответу вызывающий решает, показывать
 * ли человеку экран ошибки.
 */
export function reloadOnceForChunk(
  now: number = Date.now(),
  reload: () => void = () => window.location.reload(),
): boolean {
  if (now - readMark() < COOLDOWN_MS) return false;
  writeMark(now);
  reload();
  return true;
}

/**
 * Vite сам сообщает о сорвавшейся подгрузке событием `vite:preloadError`.
 * Гасим событие (иначе Vite бросит ошибку дальше) и перезагружаемся один раз.
 */
export function initChunkReload(): void {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    reloadOnceForChunk();
  });
}
