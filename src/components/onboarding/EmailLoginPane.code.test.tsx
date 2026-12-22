// @vitest-environment jsdom
//
// Вход по коду из письма. 08.12.2026 ссылка из письма открылась в другом
// браузере: аккаунт завёлся там, а эта вкладка осталась на «Проверь почту» —
// и человек вошёл по телефону, получив второй аккаунт. Теперь в письме есть
// код, и его вводят прямо здесь.
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { byButton, clickAsync, flush, mount, tRu, visibleText, type Mounted } from '../../test/dom';

vi.mock('react-i18next', async () => {
  const { tRu: t } = await import('../../test/dom');
  return { useTranslation: () => ({ t }) };
});

const h = vi.hoisted(() => ({
  navigate: vi.fn(),
  login: vi.fn(async () => {}),
  requestMagicLink: vi.fn(async () => ({ sent: true })),
  verifyEmailCode: vi.fn(),
}));
vi.mock('react-router-dom', () => ({ useNavigate: () => h.navigate }));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ login: h.login }) }));
vi.mock('../../services/authService', () => ({
  authService: { requestMagicLink: h.requestMagicLink, verifyEmailCode: h.verifyEmailCode },
}));

import EmailLoginPane from './EmailLoginPane';
import { rememberPendingDestination } from '../../utils/pendingDestination';

let view: Mounted | null = null;

function type(testId: string, value: string) {
  const el = view!.container.querySelector(`[data-testid="${testId}"]`) as HTMLInputElement;
  expect(el).not.toBeNull();
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  return el;
}

async function openSent() {
  view = mount(<EmailLoginPane />);
  type('email-input', 'A@Example.com');
  await clickAsync(view.container.querySelector('[data-testid="email-submit-btn"]')!);
  for (let i = 0; i < 3; i++) await flush();
}

beforeEach(() => {
  localStorage.clear();
  h.navigate.mockReset();
  h.login.mockClear();
  h.verifyEmailCode.mockReset();
});
afterEach(() => { view?.unmount(); view = null; });

describe('EmailLoginPane — код из письма', () => {
  it('после отправки — поле кода и объяснение, зачем он', async () => {
    await openSent();
    expect(visibleText(view!.container)).toContain(tRu('auth.email.sentBody'));
    expect(visibleText(view!.container)).toContain(tRu('auth.email.codeHint'));
    expect(view!.container.querySelector('[data-testid="email-code-input"]')).not.toBeNull();
  });

  it('в поле — только цифры, не больше шести', async () => {
    await openSent();
    h.verifyEmailCode.mockResolvedValue({ status: 'wrong' });
    expect(type('email-code-input', '01 2-3a4').value).toBe('01234');
    expect(h.verifyEmailCode).not.toHaveBeenCalled();
    expect(type('email-code-input', '0123456789').value).toBe('012345');
  });

  it('верный код — вход и переход в чат', async () => {
    await openSent();
    h.verifyEmailCode.mockResolvedValue({ status: 'ok', accessToken: 'acc' });
    type('email-code-input', '012345');
    for (let i = 0; i < 4; i++) await flush();
    expect(h.verifyEmailCode).toHaveBeenCalledWith('a@example.com', '012345');
    expect(h.login).toHaveBeenCalledWith('', 'acc');
    expect(h.navigate).toHaveBeenCalledWith('/chat', { replace: true });
  });

  it('раздел, куда шёл до входа, — туда, а не в чат', async () => {
    rememberPendingDestination('/studio', '?tab=products');
    await openSent();
    h.verifyEmailCode.mockResolvedValue({ status: 'ok', accessToken: 'acc' });
    type('email-code-input', '012345');
    for (let i = 0; i < 4; i++) await flush();
    expect(h.navigate).toHaveBeenCalledWith('/studio?tab=products', { replace: true });
  });

  it('почта в анкете другого аккаунта — экран выбора /auth/link', async () => {
    await openSent();
    h.verifyEmailCode.mockResolvedValue({ status: 'link_required', ticket: 't-1', hint: '+7 900 ***-**-00' });
    type('email-code-input', '012345');
    for (let i = 0; i < 4; i++) await flush();
    expect(h.login).not.toHaveBeenCalled();
    const [to] = h.navigate.mock.calls[0];
    const url = new URL(to, 'https://x.invalid');
    expect(url.pathname).toBe('/auth/link');
    expect(url.searchParams.get('ticket')).toBe('t-1');
    expect(url.searchParams.get('hint')).toBe('+7 900 ***-**-00');
  });

  it.each([
    ['wrong', 'auth.email.codeWrong'],
    ['tooMany', 'auth.email.codeTooMany'],
    ['error', 'auth.email.codeError'],
    ['storage', 'auth.sms.storageUnavailable'],
  ])('%s — человек видит «%s», входа нет', async (status, key) => {
    await openSent();
    h.verifyEmailCode.mockResolvedValue({ status });
    type('email-code-input', '012345');
    for (let i = 0; i < 4; i++) await flush();
    expect(visibleText(view!.container)).toContain(tRu(key));
    expect(h.login).not.toHaveBeenCalled();
    expect(h.navigate).not.toHaveBeenCalled();
  });

  it('кнопка «Войти» отправляет код вручную', async () => {
    await openSent();
    h.verifyEmailCode.mockResolvedValue({ status: 'wrong' });
    type('email-code-input', '012345');
    for (let i = 0; i < 4; i++) await flush();
    await clickAsync(byButton(view!.container, new RegExp(`^${tRu('auth.email.codeSubmit')}$`))!);
    for (let i = 0; i < 4; i++) await flush();
    expect(h.verifyEmailCode).toHaveBeenCalledTimes(2);
  });
});
