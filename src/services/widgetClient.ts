import i18n from '../i18n';
import { apiClient } from './apiClient';
import { tokenManager } from '../utils/tokenManager';

const BACKEND = import.meta.env.VITE_BACKEND_URL || '';

// Мост к нативному домашнему виджету [Натив 4]. Всё через глобальный
// Capacitor-мост — на вебе window.Capacitor отсутствует, все функции no-op.
function wb(): any {
  return (window as any).Capacitor?.Plugins?.WidgetBridge || null;
}

export function hasWidgetBridge(): boolean {
  return !!wb();
}

// Тянем контент виджета с бэка и кладём в нативное хранилище (SharedPreferences).
// Токен остаётся в приложении; виджет только рисует сохранённое.
export async function refreshWidget(): Promise<void> {
  const bridge = wb();
  if (!bridge) return;

  // Токен в нативное хранилище (SharedPreferences) плумим ВСЕГДА и ПЕРВЫМ — до и НЕЗАВИСИМО от
  // content-фетча ниже. Лаунчер выводит loggedIn из наличия accessToken в prefs; раньше запись
  // токена жила ПОСЛЕ `if (!r.ok) return`, поэтому любой сбой /webhook/app-widget/content
  // (офлайн, OEM-троттлинг WebView, 5xx) оставлял лаунчер БЕЗ токена → экран «Вход», хотя веб-сессия
  // жива и чат работает (owner 2026-08-31, Vivo). update() только с auth-полями безопасен: нативный
  // WidgetBridgePlugin пишет токены + пинает WidgetRefreshWorker, контент виджета не трогает.
  try {
    const access = tokenManager.getAccessToken() || '';
    if (access) {
      await bridge.update({
        accessToken: access,
        refreshToken: tokenManager.getRefreshToken() || '',
        backendUrl: BACKEND,
      });
    }
  } catch { /* мост недоступен — тихо */ }

  try {
    const r = await apiClient.get('/webhook/app-widget/content');
    if (!r.ok) return;
    const d = await r.json();
    await bridge.update({
      assistantName: d.assistantName || '',
      assistantId: d.assistantId || '',
      avatarUrl: d.avatarUrl || '',
      contextLine: d.contextLine || '',
      energyLine: d.energyLine || '',
      hasEnergy: !!d.hasEnergy,
      // Токены + бэкенд — чтобы фоновый WorkManager обновлял виджет при закрытом
      // приложении (сам рефрешит access по refresh при 401). Хранятся в app-private prefs.
      accessToken: tokenManager.getAccessToken() || '',
      refreshToken: tokenManager.getRefreshToken() || '',
      backendUrl: BACKEND,
    });

    // Динамические персональные ярлыки (долгий тап по иконке) [Натив 5]:
    // «Продолжить с <последним>», недавний ассистент, Картинка, Голос.
    if (bridge.setShortcuts) {
      const items: Array<{ id: string; shortLabel: string; longLabel: string; path: string }> = [];
      items.push({
        id: 'resume',
        shortLabel: i18n.t('widget.resume'),
        longLabel: d.assistantName
          ? i18n.t('widget.resume_with', { name: d.assistantName })
          : i18n.t('widget.resume'),
        path: '/chat?resume=1&src=shortcut',
      });
      // Недавний ассистент, отличный от последнего (последний уже покрыт «Продолжить»).
      const recents = (d.recentAssistants || []).filter(
        (a: any) => String(a.id) !== String(d.assistantId),
      );
      if (recents[0]) {
        items.push({
          id: 'a' + recents[0].id,
          shortLabel: recents[0].name,
          longLabel: i18n.t('widget.open_named', { name: recents[0].name }),
          path: `/chat?assistant=${encodeURIComponent(recents[0].id)}&src=shortcut`,
        });
      }
      items.push({ id: 'image', shortLabel: i18n.t('widget.image'), longLabel: i18n.t('widget.image_long'), path: '/studio?tab=images&src=shortcut' });
      items.push({ id: 'voice', shortLabel: i18n.t('widget.voice'), longLabel: i18n.t('widget.voice_long'), path: '/chat?voice=1&resume=1&src=shortcut' });
      try {
        await bridge.setShortcuts({ items: items.slice(0, 4) });
      } catch { /* ignore */ }
    }
  } catch {
    /* сеть/мост недоступны — тихо игнорируем */
  }
}

// Навигация по deep-link из виджета: cold start (consumeLaunchTarget) + warm
// (событие widgetOpen). onNavigate вызывает роутер приложения.
export async function initWidgetNavigation(onNavigate: (path: string) => void): Promise<void> {
  const bridge = wb();
  if (!bridge) return;
  try {
    const res = await bridge.consumeLaunchTarget();
    if (res && res.path) onNavigate(res.path);
    bridge.addListener('widgetOpen', (ev: any) => {
      if (ev && ev.path) onNavigate(ev.path);
    });
  } catch {
    /* ignore */
  }
}

// Deep-link из лаунчера Линкеона [Фаза 1]: linkeon://chat?voice=1 / ?say=...
// Открывает приложение (отдельный APK io.linkeon.launcher шлёт этот intent) →
// Capacitor App-plugin отдаёт URL в appUrlOpen → навигируем роутером в /chat с query.
// На вебе window.Capacitor отсутствует → no-op.
export function initDeepLinks(onNavigate: (path: string) => void): void {
  const app = (window as any).Capacitor?.Plugins?.App;
  if (!app?.addListener) return;
  const handle = (url: string) => {
    if (!url || url.indexOf('linkeon://') !== 0) return;
    const m = url.match(/^linkeon:\/\/([^?]*)(\?.*)?$/i);
    if (!m) return;
    const host = (m[1] || 'chat').replace(/^\/+/, '');
    // Онбординг лаунчера [2026-08-27]: лаунчер прислал linkeon://login на шаге входа. Показываем
    // логин (при !auth приложение и так рендерит OnboardingPage) и запоминаем, что нужно вернуться
    // в мастер лаунчера сразу после успешного входа (App.tsx следит за auth → openLauncherOnboarding).
    if (host === 'login') {
      try { sessionStorage.setItem('return_to_onboarding', '1'); } catch {}
      onNavigate('/');
      return;
    }
    onNavigate('/' + host + (m[2] || ''));
  };
  // cold start: приложение открыли по linkeon:// из закрытого состояния
  try { app.getLaunchUrl?.().then((r: any) => { if (r && r.url) handle(r.url); }).catch(() => {}); } catch {}
  // warm: пришёл новый intent
  app.addListener('appUrlOpen', (ev: any) => { if (ev && ev.url) handle(ev.url); });
}

// Онбординг лаунчера [2026-08-27]: вернуть человека в мастер лаунчера после входа в компаньоне.
// Нативный плагин шлёт VIEW linkeon://onboarding (кастомную схему WebView надёжно не откроет).
// На вебе/без плагина — no-op. Возвращает true, если вызов ушёл в натив.
export async function openLauncherOnboarding(): Promise<boolean> {
  const wb = (window as any).Capacitor?.Plugins?.WidgetBridge;
  if (!wb?.openLauncherOnboarding) return false;
  try { await wb.openLauncherOnboarding(); return true; } catch { return false; }
}

// Подписка на возврат приложения на передний план (обновляем виджет свежими данными).
export function onAppResume(cb: () => void): void {
  const app = (window as any).Capacitor?.Plugins?.App;
  if (!app?.addListener) return;
  app.addListener('appStateChange', (state: any) => {
    if (state && state.isActive) cb();
  });
}
