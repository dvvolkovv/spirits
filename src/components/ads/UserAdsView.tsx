// Раздел «Реклама»: человек подключает СВОЙ рекламный кабинет VK и видит цифры
// по своим кампаниям. Запуска рекламы здесь нет — только чтение.
//
// Подписи без рекламного жаргона: «показы», «переходы», «цена перехода»,
// «расход» — экраном пользуется косметолог, а не таргетолог.
//
// Секреты: ключи живут ТОЛЬКО в состоянии формы и уходят одним POST /connect в
// теле запроса. Ни в localStorage, ни в адрес (форма не отправляется браузером,
// только обработчиком), ни в журнал; после успеха поля очищаются.
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Megaphone, Loader2, AlertCircle, ExternalLink } from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import AdDraftCard, { type AdDraftView } from './AdDraftCard';

/** Где в кабинете VK создаётся и удаляется приложение с доступом к API. */
export const VK_API_ACCESS_URL = 'https://ads.vk.com/hq/settings/access';

const WINDOW_DAYS = 30;

type Reason = 'bad_key' | 'no_rights' | 'unavailable';
interface Account {
  connected: boolean;
  cabinetName: string | null;
  checkedAt: string | null;
  lastReason: Reason | null;
}
interface Row {
  shows: number;
  clicks: number;
  spent: number;
}
interface Campaign extends Row {
  planId: number;
  name: string;
  state: string;
  ctr: number | null;
  cpc: number | null;
}
interface Banner extends Row {
  bannerId: number;
  name: string;
  state: string;
}
interface Dashboard {
  campaigns: Campaign[];
  unassignedBanners: Banner[];
  totals: Row;
  updatedAt: string | null;
}

const REASONS: readonly string[] = ['bad_key', 'no_rights', 'unavailable'];
const STATES = ['delivering', 'paused', 'finished', 'active_idle', 'moderation', 'rejected', 'idle'];

/**
 * `embedded` — раздел нарисован вкладкой Студии (с 18.12.2026 он живёт там):
 * заголовок и прокрутку даёт страница Студии, иначе шапка задвоится, а два
 * вложенных `overflow-y-auto` на телефоне дадут две полосы прокрутки.
 */
