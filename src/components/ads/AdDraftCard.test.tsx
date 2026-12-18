// @vitest-environment jsdom
/**
 * Карточка кампании: экран подтверждения и кнопка «Остановить».
 *
 * Главное здесь — деньги. Проверяется: человек видит ПОТОЛОК расхода до
 * нажатия; три обязательные фразы (ответственность, модерация, деньги) стоят
 * на экране, а не прячутся; кнопка шлёт ровно ту версию и ту сумму, что
 * нарисованы; второй раз нажать нельзя.
 */
import { describe, expect, it, vi } from 'vitest';
import { byButton, clickAsync, doubleClick, mount, tRu, visibleText } from '../../test/dom';
import AdDraftCard, { type AdDraftView } from './AdDraftCard';

vi.mock('react-i18next', async () => {
  const { tRu: t } = await import('../../test/dom');
  return { useTranslation: () => ({ t, i18n: { language: 'ru' } }) };
});

const draft = (over: Partial<AdDraftView> = {}): AdDraftView => ({
  id: 'd1',
  state: 'awaiting',
  objective: 'site',
  title: 'Весенняя акция',
  targetUrl: 'https://example.ru/',
  amountRub: 3000,
  dateStart: '2026-12-20',
  dateEnd: '2026-12-27',
  geoRegions: [188],
  ageFrom: 25,
  ageTo: 45,
  sex: 'any',
  headline: 'Косметолог рядом',
  body: 'Первая консультация со скидкой',
  cta: 'learnMore',
  creatives: [{ url: 'https://my.linkeon.io/static/a.jpg' }],
  version: 2,
  confirmedAmountRub: null,
  confirmedAt: null,
  lastReason: null,
  updatedAt: '2026-12-18T10:00:00.000Z',
  missing: [],
  ...over,
});

describe('экран подтверждения', () => {
  it('показывает сумму, срок и возраст словами, и заголовок с текстом объявления', () => {
    const { container } = mount(<AdDraftCard draft={draft()} onLaunch={vi.fn()} onStop={vi.fn()} />);

    const text = visibleText(container);
    expect(text).toContain('3 000');
    expect(text).toContain('20.12.2026');
    expect(text).toContain('27.12.2026');
    expect(text).toContain('25');
    expect(text).toContain('45');
    expect(text).toContain('Косметолог рядом');
    expect(text).toContain('Первая консультация со скидкой');
  });

  it('три обязательные фразы — на экране до нажатия', () => {
    const { container } = mount(<AdDraftCard draft={draft()} onLaunch={vi.fn()} onStop={vi.fn()} />);

    const text = visibleText(container);
    expect(text).toContain(tRu('ads.responsibility'));
    expect(text).toContain(tRu('ads.moderation_note'));
    expect(text).toContain(tRu('ads.money_note'));
  });

  it('сумма названа потолком, а не точным списанием', () => {
    const { container } = mount(<AdDraftCard draft={draft()} onLaunch={vi.fn()} onStop={vi.fn()} />);

    expect(visibleText(container)).toContain(tRu('ads.amount_cap_note'));
  });

  it('кнопка шлёт ту же версию и ту же сумму, что нарисованы', async () => {
    const onLaunch = vi.fn(async () => {});
    const { container } = mount(<AdDraftCard draft={draft({ version: 7, amountRub: 1500 })} onLaunch={onLaunch} onStop={vi.fn()} />);

    await clickAsync(byButton(container, new RegExp(tRu('ads.launch_button')))!);

    expect(onLaunch).toHaveBeenCalledWith(7, 1500);
  });

  it('во время запуска кнопка заблокирована — второй раз не нажать', () => {
    let resolve: () => void = () => {};
    const onLaunch = vi.fn(() => new Promise<void>((r) => { resolve = r; }));
    const { container } = mount(<AdDraftCard draft={draft()} onLaunch={onLaunch} onStop={vi.fn()} />);

    doubleClick(byButton(container, new RegExp(tRu('ads.launch_button')))!);

    expect(onLaunch).toHaveBeenCalledTimes(1);
    resolve();
  });

  it('«черновик изменился» объясняется человеком, а не кодом', async () => {
    const onLaunch = vi.fn(async () => { throw { code: 'draft_changed' }; });
    const { container } = mount(<AdDraftCard draft={draft()} onLaunch={onLaunch} onStop={vi.fn()} />);

    await clickAsync(byButton(container, new RegExp(tRu('ads.launch_button')))!);

    const text = visibleText(container);
    expect(text).toContain(tRu('ads.err_draft_changed'));
    expect(text).not.toContain('409');
    expect(text).not.toContain('draft_changed');
  });

  it('отказ по деньгам объясняется своим текстом', async () => {
    const onLaunch = vi.fn(async () => { throw { code: 'no_money' }; });
    const { container } = mount(<AdDraftCard draft={draft()} onLaunch={onLaunch} onStop={vi.fn()} />);

    await clickAsync(byButton(container, new RegExp(tRu('ads.launch_button')))!);

    expect(visibleText(container)).toContain(tRu('ads.err_no_money'));
  });

  it('незнакомый код отказа не оставляет человека без объяснения', async () => {
    const onLaunch = vi.fn(async () => { throw { code: 'что-то-новое' }; });
    const { container } = mount(<AdDraftCard draft={draft()} onLaunch={onLaunch} onStop={vi.fn()} />);

    await clickAsync(byButton(container, new RegExp(tRu('ads.launch_button')))!);

    expect(visibleText(container)).toContain(tRu('ads.err_launch_generic'));
  });
});

