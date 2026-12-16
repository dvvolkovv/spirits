import { useState, useEffect } from 'react';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useVideoJobs, VideoJob } from './useVideoJobs';
import VideoCreateForm, { FormState, VEO_LENGTHS } from './VideoCreateForm';
import VideoGallery from './VideoGallery';

type Tab = 'create' | 'gallery';

// Галерея картинок отдаёт относительные пути, а бэкенд скачивает референс по
// полному адресу — как и выбор картинки внутри формы.
const toAbsoluteUrl = (url: string): string =>
  /^https?:\/\//.test(url) ? url : `${window.location.origin}${url.startsWith('/') ? '' : '/'}${url}`;

export default function VideoInterface() {
  const { t } = useTranslation();
  const { jobs, loading, deleteJob, refetch } = useVideoJobs();
  const [searchParams, setSearchParams] = useSearchParams();

  // Принять prefill из ?mode=image2video&sourceImageUrl=... (приход со вкладки «Изображения» по «Сделать видео»):
  // картинка становится первым референс-фото Veo.
  // ВАЖНО: инициализируем СИНХРОННО (через ленивый initializer useState), потому что
  // VideoCreateForm читает defaults один раз в своём useState — если выставлять prefill
  // через useEffect ПОСЛЕ монтирования, форма уже инициализировалась с дефолтами и
  // sourceImageUrl/mode не подхватит.
  const initialPrefill = (): Partial<FormState> => {
    const sourceImageUrl = searchParams.get('sourceImageUrl');
    if (sourceImageUrl && searchParams.get('mode') === 'image2video') {
      return { sourceImageUrls: [toAbsoluteUrl(sourceImageUrl)] };
    }
    return {};
  };

  const [tab, setTab] = useState<Tab>('create');
  const [prefill, setPrefill] = useState<Partial<FormState>>(initialPrefill);

  // Чистим СВОИ параметры после монтирования, чтобы reload и переключение
  // вкладок не реактивировали prefill. Только свои: остальное в адресе —
  // вкладка Студии (?tab=video) и метки, их стирать нельзя.
  useEffect(() => {
    if (searchParams.has('sourceImageUrl') || searchParams.has('mode')) {
      const next = new URLSearchParams(searchParams);
      next.delete('sourceImageUrl');
      next.delete('mode');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onRepeat(j: VideoJob) {
    // «Сделать заново» — копируем prompt + параметры в форму, юзер нажимает «Создать»
    // (не auto-submit чтобы можно было что-то подкорректировать). Длину приводим
    // к ближайшему шагу Veo — у старых роликов Kling она была 5 или 10 с.
    const sec = j.target_duration_sec ?? j.duration_sec;
    const veoLengthSec = VEO_LENGTHS.reduce((best, len) =>
      Math.abs(len - sec) < Math.abs(best - sec) ? len : best, VEO_LENGTHS[0] as number);
    setPrefill({
      prompt: j.prompt ?? '',
      veoLengthSec,
    });
    setTab('create');
  }

  // Внутри Студии: шапку (заголовок и баланс) рисует она, листается тоже она.
  // «Создать / Мои видео» — переключатель-таблетка, как «Картинка / Баннер» у
  // картинок: вторая строка подчёркнутых вкладок под вкладками Студии читалась
  // бы как продолжение той же навигации.
  return (
    <div className="max-w-4xl mx-auto">
      <div className="px-4 pt-4">
        <div className="flex gap-1 p-1 bg-gray-100 rounded-xl">
          {([
            { id: 'create', label: t('video.tabs.create') },
            { id: 'gallery', label: t('video.tabs.gallery') },
          ] as const).map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => setTab(x.id as Tab)}
              className={clsx(
                'flex-1 py-2 rounded-lg text-sm font-medium transition-colors',
                tab === x.id ? 'bg-white text-forest-700 shadow-sm' : 'text-gray-500 hover:text-gray-700',
              )}
            >
              {x.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'create' && (
        <VideoCreateForm
          defaults={prefill}
          onCreated={() => { refetch(); setTab('gallery'); setPrefill({}); }}
        />
      )}
      {tab === 'gallery' && (
        <VideoGallery jobs={jobs} loading={loading} onDelete={deleteJob} onRepeat={onRepeat} />
      )}
    </div>
  );
}
