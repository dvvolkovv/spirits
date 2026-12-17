// src/components/chat/bubbleWidthWiring.test.ts
//
// Жалоба владельца 03.12.2026: на телефоне переписка с Романом «ходит»
// влево-вправо. Воспроизведено на копии его истории (Chrome, ширина 390):
// ответ с markdown-таблицей раздувал пузырь до 434 px при строке в 358 px,
// и лента (overflow-y-auto, а значит и overflow-x auto) листалась вбок.
//
// У таблицы и у блока кода есть своя прокрутка (обёртка overflow-x-auto в
// markdownComponents), но она не срабатывала: пузырь — flex-элемент строки
// `flex justify-start`, а у flex-элемента min-width: auto — он не сжимается
// уже собственного содержимого и растягивается под таблицу целиком. min-w-0
// разрешает пузырю сжаться до строки, и широкая таблица прокручивается
// внутри него, а не тащит всю ленту.
//
// Вёрстку jsdom не считает, поднять ChatInterface целиком в тесте нельзя
// (см. markdownPlaceholderWiring.test.ts) — поэтому сторож по исходнику:
// оба места, где рисуется ответ ассистента (StreamingMessage и лента
// истории), держат min-w-0 на самом пузыре.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';

const SRC = readFileSync(join(__dirname, 'ChatInterface.tsx'), 'utf8');

// Ширины пузыря ассистента — по ним пузырь и находится в обоих рендерах.
const BUBBLE_WIDTHS = 'max-w-lg sm:max-w-xl md:max-w-2xl lg:max-w-3xl';

/** Строки с классами пузыря ответа ассистента. */
function assistantBubbleClassLines(): string[] {
  return SRC.split('\n').filter((line) => line.includes(BUBBLE_WIDTHS));
}

describe('пузырь ответа ассистента не шире ленты', () => {
  it('пузырь рисуется в двух местах — стрим и лента истории', () => {
    expect(assistantBubbleClassLines()).toHaveLength(2);
  });

  it('у обоих пузырей min-w-0 — иначе таблица растягивает пузырь за край экрана', () => {
    for (const line of assistantBubbleClassLines()) {
      expect(line).toMatch(/\bmin-w-0\b/);
    }
  });
});
