// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { mount, visibleText } from '../../test/dom';
import { ChannelBadge } from './ChannelBadge';

vi.mock('react-i18next', async () => {
  const { tRu } = await import('../../test/dom');
  return { useTranslation: () => ({ t: tRu }) };
});

describe('пометка канала сообщения', () => {
  it('из Telegram — «из Telegram»', () => {
    const { container } = mount(<ChannelBadge channel="telegram" />);
    expect(visibleText(container)).toBe('из Telegram');
  });
  it('веб — ничего', () => {
    const { container } = mount(<ChannelBadge />);
    expect(visibleText(container)).toBe('');
  });
});
