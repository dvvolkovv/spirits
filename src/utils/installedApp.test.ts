// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { isInstalledApp } from './installedApp';

afterEach(() => {
  delete (window.navigator as any).standalone;
  delete (window as any).matchMedia;
});

describe('isInstalledApp — запуск с экрана «Домой»', () => {
  it('обычная вкладка браузера — нет', () => {
    expect(isInstalledApp()).toBe(false);
  });

  it('iPhone: иконка на экране «Домой» (navigator.standalone) — да', () => {
    Object.defineProperty(window.navigator, 'standalone', { value: true, configurable: true });
    expect(isInstalledApp()).toBe(true);
  });

  it('display-mode: standalone (Android, десктоп, новые iOS) — да', () => {
    (window as any).matchMedia = (q: string) => ({ matches: q === '(display-mode: standalone)' });
    expect(isInstalledApp()).toBe(true);
  });

  it('display-mode: browser — нет', () => {
    (window as any).matchMedia = (q: string) => ({ matches: q === '(display-mode: browser)' });
    expect(isInstalledApp()).toBe(false);
  });

  it('matchMedia бросает — не падаем, считаем вкладкой', () => {
    (window as any).matchMedia = () => { throw new Error('no'); };
    expect(isInstalledApp()).toBe(false);
  });
});
