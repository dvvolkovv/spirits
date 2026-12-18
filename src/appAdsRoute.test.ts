/**
 * Маршрут /ads в App.tsx. App.tsx не импортирует ни один тест, поэтому строка
 * кода, вклеенная внутрь JSX, роняла `pnpm build`, а vitest оставался зелёным
 * (так и вышло с первым вариантом раздела «Реклама»). Здесь App.tsx
 * разбирается тем же esbuild, которым собирает vite, и проверяется сам маршрут.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { transformWithEsbuild } from 'vite';

const file = resolve(__dirname, 'App.tsx');
const src = readFileSync(file, 'utf8');

describe('App.tsx: раздел «Реклама»', () => {
  it('файл разбирается сборщиком без ошибок', async () => {
    await expect(transformWithEsbuild(src, file, { loader: 'tsx' })).resolves.toBeTruthy();
  });

  // С 18.12.2026 раздел живёт вкладкой Студии (решение владельца). Прежний
  // адрес остался перенаправлением: он в закладках людей и в старых ответах
  // ассистентов, и уводить с него на пустую страницу нельзя.
  it('прежний /ads перенаправляет во вкладку Студии, а своего экрана больше не поднимает', () => {
    expect(src).toMatch(/<Route path="\/ads" element=\{<Navigate to="\/studio\?tab=ads" replace \/>\} \/>/);
    expect(src).not.toContain('AdsPage');
  });

  it('объявления модуля не попали в разметку: между <Routes> и </Routes> нет const/import', () => {
    const routes = src.slice(src.indexOf('<Routes>'), src.indexOf('</Routes>'));
    expect(routes).not.toMatch(/^\s*(const|import|let)\s/m);
  });
});
