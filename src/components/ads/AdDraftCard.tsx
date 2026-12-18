// Карточка рекламной кампании: экран подтверждения перед запуском и кнопка
// «Остановить» для идущей.
//
// Экран подтверждения — последнее, что человек видит до того, как потратятся
// его деньги. Поэтому здесь: сумма названа ПОТОЛКОМ, а не точным списанием;
// три обязательные фразы (ответственность за содержание, модерация VK, трата
// денег) стоят рядом с кнопкой, а не спрятаны; кнопка шлёт ровно ту версию и
// ту сумму, что нарисованы — сервер проверит их ещё раз и откажет, если
// черновик успели поправить.
import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Loader2, Megaphone, Play, Square } from 'lucide-react';

export interface AdDraftView {
  id: string;
  state: 'draft' | 'awaiting' | 'launching' | 'running' | 'stopping' | 'stopped' | 'rejected' | 'failed';
  objective: string;
  title: string | null;
  targetUrl: string | null;
  amountRub: number | null;
  dateStart: string | null;
  dateEnd: string | null;
  geoRegions: number[];
  ageFrom: number | null;
  ageTo: number | null;
  sex: string | null;
  headline: string | null;
  body: string | null;
  cta: string | null;
  creatives: { url: string }[];
  version: number;
  confirmedAmountRub: number | null;
  /** Есть ли у кампании объекты в VK: по нему решается, можно ли её останавливать. */
  inVk?: boolean;
  confirmedAt: string | null;
  lastReason: string | null;
  updatedAt: string | null;
  missing: string[];
}

interface Props {
  draft: AdDraftView;
  onLaunch: (version: number, amountRub: number) => Promise<void>;
  onStop: () => Promise<void>;
}

/** Рубли с пробелом между тысячами — обычным, а не неразрывным: так их ищут глазами и тесты. */
function money(n: number): string {
  return String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** 2026-12-20 → 20.12.2026. Без Date: часовой пояс тут только мешает. */
function day(iso: string | null): string {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return d && m && y ? `${d}.${m}.${y}` : iso;
}

const RUSSIA = 188;

const ERROR_KEYS: Record<string, string> = {
  draft_changed: 'ads.err_draft_changed',
  no_money: 'ads.err_no_money',
  bad_creative: 'ads.err_bad_creative',
  bad_draft: 'ads.err_bad_draft',
  rate_limited: 'ads.err_rate_limited',
  bad_key: 'ads.launch_err_bad_key',
  no_rights: 'ads.launch_err_no_rights',
  campaigns_running: 'ads.err_campaigns_running',
};

const AdDraftCard: React.FC<Props> = ({ draft, onLaunch, onStop }) => {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Замок — ссылкой, а не состоянием: два клика в одном тике (двойное нажатие
  // по неотзывчивой странице) оба прочитали бы busy=false и запустили кампанию
  // дважды. Состояние нужно отдельно — им гасится кнопка на экране.
  const running = useRef(false);

  const run = async (fn: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e: any) {
      const key = ERROR_KEYS[String(e?.code ?? '')] ?? 'ads.err_launch_generic';
      setError(t(key));
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  // Повтор после осечки — не роскошь: после отказа VK («не хватило денег»,
  // «попробуйте через минуту») кампанию иначе пришлось бы собирать заново.
  const canLaunch = (draft.state === 'awaiting' || draft.state === 'failed') && draft.amountRub !== null;
  // Остановить можно всё, что может крутиться, — включая «не запустилась» с
  // уже созданной кампанией и повторную попытку из «останавливаем».
  const canStop =
    draft.state === 'running' ||
    draft.state === 'launching' ||
    draft.state === 'stopping' ||
    ((draft.state === 'failed' || draft.state === 'rejected') && draft.inVk === true);

  const geo = draft.geoRegions.includes(RUSSIA)
    ? t('ads.geo_russia')
    : draft.geoRegions.length
      ? t('ads.geo_count', { count: draft.geoRegions.length })
      : t('ads.geo_any');

  return (
    <div className="bg-white rounded-lg shadow-sm p-4 sm:p-5 mb-4">
      <div className="flex items-start justify-between gap-3 mb-3">
        <h3 className="font-semibold text-gray-900 flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-blue-600 shrink-0" />
          {draft.title || t('ads.untitled_campaign')}
        </h3>
        <span className="text-xs text-gray-500 whitespace-nowrap">{t(`ads.state_${draft.state}`)}</span>
      </div>

      {draft.state === 'draft' ? (
        <p className="text-sm text-gray-700">
          {t('ads.draft_hint')}
          {draft.missing.length > 0 && <> {t('ads.draft_missing')}: {draft.missing.join(', ')}.</>}
        </p>
      ) : (
        <>
          <dl className="text-sm text-gray-700 space-y-1 mb-3">
            <div className="flex gap-2">
              <dt className="text-gray-500 shrink-0">{t('ads.confirm_where')}:</dt>
              <dd className="break-all">{draft.targetUrl}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-gray-500 shrink-0">{t('ads.confirm_who')}:</dt>
              <dd>
                {geo}
                {draft.ageFrom !== null && draft.ageTo !== null && <>, {draft.ageFrom}–{draft.ageTo} {t('ads.years')}</>}
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-gray-500 shrink-0">{t('ads.confirm_when')}:</dt>
              <dd>
                {day(draft.dateStart)} — {day(draft.dateEnd)}
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-gray-500 shrink-0">{t('ads.confirm_amount')}:</dt>
              <dd className="font-medium text-gray-900">
                {draft.amountRub === null ? '—' : `${money(draft.amountRub)} ₽`}
              </dd>
            </div>
          </dl>

          <div className="rounded-lg bg-gray-50 p-3 mb-3">
            <p className="text-sm font-medium text-gray-900">{draft.headline}</p>
            <p className="text-sm text-gray-700">{draft.body}</p>
            {draft.creatives.length > 0 && (
              <div className="flex gap-2 mt-2 flex-wrap">
                {draft.creatives.map((c) => (
                  <img key={c.url} src={c.url} alt="" className="w-20 h-20 object-cover rounded" />
                ))}
              </div>
            )}
          </div>

          {draft.lastReason && (draft.state === 'failed' || draft.state === 'rejected') && (
            <p className="text-sm text-amber-800 bg-amber-50 rounded-lg p-3 mb-3">
              {t(ERROR_KEYS[draft.lastReason] ?? 'ads.err_launch_generic')}
            </p>
          )}

          {canLaunch && (
            <ul className="text-xs text-gray-600 space-y-1 mb-3 list-disc pl-4">
              <li>{t('ads.amount_cap_note')}</li>
              <li>{t('ads.money_note')}</li>
              <li>{t('ads.moderation_note')}</li>
              <li>{t('ads.responsibility')}</li>
            </ul>
          )}
        </>
      )}

      {error && (
        <div role="alert" className="flex items-start gap-2 text-sm text-red-700 bg-red-50 rounded-lg p-3 mb-3">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {(canLaunch || canStop) && (
        <div className="flex gap-2">
          {canLaunch && (
            <button
              type="button"
              disabled={busy}
              onClick={() => run(() => onLaunch(draft.version, draft.amountRub as number))}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-forest-600 text-white text-sm font-medium disabled:opacity-60"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              {t('ads.launch_button')}
            </button>
          )}
          {canStop && (
            <button
              type="button"
              disabled={busy}
              onClick={() => run(onStop)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 text-gray-700 text-sm font-medium disabled:opacity-60"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Square className="w-4 h-4" />}
              {t('ads.stop_button')}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default AdDraftCard;
