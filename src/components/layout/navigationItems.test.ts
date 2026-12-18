import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

/**
 * Генераторы переехали вкладками в Студию (16.12.2026), «Реклама» — туда же
 * (18.12.2026): в меню их нет, Студия на месте. Меню проверяется по
 * исходнику: смонтировать Navigation значит поднять токены, модалки покупки
 * и опрос баланса ради двух строк.
 */
const SRC = readFileSync(join(__dirname, 'Navigation.tsx'), 'utf8');

describe('меню', () => {
  it('без пунктов генераторов', () => {
    expect(SRC).not.toContain("to: '/image-gen'");
    expect(SRC).not.toContain("to: '/video'");
  });

  it('без пункта «Реклама» — он стал вкладкой Студии', () => {
    expect(SRC).not.toContain("to: '/ads'");
  });

  it('Студия на месте', () => {
    expect(SRC).toContain("to: '/studio'");
  });
});
