import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';

const src = readFileSync(join(__dirname, 'ChatInterface.tsx'), 'utf8');
const locales = ['ru', 'en', 'es', 'de', 'fr', 'pt', 'zh'];

describe('пометка «из Telegram» подключена', () => {
  it('в типе сообщения есть channel, подвал рисует ChannelBadge', () => {
    // null — так бэк отдаёт веб-строки истории.
    expect(src).toMatch(/channel\?: 'telegram' \| null;/);
    expect(src).toMatch(/<ChannelBadge channel=\{message\.channel\} \/>/);
  });
  it.each(locales)('%s: ключ chat.from_telegram есть', (l) => {
    const json = JSON.parse(readFileSync(join(__dirname, '../../i18n/locales', `${l}.json`), 'utf8'));
    expect(typeof json.chat.from_telegram).toBe('string');
    expect(json.chat.from_telegram).toMatch(/Telegram/);
  });
});
