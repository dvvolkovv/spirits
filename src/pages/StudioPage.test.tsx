// @vitest-environment jsdom
/**
 * Вкладка «Продукты» в Студии ОТКРЫТА ВСЕМ.
 *
 * Этот файл — перевёрнутый сторож, а не новый. Вчера он держал ровно обратное:
 * вкладка скрыта от всех, кроме владельца сервиса, в двух местах сразу —
 * и в списке вкладок, и в разборе параметра адреса. Кусок 4б это правило
 * СНИМАЕТ, но удалять сторожа нельзя: снятое правило некому будет заметить,
 * если завтра гейт вернут (например, вместе с откатом соседней правки), —
 * вкладка снова пропадёт у всех, и ни один тест не покраснеет.
 *
 * Мест по-прежнему ДВА, и каждое проверяется отдельно. Половина снятого гейта
 * хуже целого: вкладка в списке при непринимающем разборе даёт кнопку, которая
 * возвращает на ассистентов, — это выглядит поломкой, а не запретом.
 *
 * Проверяется видимое на экране, а не внутреннее состояние: «есть ли слово
 * «Продукты» среди вкладок» и «что нарисовано под ними».
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { mount, click, byButton, tRu } from '../test/dom';
import StudioPage from './StudioPage';

vi.mock('react-i18next', async () => {
  const { tRu: t } = await import('../test/dom');
  return { useTranslation: () => ({ t }) };
});

// Вкладки-соседи заглушены: они тянут свои API и к этой проверке отношения не
// имеют. Заглушки печатают своё имя — по нему видно, что показано на экране.
vi.mock('../components/custom-agents/CustomAgentsListView', () => ({
  CustomAgentsListView: () => <div>СПИСОК-АССИСТЕНТОВ</div>,
}));
vi.mock('../components/tg-bot/TgBotsListView', () => ({
  // Кнопка повторяет указатель из карточки «что это за бот»: по ней видно,
  // какой переход Студия отдала вкладке ботов.
  TgBotsListView: ({ onOpenProducts }: { onOpenProducts?: () => void }) => (
    <div>
      СПИСОК-БОТОВ
      <button onClick={onOpenProducts}>В-ПРОДУКТЫ</button>
    </div>
  ),
}));
// Счётчик МОНТИРОВАНИЙ, не рендеров. Счётчик рендеров здесь зеленел бы и без
// key вовсе: onActionResolved меняет состояние СТРАНИЦЫ (productsReloadKey),
// а любое изменение состояния родителя перерисовывает ProductsSection вторым
// рендером независимо от того, остался ли key тем же — без key был бы тот же
// счёт 1 → 2 при том же самом экземпляре компонента, то есть список НЕ
// перечитался бы. Разницу между «перерисовался» и «пересоздан заново»
// снаружи видно только по эффекту с пустыми зависимостями: он срабатывает
// при монтировании нового экземпляра и не срабатывает при обычном ре-рендере
// того же самого.
let productsMounts = 0;
vi.mock('../components/products/ProductsSection', async () => {
  const { useEffect } = await import('react');
  return {
    ProductsSection: () => {
      useEffect(() => {
        productsMounts += 1;
      }, []);
      return <div>РАЗДЕЛ-ПРОДУКТОВ</div>;
    },
  };
});
// Как и ProductsSection выше: без заглушки реальный компонент тянет
// productActionsApi → apiClient → authService → настоящий i18n/index.ts,
// а там .use(initReactI18next) падает на обрезанном моке react-i18next
// (в нём нет этого экспорта, только useTranslation). К проверкам этого
// файла (кто видит вкладку и что под ней нарисовано) карточки ожидания
// отношения не имеют.
vi.mock('../components/products/PendingProductActions', () => ({
  PendingProductActions: ({ focusId, onResolved }: any) => (
    <div>
      ОЖИДАЮЩИЕ-ПОДТВЕРЖДЕНИЯ
      <span data-testid="focus-id">{focusId ?? 'null'}</span>
      <button onClick={() => onResolved?.({ id: 'a1' })}>resolve-action</button>
    </div>
  ),
}));
// Генераторы заглушены, как и соседи: тянут контексты и API.
vi.mock('../components/imagegen/ImageGenInterface', () => ({ default: () => <div>ГЕНЕРАТОР-КАРТИНОК</div> }));
vi.mock('../components/video/VideoInterface', () => ({ default: () => <div>ГЕНЕРАТОР-ВИДЕО</div> }));
// «Реклама» — тоже сосед: на монтировании спрашивает у бэка состояние кабинета.
// Заглушка печатает ещё и признак embedded: раздел обязан прийти без своей
// шапки и без своей прокрутки, иначе в Студии задвоится заголовок.
vi.mock('../components/ads/UserAdsView', () => ({
  default: ({ embedded }: { embedded?: boolean }) => <div>{`РАЗДЕЛ-РЕКЛАМЫ:${embedded ? 'вложенный' : 'свой-экран'}`}</div>,
}));
// Настоящий formatNumber тянет i18n/index.ts — тот же обрыв, что у PendingProductActions.
vi.mock('../utils/formatters', () => ({ formatNumber: (n: number) => `N${n}` }));

/**
 * Права ОСТАЮТСЯ в заглушке, хотя права страница больше не спрашивает (а баланс — спрашивает).
 *
 * Это не мусор: сценарии ниже гоняют один и тот же экран и под обычным
 * пользователем, и под администратором. Выкинуть заглушку — значит потерять
 * способ заметить, что гейт вернулся В ЛЮБУЮ сторону (в том числе вывернутым
 * наизнанку: «видно только НЕ администратору»).
 */
