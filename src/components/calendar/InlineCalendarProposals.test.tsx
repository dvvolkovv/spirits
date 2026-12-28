// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { flush, mount, visibleText } from '../../test/dom';
import { apiClient } from '../../services/apiClient';
import { InlineCalendarProposals } from './InlineCalendarProposals';

vi.mock('../../services/apiClient', () => ({ apiClient: { get: vi.fn() } }));

describe('InlineCalendarProposals', () => {
  it('статус и пояс из ответа доходят до карточки: после перезагрузки — «Добавлено»', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(new Response(JSON.stringify({
      event: { title: 'Созвон', datetime: '2026-07-20T15:00:00' }, connected: true, kind: 'event',
      conflicts: [{ title: 'Обед', at: '2026-07-20T12:00:00Z' }], status: 'accepted', timezone: 'Asia/Yekaterinburg',
    }), { status: 200 }));
    const m = mount(<InlineCalendarProposals ids={['p1']} apiPost={vi.fn()} />);
    await flush();
    expect(apiClient.get).toHaveBeenCalledWith('/webhook/calendar/proposal/p1');
    expect(visibleText(m.container)).toContain('Добавлено');
    expect(visibleText(m.container)).toContain('17:00');
    m.unmount();
  });

  it('есть ли куда напомнить — доходит до карточки', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(new Response(JSON.stringify({
      event: { title: 'Созвон', datetime: '2026-07-20T15:00:00' }, connected: false, canRemind: true, kind: 'event', conflicts: [], status: 'pending',
    }), { status: 200 }));
    const m = mount(<InlineCalendarProposals ids={['p1']} apiPost={vi.fn()} />);
    await flush();
    expect(visibleText(m.container)).toContain('напомню за 30 минут до начала');
    m.unmount();
  });
});
