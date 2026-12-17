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

  it('маршрут /ads ведёт на экран «Реклама», подключённый один раз', () => {
    expect(src).toMatch(/<Route path="\/ads" element=\{<AdsPage \/>\} \/>/);
    expect(src.match(/const AdsPage = lazy\(\(\) => import\('\.\/components\/ads\/UserAdsView'\)\);/g)).toHaveLength(1);
  });

  it('объявления модуля не попали в разметку: между <Routes> и </Routes> нет const/import', () => {
    const routes = src.slice(src.indexOf('<Routes>'), src.indexOf('</Routes>'));
    expect(routes).not.toMatch(/^\s*(const|import|let)\s/m);
  });
});
