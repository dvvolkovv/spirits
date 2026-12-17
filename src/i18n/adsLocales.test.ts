import { describe, it, expect } from 'vitest';
import ru from './locales/ru.json';
import en from './locales/en.json';
import de from './locales/de.json';
import fr from './locales/fr.json';
import es from './locales/es.json';
import pt from './locales/pt.json';
import zh from './locales/zh.json';

const LOCALES: Record<string, any> = { ru, en, de, fr, es, pt, zh };

const adsOf = (l: string): Record<string, string> => LOCALES[l].ads;

// Человек вводит Client Credentials СВОЕГО приложения: такой доступ даёт и запись
// (create_ads). «Только чтение» — свойство нашего кода, а не выдаваемого доступа,
// поэтому в экране подключения этой фразы быть не должно ни в одной локали.
const READ_ONLY_CLAIMS: RegExp[] = [
  /только\s+на\s+чтени|только\s+чтени|только\s+для\s+чтения(?!\s+статистик)/i,
  /read[\s-]*only/i,
  /Lesezugriff|nur\s+lesend|schreibgesch/i,
  /lecture\s+seule/i,
  /s[oó]lo\s+(de\s+)?lectura/i,
  /somente\s+leitura|s[oó]\s+(de\s+)?leitura|apenas\s+(de\s+)?leitura/i,
  /只读|仅读|唯读/,
];

describe('ads.*: не обещаем «только чтение» как свойство доступа', () => {
  for (const l of Object.keys(LOCALES)) {
    it(`${l}: ни один ключ ads.* не говорит «только чтение»`, () => {
      for (const [k, v] of Object.entries(adsOf(l))) {
        for (const re of READ_ONLY_CLAIMS) {
          expect(v, `${l}: ads.${k}`).not.toMatch(re);
        }
      }
    });
  }

  it('connect_intro остаётся: говорит про доступ к кабинету и про статистику', () => {
    expect(adsOf('ru').connect_intro).toMatch(/доступ к вашему кабинету/);
    expect(adsOf('ru').connect_intro).toMatch(/статистик/);
    for (const l of Object.keys(LOCALES)) expect(adsOf(l).connect_intro.length, l).toBeGreaterThan(40);
  });
});

describe('ads.*: единый регистр', () => {
  it('de: на «du», как весь остальной продукт', () => {
    for (const [k, v] of Object.entries(adsOf('de'))) {
      expect(v, `de: ads.${k}`).not.toMatch(/\b(Sie|Ihr\w*|Ihnen)\b/);
    }
  });

  it('pt: европейский вариант, как остальной файл', () => {
    const banned = /seção|conosco|você|\bsalv[ao]s?\b|criptograf|conect|conex[ãa]o|Excluir|\bexclua\b|do mesma|do mesmo aplica/i;
    for (const [k, v] of Object.entries(adsOf('pt'))) {
      expect(v, `pt: ads.${k}`).not.toMatch(banned);
    }
  });

  it('pt: «da mesma aplicação» — согласование рода', () => {
    expect(adsOf('pt').err_bad_key).toMatch(/da mesma aplicação/);
  });
});
