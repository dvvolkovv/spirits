// @vitest-environment jsdom
//
// Генератор картинок живёт во вкладке Студии: своей шапки и баланса у него
// нет (их показывает Студия), а «Сделать видео» ведёт на вкладку «Видео»
// Студии, а не на прежний /video.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { byButton, click, mount, tRu, visibleText, type Mounted } from '../../test/dom';
import ImageGenInterface from './ImageGenInterface';

const navigate = vi.fn();
vi.mock('react-router-dom', () => ({ useNavigate: () => navigate }));
vi.mock('react-i18next', async () => {
  const { tRu: t } = await import('../../test/dom');
  return { useTranslation: () => ({ t }), Trans: ({ i18nKey }: { i18nKey: string }) => <>{t(i18nKey)}</> };
});
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { tokens: 12345 } }) }));
vi.mock('../../utils/formatters', () => ({
  formatNumber: (n: number) => `N${n}`,
  formatDate: () => 'D',
  formatDateTime: () => 'DT',
}));
vi.mock('../../services/shareReferral', () => ({ shareWithReferral: vi.fn() }));
vi.mock('../../contexts/ImageGenContext', () => ({
  useImageGen: () => ({
    prompt: '',
    setPrompt: vi.fn(),
    settings: { model: 'google/gemini-3-pro-image-preview', size: '1024x1024', quality: 'standard', style: 'vivid', negativePrompt: '' },
    setSettings: vi.fn(),
    mode: 'image',
    setMode: vi.fn(),
    banner: { title: '', subtitle: '', cta: '', position: 'bottom', theme: 'dark', accent: '#2f8f4e' },
    setBanner: vi.fn(),
    isGenerating: false,
    error: null,
    results: [],
    history: [{ id: 1, image_url: '/static/a.png', prompt: 'лиса', created_at: '2026-12-16T00:00:00Z' }],
    tokenCost: 5000,
    hasEnoughTokens: true,
    handleGenerate: vi.fn(),
    handleGenerateBanner: vi.fn(),
    handleEdit: vi.fn(),
    handleCompose: vi.fn(),
    handleUpscale: vi.fn(),
    handleUpload: vi.fn(),
    loadHistory: vi.fn(),
    deleteImage: vi.fn(),
  }),
}));

const re = (s: string) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

let view: Mounted | null = null;

afterEach(() => {
  view?.unmount();
  view = null;
  navigate.mockReset();
});

describe('генератор картинок во вкладке Студии', () => {
  it('без своей шапки и баланса — их показывает Студия', () => {
    view = mount(<ImageGenInterface />);
    const text = visibleText(view.container);
    expect(text).not.toContain(tRu('imagegen.page_title'));
    expect(text).not.toContain('N12345');
    expect(text).toContain(tRu('imagegen.mode_image'));
  });

  it('«Сделать видео» в истории ведёт на вкладку «Видео» Студии с картинкой', () => {
    view = mount(<ImageGenInterface />);
    click(byButton(view.container, re(tRu('imagegen.history_title', { count: 1 })))!);
    click(byButton(view.container, re(tRu('imagegen.make_video_label')))!);
    expect(navigate).toHaveBeenCalledWith('/studio?tab=video&mode=image2video&sourceImageUrl=%2Fstatic%2Fa.png');
  });
});
