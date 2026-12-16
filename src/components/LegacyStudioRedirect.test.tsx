// @vitest-environment jsdom
//
// Прежние адреса генераторов ведут во вкладки Студии — с параметрами: на них
// смотрят ярлык виджета (?src=shortcut), закладки и ссылки из старых ответов
// ассистентов.
import { readFileSync } from 'fs';
import { join } from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { flush, mount, visibleText, type Mounted } from '../test/dom';
import LegacyStudioRedirect from './LegacyStudioRedirect';

// Экран-свидетель: показывает, где человек оказался.
const Where = () => {
  const l = useLocation();
  return <div>at:{`${l.pathname}${l.search}${l.hash}`}</div>;
};

let view: Mounted | null = null;

async function open(url: string): Promise<string> {
  view?.unmount();
  view = mount(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/image-gen" element={<LegacyStudioRedirect tab="images" />} />
        <Route path="/video" element={<LegacyStudioRedirect tab="video" />} />
        <Route path="*" element={<Where />} />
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

describe('прежние адреса генераторов', () => {
  it('/image-gen — вкладка «Изображения»', async () => {
    expect(await open('/image-gen')).toBe('at:/studio?tab=images');
  });

  it('ярлык виджета не теряет метку', async () => {
    expect(await open('/image-gen?src=shortcut')).toBe('at:/studio?tab=images&src=shortcut');
  });

  it('«Сделать видео» по старому адресу — вкладка «Видео» с картинкой', async () => {
    expect(await open('/video?mode=image2video&sourceImageUrl=%2Fstatic%2Fa.png')).toBe(
      'at:/studio?tab=video&mode=image2video&sourceImageUrl=%2Fstatic%2Fa.png',
    );
  });

  it('фрагмент сохраняется', async () => {
    expect(await open('/video#x')).toBe('at:/studio?tab=video#x');
  });

  it('App.tsx ведёт оба адреса через эту переадресацию, /my-agents — на вкладку ассистентов', () => {
    const app = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');
    expect(app).toContain('<Route path="/image-gen" element={<LegacyStudioRedirect tab="images" />} />');
    expect(app).toContain('<Route path="/video" element={<LegacyStudioRedirect tab="video" />} />');
    expect(app).toContain('<Route path="/my-agents" element={<Navigate to="/studio?tab=agents" replace />} />');
    expect(app).not.toMatch(/ImageGenPage|VideoPage/);
  });
});
