// @vitest-environment jsdom
//
// Видео живёт во вкладке Студии (/studio?tab=video): своей шапки и баланса у
// него нет (их показывает Студия), а из адреса оно стирает только свои
// параметры «Сделать видео» — иначе вместе с ними ушёл бы и tab=video.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { flush, mount, tRu, visibleText, type Mounted } from '../../test/dom';
import VideoInterface from './VideoInterface';

vi.mock('react-i18next', async () => {
  const { tRu: t } = await import('../../test/dom');
  return { useTranslation: () => ({ t }) };
});
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { tokens: 12345 } }) }));
vi.mock('../../utils/formatters', () => ({ formatNumber: (n: number) => `N${n}` }));
vi.mock('./useVideoJobs', () => ({
  useVideoJobs: () => ({ jobs: [], loading: false, deleteJob: vi.fn(), refetch: vi.fn() }),
}));
// Форма печатает, с какой картинкой её открыли: по ней видно, дошёл ли prefill.
vi.mock('./VideoCreateForm', () => ({
  default: ({ defaults }: { defaults: { sourceImageUrls?: string[] } }) => (
    <div>ФОРМА:{(defaults.sourceImageUrls ?? []).join(',')}</div>
  ),
  VEO_LENGTHS: [8],
}));
vi.mock('./VideoGallery', () => ({ default: () => <div>ГАЛЕРЕЯ</div> }));

const Where = () => {
  const l = useLocation();
  return <div>at:{`${l.pathname}${l.search}`}</div>;
};

let view: Mounted | null = null;

async function open(url: string): Promise<string> {
  view = mount(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="*" element={<><VideoInterface /><Where /></>} />
      </Routes>
    </MemoryRouter>,
  );
  await flush();
  return visibleText(view.container);
}

afterEach(() => {
  view?.unmount();
  view = null;
});

describe('видео во вкладке Студии', () => {
  it('картинка из «Сделать видео» доходит до формы, а из адреса уходят только её параметры', async () => {
    const text = await open('/studio?tab=video&mode=image2video&sourceImageUrl=%2Fstatic%2Fa.png');
    expect(text).toContain(`ФОРМА:${window.location.origin}/static/a.png`);
    expect(text).toContain('at:/studio?tab=video');
    expect(text).not.toContain('sourceImageUrl');
    expect(text).not.toContain('image2video');
  });

  it('без картинки адрес не трогается', async () => {
    expect(await open('/studio?tab=video&utm=x')).toContain('at:/studio?tab=video&utm=x');
  });

  it('без своей шапки и баланса — их показывает Студия', async () => {
    const text = await open('/studio?tab=video');
    expect(text).not.toContain(tRu('video.pageTitle'));
    expect(text).not.toContain('N12345');
    expect(text).toContain(tRu('video.tabs.create'));
    expect(text).toContain(tRu('video.tabs.gallery'));
  });
});