const UserAdsView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { t, i18n } = useTranslation();
  const lang = i18n?.language || 'ru';

  const [account, setAccount] = useState<Account | null>(null);
  const [dash, setDash] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  // Сводка не загрузилась (сбой/битый ответ) — это НЕ «цифр пока нет»: тексты разные.
  const [dashFailed, setDashFailed] = useState(false);
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<AdDraftView[]>([]);
  // Отключение упёрлось в идущую кампанию: показываем вопрос, а не ошибку.
  const [needStopFirst, setNeedStopFirst] = useState(false);

  const num = (n: number) => n.toLocaleString(lang);
  const money = (n: number) =>
    `${n.toLocaleString(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽`;
  const when = (iso: string) => new Date(iso).toLocaleString(lang);
  const stateLabel = (s: string) => t(`ads.state_${STATES.includes(s) ? s : 'unknown'}`);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      const r = await apiClient.get('/webhook/vk-ads/account');
      if (!r.ok) throw new Error('account');
      const acc: Account = await r.json();
      setAccount(acc);
      if (acc.connected) {
        let parsed: any = null;
        try {
          const d = await apiClient.get(`/webhook/vk-ads/dashboard?windowDays=${WINDOW_DAYS}`);
          parsed = d.ok ? await d.json() : null;
        } catch {
          parsed = null;
        }
        // Форму ответа проверяем: битый ответ — отдельная ошибка, а не упавший экран и не «цифр нет».
        const valid = parsed && Array.isArray(parsed.campaigns) && Array.isArray(parsed.unassignedBanners) && parsed.totals;
        setDash(valid ? parsed : null);
        setDashFailed(!valid);
        // Кампании — отдельным запросом: их сбой не должен гасить цифры и наоборот.
        try {
          const dr = await apiClient.get('/webhook/vk-ads/drafts');
          const body = dr.ok ? await dr.json() : null;
          setDrafts(Array.isArray(body?.drafts) ? body.drafts : []);
        } catch {
          setDrafts([]);
        }
      } else {
        setDash(null);
        setDashFailed(false);
        setDrafts([]);
      }
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const connect = async (e: React.FormEvent) => {
    // Без preventDefault браузер отправил бы форму сам — ключи оказались бы в адресе.
    e.preventDefault();
    if (busy) return;
    const id = clientId.trim();
    const secret = clientSecret.trim();
    if (!id || !secret) {
      setError(t('ads.fill_both'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await apiClient.post('/webhook/vk-ads/connect', { clientId: id, clientSecret: secret });
      if (r.ok) {
        setClientId('');
        setClientSecret('');
        setLoading(true);
        await load();
      } else {
        const body = await r.json().catch(() => ({}));
        const code = body?.error ?? body?.message?.error;
        setError(t(REASONS.includes(code) ? `ads.err_${code}` : 'ads.err_generic'));
      }
    } catch {
      setError(t('ads.err_generic'));
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async (stopRunning = false) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await apiClient.delete(`/webhook/vk-ads/account${stopRunning ? '?stopRunning=1' : ''}`);
      if (!r.ok) {
        // Идущая кампания — не сбой, а развилка: предлагаем остановить и отключить.
        const body = await r.json().catch(() => ({}));
        const code = body?.error ?? body?.message?.error;
        if (code === 'campaigns_running') {
          setNeedStopFirst(true);
          return;
        }
        throw new Error('disconnect');
      }
      setNeedStopFirst(false);
      setLoading(true);
      await load();
    } catch {
      setError(t('ads.disconnect_error'));
    } finally {
      setBusy(false);
    }
  };

  /** Запуск кампании. Версия и сумма — те, что нарисованы в карточке. */
  const launchDraft = async (id: string, version: number, amountRub: number) => {
    const r = await apiClient.post(`/webhook/vk-ads/drafts/${id}/launch`, { version, amountRub });
    if (!r.ok) {
      const body = await r.json().catch(() => ({}));
      const code = r.status === 409 ? 'draft_changed' : (body?.error ?? body?.message?.error ?? 'unknown');
      throw { code };
    }
    await load();
  };

  const stopDraft = async (id: string) => {
    const r = await apiClient.post(`/webhook/vk-ads/drafts/${id}/stop`, {});
    if (!r.ok) {
      const body = await r.json().catch(() => ({}));
      throw { code: body?.error ?? body?.message?.error ?? 'unknown' };
    }
    await load();
  };

  const header = (
    <div className="mb-6">
      <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
        <Megaphone className="w-6 h-6 text-blue-600" />
        {t('ads.title')}
      </h1>
      <p className="text-sm text-gray-600 mt-1">{t('ads.subtitle')}</p>
    </div>
  );

  const errorBox = error && (
    <div role="alert" className="flex items-start gap-2 text-sm text-red-700 bg-red-50 rounded-lg p-3 mb-4">
      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
      <span>{error}</span>
    </div>
  );

  let body: React.ReactNode;
  if (loading) {
    body = (
      <div className="flex items-center gap-2 text-gray-500">
        <Loader2 className="w-4 h-4 animate-spin" />
        {t('ads.loading')}
      </div>
    );
  } else if (loadFailed || !account) {
    body = <p className="text-sm text-red-700">{t('ads.load_error')}</p>;
  } else if (!account.connected) {
    body = (
      <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6">
        <h2 className="font-semibold text-gray-900 mb-2">{t('ads.connect_title')}</h2>
        <p className="text-sm text-gray-700 mb-3">{t('ads.connect_intro')}</p>
        <ol className="list-decimal pl-5 text-sm text-gray-700 space-y-1 mb-3">
          <li>{t('ads.step1')}</li>
          <li>{t('ads.step2')}</li>
          <li>{t('ads.step3')}</li>
          <li>{t('ads.step4')}</li>
        </ol>
        <a
          href={VK_API_ACCESS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-sm text-blue-600 hover:underline mb-4"
        >
          {t('ads.open_vk')}
          <ExternalLink className="w-3 h-3" />
        </a>
        {errorBox}
        <form onSubmit={connect} autoComplete="off" className="space-y-3">
          <div>
            <label htmlFor="ads-client-id" className="block text-sm font-medium text-gray-700 mb-1">
              {t('ads.field_id')}
            </label>
            <input
              id="ads-client-id"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="ads-client-secret" className="block text-sm font-medium text-gray-700 mb-1">
              {t('ads.field_secret')}
            </label>
            <input
              id="ads-client-secret"
              type="password"
              autoComplete="new-password"
              spellCheck={false}
              value={clientSecret}
              onChange={(e) => setClientSecret(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            />
            <p className="text-xs text-gray-500 mt-1">{t('ads.secret_hint')}</p>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="bg-blue-600 text-white rounded-lg px-4 py-2 text-sm disabled:opacity-50"
          >
            {busy ? t('ads.connecting') : t('ads.connect_button')}
          </button>
        </form>
      </div>
    );
  } else {
    const noData = !dash || (dash.updatedAt === null && dash.campaigns.length === 0 && dash.unassignedBanners.length === 0);
    // Статистика VK запаздывает на ЧАСЫ (проверено живыми запусками 21.12.2026):
    // нули у включённой кампании значат «VK ещё не посчитал», а не «показов не
    // было». У погашенных кампаний цифры уже досчитаны — предупреждать не о чем.
    const anyLive = !!dash?.campaigns.some((c) => c.state === 'delivering' || c.state === 'active_idle');
    const cols = [t('ads.shows'), t('ads.clicks'), t('ads.ctr'), t('ads.cpc'), t('ads.spent')];
    body = (
      <>
        <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6 mb-4">
          <div className="font-semibold text-gray-900">
            {t('ads.cabinet')}: {account.cabinetName || '—'}
          </div>
          <div className="text-sm text-gray-600 mt-1">
            {account.checkedAt
              ? t('ads.checked_at', { when: when(account.checkedAt) })
              : t('ads.never_checked')}
          </div>
          {account.lastReason && (
            <div role="alert" className="text-sm text-amber-700 bg-amber-50 rounded-lg p-3 mt-3">
              {t(`ads.reason_${account.lastReason}`)}
            </div>
          )}
          <div className="mt-4 pt-4 border-t border-gray-100">
            {errorBox}
            <button
              type="button"
              onClick={() => disconnect(false)}
              disabled={busy}
              className="border border-red-300 text-red-700 rounded-lg px-4 py-2 text-sm disabled:opacity-50"
            >
              {t('ads.disconnect_button')}
            </button>
            {needStopFirst && (
              <div role="alert" className="text-sm text-amber-800 bg-amber-50 rounded-lg p-3 mt-3">
                <p className="mb-2">{t('ads.disconnect_stop_first')}</p>
                <button
                  type="button"
                  onClick={() => disconnect(true)}
                  disabled={busy}
                  className="border border-amber-400 text-amber-900 rounded-lg px-3 py-1.5 text-sm disabled:opacity-50"
                >
                  {t('ads.disconnect_stop_and_go')}
                </button>
              </div>
            )}
            {/* Обязательный текст: без него человек считает, что отозвал доступ, а он не отозван. */}
            <p className="text-xs text-gray-600 mt-2">
              {t('ads.disconnect_note')}{' '}
              <a
                href={VK_API_ACCESS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline"
              >
                {t('ads.disconnect_vk_link')}
              </a>
            </p>
          </div>
        </div>

        <div className="mb-4">
          <h2 className="font-semibold text-gray-900 mb-2">{t('ads.campaigns_title')}</h2>
          {drafts.length === 0 ? (
            <p className="text-sm text-gray-600">{t('ads.no_campaigns_yet')}</p>
          ) : (
            drafts.map((d) => (
              <AdDraftCard
                key={d.id}
                draft={d}
                onLaunch={(version, amountRub) => launchDraft(d.id, version, amountRub)}
                onStop={() => stopDraft(d.id)}
              />
            ))
          )}
        </div>

        <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6">
          <h2 className="font-semibold text-gray-900 mb-1">{t('ads.stats_title', { days: WINDOW_DAYS })}</h2>
          {dash?.updatedAt && (
            <div className="text-xs text-gray-500 mb-1">{t('ads.updated_at', { when: when(dash.updatedAt) })}</div>
          )}
          {anyLive && <div className="text-xs text-gray-600 mb-3">{t('ads.stats_lag_hint')}</div>}
          {dashFailed ? (
            <p role="alert" className="text-sm text-red-700">{t('ads.stats_error')}</p>
          ) : noData || !dash ? (
            <p className="text-sm text-gray-600">{t('ads.no_data')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-500">
                    <th className="py-2 pr-3 font-medium" />
                    {cols.map((c) => (
                      <th key={c} className="py-2 px-2 font-medium text-right whitespace-nowrap">{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {dash.campaigns.length === 0 && dash.unassignedBanners.length === 0 && (
                    <tr><td colSpan={6} className="py-2 text-gray-600">{t('ads.no_campaigns_yet')}</td></tr>
                  )}
                  {dash.campaigns.map((c) => (
                    <tr key={c.planId} className="border-t border-gray-100">
                      <td className="py-2 pr-3">
                        <div className="text-gray-900">{c.name}</div>
                        <div className="text-xs text-gray-500">{stateLabel(c.state)}</div>
                      </td>
                      <td className="py-2 px-2 text-right">{num(c.shows)}</td>
                      <td className="py-2 px-2 text-right">{num(c.clicks)}</td>
                      <td className="py-2 px-2 text-right">{c.ctr === null ? '—' : `${c.ctr.toLocaleString(lang)} %`}</td>
                      <td className="py-2 px-2 text-right">{c.cpc === null ? '—' : money(c.cpc)}</td>
                      <td className="py-2 px-2 text-right">{money(c.spent)}</td>
                    </tr>
                  ))}
                  {dash.unassignedBanners.length > 0 && (
                    <>
                      <tr className="border-t border-gray-100">
                        <td colSpan={6} className="pt-3 pb-1">
                          <div className="text-gray-900">{t('ads.unassigned_title')}</div>
                          <div className="text-xs text-gray-500">{t('ads.unassigned_hint')}</div>
                        </td>
                      </tr>
                      {dash.unassignedBanners.map((b) => (
                        <tr key={b.bannerId}>
                          <td className="py-1 pr-3 text-gray-700">
                            {b.name || t('ads.unnamed_banner', { id: b.bannerId })}
                          </td>
                          <td className="py-1 px-2 text-right">{num(b.shows)}</td>
                          <td className="py-1 px-2 text-right">{num(b.clicks)}</td>
                          <td className="py-1 px-2 text-right">—</td>
                          <td className="py-1 px-2 text-right">—</td>
                          <td className="py-1 px-2 text-right">{money(b.spent)}</td>
                        </tr>
                      ))}
                    </>
                  )}
                  <tr className="border-t-2 border-gray-200 font-semibold">
                    <td className="py-2 pr-3">{t('ads.total')}</td>
                    <td className="py-2 px-2 text-right">{num(dash.totals.shows)}</td>
                    <td className="py-2 px-2 text-right">{num(dash.totals.clicks)}</td>
                    <td className="py-2 px-2 text-right">
                      {dash.totals.shows > 0
                        ? `${(Math.round((10000 * dash.totals.clicks) / dash.totals.shows) / 100).toLocaleString(lang)} %`
                        : '—'}
                    </td>
                    <td className="py-2 px-2 text-right">
                      {dash.totals.clicks > 0 ? money(dash.totals.spent / dash.totals.clicks) : '—'}
                    </td>
                    <td className="py-2 px-2 text-right">{money(dash.totals.spent)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </>
    );
  }

  if (embedded) {
    return <div className="max-w-3xl mx-auto p-4 sm:p-6">{body}</div>;
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-3xl mx-auto p-4 sm:p-6">
        {header}
        {body}
      </div>
    </div>
  );
};

export default UserAdsView;
