// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { mount, visibleText } from '../../test/dom';
import { ChannelBadge } from './ChannelBadge';

vi.mock('react-i18next', async () => {
  const { tRu } = await import('../../test/dom');
  return { useTranslation: () => ({ t: tRu }) };
});

describe('пометка канала сообщения', () => {
  // Разделитель — тот же «•», что между временем и токенами: без него подвал
  // ответа читался «12:30 • 3 450 токенов из Telegram», будто токены списаны
  // из Telegram.
  it('из Telegram — «• из Telegram», с разделителем', () => {
    const { container } = mount(<ChannelBadge channel="telegram" />);
    expect(visibleText(container)).toBe('• из Telegram');
  });
  it('веб — ничего, и лишнего разделителя тоже', () => {
    const { container } = mount(<ChannelBadge />);
    expect(visibleText(container)).toBe('');
  });
  it('веб из истории (бэк шлёт channel: null) — ничего', () => {
    const { container } = mount(<ChannelBadge channel={null} />);
    expect(visibleText(container)).toBe('');
  });
});
