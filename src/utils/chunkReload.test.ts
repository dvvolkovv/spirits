// @vitest-environment jsdom
//
// Сорвавшаяся загрузка куска бандла ломает экран насовсем: браузер запоминает
// ОТКАЗ динамического import() на всю жизнь страницы и второй раз за файлом не
// идёт. 21.12.2026 так и вышло у владельца — «Failed to fetch dynamically
// imported module: …/ChatPage-11zB5Ags.js», хотя файл на сервере лежал целый и
// отдавался. Лечится перезагрузкой; вот она и делается сама.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHUNK_RELOAD_KEY, isChunkLoadError, reloadOnceForChunk } from './chunkReload';

describe('isChunkLoadError', () => {
  it('узнаёт срыв загрузки чанка в разных браузерах', () => {
    const cases = [
      'Failed to fetch dynamically imported module: https://my.linkeon.io/assets/ChatPage-11zB5Ags.js',
      'error loading dynamically imported module: /assets/AdminPage.js',
      'Importing a module script failed.',
      'Unable to preload CSS for /assets/index.css',
    ];
    for (const message of cases) expect(isChunkLoadError(new TypeError(message))).toBe(true);
  });

  it('не принимает за срыв обычную ошибку кода', () => {
    expect(isChunkLoadError(new TypeError('x.map is not a function'))).toBe(false);
    expect(isChunkLoadError(new Error('Не хватает токенов'))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
    expect(isChunkLoadError('Failed to fetch')).toBe(false);
  });
});

describe('reloadOnceForChunk', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('первый срыв — перезагружает страницу и запоминает отметку', () => {
    const reload = vi.fn();
    expect(reloadOnceForChunk(1_000_000, reload)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(CHUNK_RELOAD_KEY)).toBe('1000000');
  });

  it('повторный срыв сразу после перезагрузки — НЕ перезагружает: иначе вечный круг', () => {
    const reload = vi.fn();
    reloadOnceForChunk(1_000_000, reload);
    expect(reloadOnceForChunk(1_030_000, reload)).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('срыв много позже — снова перезагружает: это уже новый случай, а не круг', () => {
    const reload = vi.fn();
    reloadOnceForChunk(1_000_000, reload);
    expect(reloadOnceForChunk(1_000_000 + 10 * 60_000, reload)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('без доступа к sessionStorage (приватное окно) всё равно перезагружает и не падает', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('доступ закрыт');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('доступ закрыт');
    });
    const reload = vi.fn();
    expect(reloadOnceForChunk(1_000_000, reload)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