let isAdmin = false;
let tokens: number | undefined = 12345;
vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { isAdmin, tokens } }),
}));

let search = '';
const setParams = vi.fn();
vi.mock('react-router-dom', () => ({
  useSearchParams: () => [new URLSearchParams(search), setParams],
}));

const tabsLabel = tRu('studio.tabs.products');

afterEach(() => {
  isAdmin = false;
  tokens = 12345;
  search = '';
  setParams.mockReset();
  productsMounts = 0;
});

describe('вкладка «Продукты» в Студии', () => {
  it('вкладка видна обычному пользователю', () => {
    const { container } = mount(<StudioPage />);

    expect(container.textContent).toContain(tabsLabel);
    expect(container.textContent).toContain('ГЕНЕРАТОР-КАРТИНОК');
  });

  it('?tab=products открывает раздел обычному пользователю', () => {
    // Второе из двух мест. Пока разбор параметра не принимал 'products',
    // видимая вкладка всё равно возвращала бы на ассистентов — сегодня это
    // главный способ сломать открытие наполовину.
    search = 'tab=products';

    const { container } = mount(<StudioPage />);

    expect(container.textContent).toContain('РАЗДЕЛ-ПРОДУКТОВ');
    expect(container.textContent).not.toContain('СПИСОК-АССИСТЕНТОВ');
  });

  it('у администратора ровно то же самое, а не что-то своё', () => {
    // Обратная сторона: правило «видно всем» проверяется с обеих сторон
    // признака. Гейт, вывернутый наизнанку, прошёл бы два сценария выше.
    isAdmin = true;
    search = 'tab=products';

    const { container } = mount(<StudioPage />);

    expect(container.textContent).toContain(tabsLabel);
    expect(container.textContent).toContain('РАЗДЕЛ-ПРОДУКТОВ');
  });

  it('без параметра открыты Изображения — не продукты и не ассистенты', () => {
    // Сторож от «открыли всем» в смысле «открыли всегда»: продукты — пятая
    // вкладка, а не экран Студии по умолчанию; по умолчанию — генератор
    // картинок (16.12.2026).
    const { container } = mount(<StudioPage />);

    expect(container.textContent).toContain('ГЕНЕРАТОР-КАРТИНОК');
    expect(container.textContent).not.toContain('РАЗДЕЛ-ПРОДУКТОВ');
    expect(container.textContent).not.toContain('СПИСОК-АССИСТЕНТОВ');
  });

  it('чужая вкладка не ломает экран', () => {
    search = 'tab=чего-то-нет';

    const { container } = mount(<StudioPage />);

    expect(container.textContent).toContain('ГЕНЕРАТОР-КАРТИНОК');
    expect(container.textContent).not.toContain('РАЗДЕЛ-ПРОДУКТОВ');
  });

  it('вкладка Telegram-ботов не задета снятием гейта', () => {
    // Сторож от «правка задела соседей»: раньше он держал «гейт касается
    // только продуктов», теперь — «снятие гейта касается только продуктов».
    search = 'tab=bots';

    const { container } = mount(<StudioPage />);

    expect(container.textContent).toContain('СПИСОК-БОТОВ');
    expect(container.textContent).not.toContain('РАЗДЕЛ-ПРОДУКТОВ');
  });
});