describe('идущая кампания', () => {
  it('есть «Остановить», и нет «Запустить»', () => {
    const { container } = mount(<AdDraftCard draft={draft({ state: 'running' })} onLaunch={vi.fn()} onStop={vi.fn()} />);

    expect(byButton(container, new RegExp(tRu('ads.stop_button')))).not.toBeNull();
    expect(byButton(container, new RegExp(tRu('ads.launch_button')))).toBeNull();
  });

  it('«Остановить» нажимается один раз', () => {
    let resolve: () => void = () => {};
    const onStop = vi.fn(() => new Promise<void>((r) => { resolve = r; }));
    const { container } = mount(<AdDraftCard draft={draft({ state: 'running' })} onLaunch={vi.fn()} onStop={onStop} />);

    doubleClick(byButton(container, new RegExp(tRu('ads.stop_button')))!);

    expect(onStop).toHaveBeenCalledTimes(1);
    resolve();
  });

  it('пока останавливаем — так и написано, «остановлено» не обещается', () => {
    const { container } = mount(<AdDraftCard draft={draft({ state: 'stopping' })} onLaunch={vi.fn()} onStop={vi.fn()} />);

    const text = visibleText(container);
    expect(text).toContain(tRu('ads.state_stopping'));
    expect(text).not.toContain(tRu('ads.state_stopped'));
  });
});

describe('черновик в работе у ассистента', () => {
  it('сказано, чего не хватает, и кнопки запуска нет', () => {
    const { container } = mount(
      <AdDraftCard draft={draft({ state: 'draft', missing: ['ссылка', 'макет'] })} onLaunch={vi.fn()} onStop={vi.fn()} />,
    );

    const text = visibleText(container);
    expect(text).toContain('ссылка');
    expect(text).toContain('макет');
    expect(byButton(container, new RegExp(tRu('ads.launch_button')))).toBeNull();
  });
});

describe('язык экрана', () => {
  it('ни одного рекламного термина', () => {
    const states: AdDraftView['state'][] = ['draft', 'awaiting', 'running', 'stopped', 'rejected', 'failed'];
    for (const state of states) {
      const { container, unmount } = mount(<AdDraftCard draft={draft({ state })} onLaunch={vi.fn()} onStop={vi.fn()} />);
      expect(visibleText(container), state).not.toMatch(/CTR|CPC|CPM|таргет|бид|ставк|охват/i);
      unmount();
    }
  });
});

// Находки рецензии 18.12.2026: после осечки кампанию надо уметь запустить
// снова, а всё, что может крутиться, — остановить.
describe('после осечки и во время остановки', () => {
  it('«не запустилась» — есть «Запустить» снова и названа причина', () => {
    const { container } = mount(
      <AdDraftCard draft={draft({ state: 'failed', lastReason: 'no_money' })} onLaunch={vi.fn()} onStop={vi.fn()} />,
    );

    expect(byButton(container, new RegExp(tRu('ads.launch_button')))).not.toBeNull();
    expect(visibleText(container)).toContain(tRu('ads.err_no_money'));
  });

  it('«не запустилась», но кампания в VK — есть и «Остановить»', () => {
    const { container } = mount(
      <AdDraftCard draft={draft({ state: 'failed', inVk: true })} onLaunch={vi.fn()} onStop={vi.fn()} />,
    );

    expect(byButton(container, new RegExp(tRu('ads.stop_button')))).not.toBeNull();
  });

  it('«останавливаем» — кнопку можно нажать ещё раз', () => {
    const { container } = mount(<AdDraftCard draft={draft({ state: 'stopping' })} onLaunch={vi.fn()} onStop={vi.fn()} />);

    expect(byButton(container, new RegExp(tRu('ads.stop_button')))).not.toBeNull();
  });

  it('пока кампания собирается, остановить тоже можно', () => {
    const { container } = mount(<AdDraftCard draft={draft({ state: 'launching' })} onLaunch={vi.fn()} onStop={vi.fn()} />);

    expect(byButton(container, new RegExp(tRu('ads.stop_button')))).not.toBeNull();
  });
});
