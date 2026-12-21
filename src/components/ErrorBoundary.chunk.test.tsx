// @vitest-environment jsdom
//
// Сорвавшаяся загрузка куска бандла — не поломка кода, а оборвавшаяся сеть.
// Человеку незачем видеть английский «TypeError: Failed to fetch dynamically
// imported module» и стек: ему нужно одно понятное предложение и кнопка
// «Обновить». 21.12.2026 владелец увидел именно сырой TypeError.
import React from 'react';
import { describe, expect, it, vi, afterEach, beforeEach } from 'vitest';
import { byButton, click, mount, tRu, visibleText, type Mounted } from '../test/dom';

vi.mock('react-i18next', async () => {
  const { tRu: t } = await import('../test/dom');
  return {
    withTranslation: () => (C: React.ComponentType<{ t: typeof t }>) =>
      (props: Record<string, unknown>) => <C {...(props as { t: typeof t })} t={t} />,
  };
});

const { ErrorBoundary } = await import('./ErrorBoundary');

/** Экран, который падает ровно один раз — как падает ленивый импорт. */
function Boom({ error }: { error: Error }): JSX.Element {
  throw error;
}

let view: Mounted | null = null;

function show(error: Error): HTMLElement {
  view = mount(
    <ErrorBoundary>
      <Boom error={error} />
    </ErrorBoundary>,
  );
  return view.container;
}

beforeEach(() => {
  sessionStorage.clear();
  // Падение внутри ErrorBoundary React печатает в консоль — не засоряем вывод.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  view?.unmount();
  view = null;
  vi.restoreAllMocks();
});

describe('ErrorBoundary на срыве загрузки чанка', () => {
  const chunkError = new TypeError(
    'Failed to fetch dynamically imported module: https://my.linkeon.io/assets/ChatPage-11zB5Ags.js',
  );

  it('показывает человеческое объяснение, а не английский TypeError со стеком', () => {
    const text = visibleText(show(chunkError));
    expect(text).toContain(tRu('errors.chunk_title'));
    expect(text).toContain(tRu('errors.chunk_hint'));
    expect(text).not.toContain('Failed to fetch dynamically imported module');
    expect(text).not.toContain(tRu('errors.details'));
  });

  it('кнопка «Обновить» перезагружает страницу', () => {
    const reload = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...window.location, reload },
    });
    const container = show(chunkError);
    const button = byButton(container, new RegExp(tRu('errors.reload')));
    expect(button).not.toBeNull();
    click(button!);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('обычную ошибку кода показывает как раньше — с текстом и подробностями', () => {
    const text = visibleText(show(new TypeError('x.map is not a function')));
    expect(text).toContain(tRu('errors.boundary_title'));
    expect(text).toContain('x.map is not a function');
    expect(text).toContain(tRu('errors.details'));
  });
});
