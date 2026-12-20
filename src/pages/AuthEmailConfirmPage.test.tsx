// @vitest-environment jsdom
//
// Страница «Ссылка устарела». На неё бэк уводит просроченную или уже
// использованную ссылку из письма со входом (живёт 10 минут). 18.12.2026
// человек открыл письмо через час и дважды упёрся в голую страницу без
// единой кнопки. Кнопка здесь должна вести на экран входа, а не на «/»:
// там новое устройство встречает гостевая проба, а не вход.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { byButton, click, mount, tRu, type Mounted } from '../test/dom';
import AuthEmailConfirmPage from './AuthEmailConfirmPage';

vi.mock('react-i18next', async () => {
  const { tRu: t } = await import('../test/dom');
  return { useTranslation: () => ({ t }) };
});

const nav = vi.hoisted(() => ({ navigate: vi.fn(), params: new URLSearchParams('expired=1') }));
vi.mock('react-router-dom', () => ({
  useNavigate: () => nav.navigate,
  useSearchParams: () => [nav.params],
}));

let view: Mounted | null = null;
afterEach(() => { view?.unmount(); view = null; nav.navigate.mockReset(); });

describe('AuthEmailConfirmPage без токена — «Ссылка устарела»', () => {
  it('кнопка ведёт на экран входа (/chat?login=1)', () => {
    view = mount(<AuthEmailConfirmPage />);
    expect(view.container.textContent).toContain(tRu('pages.link_expired_title'));
    const btn = byButton(view.container, new RegExp(tRu('pages.back_to_login')));
    expect(btn).not.toBeNull();
    click(btn!);
    expect(nav.navigate).toHaveBeenCalledWith('/chat?login=1');
  });
});
