// @vitest-environment jsdom
/**
 * Карточка предложения: статус живёт в базе. Раньше «Добавить» писало событие
 * напрямую, предложение оставалось ждущим, и после перезагрузки страницы
 * кнопка снова была активна — то же событие добавляли второй раз.
 */
import { describe, it, expect, vi } from 'vitest';
import { clickAsync, mount, type, visibleText } from '../../test/dom';
import { CalendarProposalCard } from './CalendarProposalCard';

const EVENT = { title: 'Созвон', datetime: '2026-07-20T15:00:00', durationMin: 45 };

function card(props: Partial<React.ComponentProps<typeof CalendarProposalCard>> = {}, reply: any = { outcome: 'accepted', created: 1, failed: 0 }) {
  const apiPost = vi.fn(async (_path: string, _body: any) => reply);
  const m = mount(
    <CalendarProposalCard id="p1" event={EVENT} connected conflicts={[]} apiPost={apiPost} {...props} />,
  );
  const button = (text: string) => [...m.container.querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
  return { ...m, apiPost, button, text: () => visibleText(m.container) };
}

describe('CalendarProposalCard', () => {
  it('«Добавить» принимает предложение по id, с правками карточки', async () => {
    const c = card();
    await clickAsync(c.button('Добавить')!);
    expect(c.apiPost).toHaveBeenCalledTimes(1);
    expect(c.apiPost).toHaveBeenCalledWith('/webhook/calendar/proposals/p1/accept', {
      kind: 'event', datetime: '2026-07-20T15:00:00', durationMin: 45,
    });
    expect(c.text()).toContain('Добавлено');
    expect(c.button('Добавить')).toBeUndefined();
  });

  it('уже принято (другая вкладка, перезагрузка) — «Добавлено» без кнопок', () => {
    const c = card({ status: 'accepted' });
    expect(c.text()).toContain('Добавлено');
    expect(c.button('Добавить')).toBeUndefined();
    expect(c.button('Отклонить')).toBeUndefined();
  });

  it('принято и без подключённого календаря — не просим его подключить', () => {
    expect(card({ status: 'accepted', connected: false }).text()).not.toContain('Подключить');
  });

  it('отклонённое не показывается', () => {
    expect(card({ status: 'dismissed' }).text()).toBe('');
  });

  it('кто-то принял раньше — это «Добавлено», и время — то, что записано, а не то, что в полях', async () => {
    const c = card({ event: { ...EVENT, datetime: '2026-07-20T18:00:00' } }, { outcome: 'already_accepted', kind: 'event', event: { ...EVENT, durationMin: 30 } });
    await clickAsync(c.button('Добавить')!);
    expect(c.text()).toContain('Добавлено');
    expect(c.button('Повторить')).toBeUndefined();
    const [at, min] = [...c.container.querySelectorAll('input')].map((i) => i.value);
    expect([at, min]).toEqual(['2026-07-20T15:00', '30']);
  });

  it('«Отклонить» уже записанное — карточка возвращается с «Добавлено», а не прячет событие', async () => {
    const c = card({}, { outcome: 'already_accepted', kind: 'event', event: EVENT });
    await clickAsync(c.button('Отклонить')!);
    expect(c.text()).toContain('Добавлено');
  });

  it('набор из одной даты — она в поле, вводить заново не нужно', async () => {
    const c = card({ event: { title: 'Созвон', dates: ['2026-07-20T15:00:00'] }, occurrenceCount: 1, firstAt: '2026-07-20T15:00:00' });
    await clickAsync(c.button('Добавить')!);
    expect(c.apiPost.mock.calls[0][1]).toMatchObject({ datetime: '2026-07-20T15:00:00' });
  });

  it('событие на два дня уходит как предложено; за пределом — в запросе и на экране одно число', async () => {
    const two = card({ event: { ...EVENT, durationMin: 2880 } });
    await clickAsync(two.button('Добавить')!);
    expect(two.apiPost.mock.calls[0][1]).toMatchObject({ durationMin: 2880 });

    const c = card();
    const input = c.container.querySelector('input[type="number"]') as HTMLInputElement;
    type(input, '99999');
    await clickAsync(c.button('Добавить')!);
    expect(c.apiPost.mock.calls[0][1]).toMatchObject({ durationMin: 20160 });
    expect(input.value).toBe('20160');
  });

  it('повтор на один раз — показываем и пишем день самого повтора, а не день из datetime', async () => {
    const c = card({ event: { ...EVENT, recurrence: { freq: 'weekly', byDay: ['TH'], count: 1 } }, occurrenceCount: 1, firstAt: '2026-07-23T15:00:00' });
    await clickAsync(c.button('Добавить')!);
    expect(c.apiPost.mock.calls[0][1]).toMatchObject({ datetime: '2026-07-23T15:00:00' });
  });

  describe('календарь не подключён', () => {
    const own = { outcome: 'accepted', created: 1, failed: 0, storedIn: 'linkeon', reminder: true };

    it('«Добавить» есть, время можно поправить, а подключить календарь — только предлагаем', async () => {
      const c = card({ connected: false, canRemind: true }, own);
      expect(c.text()).toContain('напомню за 30 минут до начала');
      expect(c.button('Подключить календарь')).toBeDefined();
      type(c.container.querySelector('input[type="datetime-local"]') as HTMLInputElement, '2026-07-20T16:00');
      await clickAsync(c.button('Добавить')!);
      expect(c.apiPost.mock.calls[0]).toEqual(['/webhook/calendar/proposals/p1/accept', { kind: 'event', datetime: '2026-07-20T16:00:00', durationMin: 45 }]);
      expect(c.text()).toContain('Записано в Linkeon');
      expect(c.text()).toContain('Напомню за 30 минут до начала');
    });

    it('дата — набором: она в поле', () => {
      const c = card({ connected: false, event: { title: 'Созвон', dates: ['2026-07-20T15:00:00'] }, firstAt: '2026-07-20T15:00:00' });
      expect(c.container.querySelector('input')!.value).toBe('2026-07-20T15:00');
    });

    it('напомнить некуда — не обещаем, а показываем, где включить уведомления', async () => {
      const c = card({ connected: false, canRemind: false }, own);
      const link = () => c.container.querySelector('a[href="/profile?open=notifications"]');
      expect(c.text()).not.toMatch(/напомню/i);
      expect(link()).not.toBeNull();
      await clickAsync(c.button('Добавить')!);
      expect(c.text()).toContain('Записано в Linkeon');
      expect(c.text()).not.toMatch(/напомню/i);
      expect(link()).not.toBeNull();
    });

    it('делу календарь не нужен — подключать не предлагаем', () => {
      expect(card({ connected: false, canRemind: true, kind: 'task' }).button('Подключить календарь')).toBeUndefined();
    });
  });

  it('дело со временем — после «Добавить» сказано, что напомним', async () => {
    const c = card({ kind: 'task', canRemind: true }, { outcome: 'accepted', created: 1, failed: 0, reminder: true });
    await clickAsync(c.button('Добавить')!);
    expect(c.text()).toContain('Напомню в назначенное время');
  });

  it('записали, а напоминание не завелось — говорим об этом', async () => {
    const c = card({ kind: 'task', canRemind: true }, { outcome: 'accepted', created: 1, failed: 0, reminder: false });
    await clickAsync(c.button('Добавить')!);
    expect(c.text()).toContain('Напоминание завести не получилось');
  });

  it('подключённый календарь напоминает сам — от себя ничего не обещаем', async () => {
    const c = card({ canRemind: true });
    await clickAsync(c.button('Добавить')!);
    expect(c.text()).not.toMatch(/напомню|Записано в Linkeon/i);
  });

  it('не записалось — причина и «Повторить» тем же адресом', async () => {
    const c = card({}, { outcome: 'failed', error: 'Календарь не подключён' });
    await clickAsync(c.button('Добавить')!);
    expect(c.text()).toContain('Календарь не подключён');
    await clickAsync(c.button('Повторить')!);
    expect(c.apiPost.mock.calls.map((x) => x[0])).toEqual(Array(2).fill('/webhook/calendar/proposals/p1/accept'));
  });

  it('сервер не ответил по делу — понятная ошибка, а не вечное «сохраняю»', async () => {
    const c = card({}, { ok: false, error: 'HTTP 502' });
    await clickAsync(c.button('Добавить')!);
    expect(c.text()).toContain('HTTP 502');
    const lost = card({}, { outcome: 'not_found' });
    await clickAsync(lost.button('Добавить')!);
    expect(lost.text()).toContain('Не удалось добавить');
  });

  it('«Отклонить» запоминается в базе, карточка исчезает сразу — даже без сети', async () => {
    const c = card();
    c.apiPost.mockRejectedValue(new Error('offline'));
    await clickAsync(c.button('Отклонить')!);
    expect(c.apiPost).toHaveBeenCalledWith('/webhook/calendar/proposals/p1/dismiss', {});
    expect(c.text()).toBe('');
  });

  it('серия: уходит только тип, итог — сколько вышло', async () => {
    const c = card(
      { event: { ...EVENT, recurrence: { freq: 'daily', count: 5 } }, occurrenceCount: 5, firstAt: '2026-07-20T15:00:00', lastAt: '2026-07-24T15:00:00' },
      { outcome: 'accepted', created: 4, failed: 1 },
    );
    await clickAsync(c.button('Добавить серию')!);
    expect(c.apiPost).toHaveBeenCalledWith('/webhook/calendar/proposals/p1/accept', { kind: 'event' });
    expect(c.text()).toContain('Добавлено 4 из 5');
  });

  it('у дела стёрли время — уходит null, а не прежнее время', async () => {
    const c = card({ kind: 'task' });
    const input = c.container.querySelector('input[type="datetime-local"]') as HTMLInputElement;
    type(input, '');
    await clickAsync(c.button('Добавить')!);
    expect(c.apiPost).toHaveBeenCalledWith('/webhook/calendar/proposals/p1/accept', { kind: 'task', datetime: null });
  });

  it('пересечения показаны в поясе человека', () => {
    const at = [{ title: 'Обед', at: '2026-07-20T12:00:00Z' }];
    expect(card({ conflicts: at, timezone: 'Europe/Moscow' }).text()).toContain('15:00');
    expect(card({ conflicts: at, timezone: 'Asia/Yekaterinburg' }).text()).toContain('17:00');
  });
});