// Находка ревью (I3): знак вплотную за адресом из ответа ассистента
// («…?tab=bots）») автоссылка забирает в значение вкладки.
describe('вкладка из ссылки ассистента', () => {
  it.each(['tab=bots）', 'tab=bots%E3%80%82'])('%s — всё равно вкладка ботов', (s) => {
    search = s;
    const { container } = mount(<StudioPage />);
    expect(container.textContent).toContain('СПИСОК-БОТОВ');
  });

  it('буквы сверх названия — уже чужая вкладка', () => {
    search = 'tab=botsx';
    const { container } = mount(<StudioPage />);
    expect(container.textContent).toContain('ГЕНЕРАТОР-КАРТИНОК');
  });
});

describe('переход из вкладки ботов в «Продукты»', () => {
  it('ведёт себя как нажатие на вкладку: параметры адреса на месте, история не растёт', () => {
    // Ровно тот адрес, с которым владелец пришёл с лендинга.
    search = 'utm_content=sites&lang=ru&tab=bots';
    const { container } = mount(<StudioPage />);

    click(byButton(container, /В-ПРОДУКТЫ/)!);

    expect(setParams).toHaveBeenCalledTimes(1);
    const [next, opts] = setParams.mock.calls[0] as [URLSearchParams, unknown];
    expect(next.get('tab')).toBe('products');
    expect(next.get('utm_content')).toBe('sites');
    expect(next.get('lang')).toBe('ru');
    expect(opts).toEqual({ replace: true });
  });
});

// Находка ревью (F2): один общий разбор uuid вместо своей копии регулярки —
// поведение не должно поменяться, значит нужен и отрицательный, и
// положительный случай одним и тем же способом.
describe('параметр ?action= на вкладке «Продукты»', () => {
  const focusId = (container: HTMLElement) => container.querySelector('[data-testid="focus-id"]')?.textContent;

  it('мусор вместо uuid — focusId пуст', () => {
    search = 'tab=products&action=не-uuid';
    const { container } = mount(<StudioPage />);
    expect(focusId(container)).toBe('null');
  });

  it('настоящий uuid — доходит до PendingProductActions как есть', () => {
    search = 'tab=products&action=aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
    const { container } = mount(<StudioPage />);
    expect(focusId(container)).toBe('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee');
  });
});

// Находка ревью (F1): карточка под списком решила ожидающее действие —
// список продуктов должен перечитаться сам, без обновления страницы.
describe('карточка ожидания решила действие на вкладке «Продукты»', () => {
  it('ProductsSection перемонтируется (key) по onResolved из PendingProductActions', () => {
    search = 'tab=products';
    const { container } = mount(<StudioPage />);
    expect(productsMounts).toBe(1);

    click(byButton(container, /resolve-action/)!);

    // Именно НОВОЕ монтирование, а не второй рендер того же экземпляра:
    // мутационная проверка (удалить key в StudioPage.tsx) ловится только
    // этим счётчиком — счётчик рендеров остался бы 1 → 2 и без key.
    expect(productsMounts).toBe(2);
  });
});

