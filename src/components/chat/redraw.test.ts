import { describe, it, expect } from 'vitest';
import { hasGeneratedImage, redrawTargetId } from './redraw';

const IMG = 'https://my.linkeon.io/smm-media/linkeon-assets/images/1796199410047-g3tdyx.jpg';
const a = (id: string, content: string, extra: Record<string, unknown> = {}) => ({ id, type: 'assistant' as const, content, ...extra });
const u = (id: string, content: string) => ({ id, type: 'user' as const, content });

describe('hasGeneratedImage: картинка генерации Linkeon в тексте ответа', () => {
  it('markdown-картинка и голая ссылка из бакета linkeon-assets', () => {
    expect(hasGeneratedImage(`Готово.\n\n![](${IMG})\n\nФайлы ниже.`)).toBe(true);
    expect(hasGeneratedImage(`\n\n${IMG}\n\n`)).toBe(true);
    expect(hasGeneratedImage(IMG.replace('.jpg', '.png'))).toBe(true);
    expect(hasGeneratedImage(IMG.replace('.jpg', '.webp'))).toBe(true);
  });
  it('без картинки генерации — нет: загрузка человека, чужая картинка, просто текст', () => {
    expect(hasGeneratedImage('📎 [photo.jpg](/webhook/chat-uploads/3657f49f-a84a-43d8-bd5c-d9053ac6e52d)')).toBe(false);
    expect(hasGeneratedImage('![](https://example.com/cat.png)')).toBe(false);
    expect(hasGeneratedImage('Нарисовала балерину.')).toBe(false);
  });
});

describe('redrawTargetId: под каким ответом «Перерисовать»', () => {
  it('последний ответ ассистента с картинкой — он', () => {
    expect(redrawTargetId([u('1', 'нарисуй балерину'), a('2', `![](${IMG})`)])).toBe('2');
  });
  it('картинка сообщением-изображением (imageUrl) — тоже', () => {
    expect(redrawTargetId([a('2', '', { messageType: 'image', imageUrl: IMG })])).toBe('2');
  });
  it('после картинки уже написал человек — нет: «последняя картинка» стала неоднозначной', () => {
    expect(redrawTargetId([a('2', `![](${IMG})`), u('3', 'спасибо')])).toBeNull();
  });
  it('ответ ещё идёт — нет', () => {
    expect(redrawTargetId([a('2', `![](${IMG})`, { isStreaming: true })])).toBeNull();
  });
  it('последний ответ без картинки, картинка раньше — нет', () => {
    expect(redrawTargetId([a('2', `![](${IMG})`), u('3', 'а теперь текст'), a('4', 'Вот текст.')])).toBeNull();
  });
  it('пустая лента — нет', () => {
    expect(redrawTargetId([])).toBeNull();
  });
});