describe('генераторы — первые вкладки Студии (16.12.2026)', () => {
  it('шесть вкладок, генераторы первыми, «Реклама» последней', () => {
    const { container } = mount(<StudioPage />);
    // На Изображениях соседи не нарисованы — все кнопки на экране это вкладки.
    const tabs = Array.from(container.querySelectorAll('button')).map((b) => b.textContent);
    expect(tabs).toEqual(['images', 'video', 'agents', 'bots', 'products', 'ads'].map((k) => tRu(`studio.tabs.${k}`)));
  });

  it.each([
    ['tab=images', 'ГЕНЕРАТОР-КАРТИНОК'],
    ['tab=video', 'ГЕНЕРАТОР-ВИДЕО'],
    ['tab=video）', 'ГЕНЕРАТОР-ВИДЕО'],
    ['tab=agents', 'СПИСОК-АССИСТЕНТОВ'],
  ])('?%s — %s', (s, shown) => {
    search = s;
    const { container } = mount(<StudioPage />);
    expect(container.textContent).toContain(shown);
  });

  it('«Изображения» убирают tab из адреса, «Ассистенты» — ставят; прочее на месте', () => {
    search = 'tab=bots&utm=1';
    const { container } = mount(<StudioPage />);

    click(byButton(container, new RegExp(`^${tRu('studio.tabs.images')}$`))!);
    click(byButton(container, new RegExp(`^${tRu('studio.tabs.agents')}$`))!);

    const [first] = setParams.mock.calls[0] as [URLSearchParams];
    const [second] = setParams.mock.calls[1] as [URLSearchParams];
    expect(first.has('tab')).toBe(false);
    expect(first.get('utm')).toBe('1');
    expect(second.get('tab')).toBe('agents');
  });

  it.each([
    ['', true],
    ['tab=video', true],
    ['tab=agents', false],
    ['tab=products', false],
  ])('баланс при ?%s: %s', (s, shown) => {
    search = s;
    const { container } = mount(<StudioPage />);
    expect(container.textContent?.includes('N12345')).toBe(shown);
  });

  it('баланс не рисуется, пока он не пришёл', () => {
    tokens = undefined;
    const { container } = mount(<StudioPage />);
    expect(container.textContent).not.toMatch(/N\d/);
  });

  it.each([
    ['', 'pages.studio.images_subtitle'],
    ['tab=video', 'pages.studio.video_subtitle'],
    ['tab=ads', 'ads.subtitle'],
  ])('подзаголовок при ?%s — свой', (s, key) => {
    search = s;
    const { container } = mount(<StudioPage />);
    expect(container.textContent).toContain(tRu(key));
  });
});

// «Реклама» переехала из главного меню во вкладку Студии (решение владельца
// 18.12.2026). Сторож держит оба места сразу — список вкладок и разбор ?tab=,
// как у «Продуктов» выше: половина переезда выглядит поломкой.
describe('вкладка «Реклама» в Студии (18.12.2026)', () => {
  it('?tab=ads открывает раздел, и он нарисован без своей шапки', () => {
    search = 'tab=ads';
    const { container } = mount(<StudioPage />);
    expect(container.textContent).toContain('РАЗДЕЛ-РЕКЛАМЫ:вложенный');
    expect(container.textContent).not.toContain('ГЕНЕРАТОР-КАРТИНОК');
  });

  it('вкладка видна и ведёт на ?tab=ads', () => {
    const { container } = mount(<StudioPage />);
    click(byButton(container, new RegExp(`^${tRu('studio.tabs.ads')}$`))!);
    const [next] = setParams.mock.calls[0] as [URLSearchParams];
    expect(next.get('tab')).toBe('ads');
  });

  it('баланс на вкладке рекламы не рисуется — это не генератор', () => {
    search = 'tab=ads';
    const { container } = mount(<StudioPage />);
    expect(container.textContent).not.toMatch(/N\d/);
  });
});
