import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Bot, Coins, Film, Image, Megaphone, Send, Server, type LucideIcon } from 'lucide-react';
import { CustomAgentsListView } from '../components/custom-agents/CustomAgentsListView';
import { TgBotsListView } from '../components/tg-bot/TgBotsListView';
import { ProductsSection } from '../components/products/ProductsSection';
import { PendingProductActions } from '../components/products/PendingProductActions';
import ImageGenInterface from '../components/imagegen/ImageGenInterface';
import VideoInterface from '../components/video/VideoInterface';
import UserAdsView from '../components/ads/UserAdsView';
import { useAuth } from '../contexts/AuthContext';
import { formatNumber } from '../utils/formatters';
import { isUuid } from '../utils/uuid';
import { STUDIO_TABS, studioTab, type StudioTab } from '../utils/cabinetSections';

const TAB_ICONS: Record<StudioTab, LucideIcon> = {
  images: Image,
  video: Film,
  agents: Bot,
  bots: Send,
  products: Server,
  ads: Megaphone,
};

const StudioPage: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();

  // ПРОДУКТЫ ОТКРЫТЫ ВСЕМ (кусок 4б). Прежде тут стоял гейт по isAdmin, и он
  // снят ЦЕЛИКОМ — в обоих местах сразу: и в списке вкладок, и в разборе
  // параметра. Половина снятого гейта была бы хуже целого: вкладка в списке
  // при непринимающем разборе даёт кнопку, которая возвращает на ассистентов,
  // и это выглядит как поломка.
  //
  // Ограничивает теперь не право, а ПРЕДЕЛ ЧИСЛА ПРОДУКТОВ НА АККАУНТ, и стоит
  // он на сервере (LimitsService, 422 при заведении третьего). Прятать вкладку
  // ради того же незачем: список своих продуктов и кабинет аренды нужны как
  // раз тем, кто предел уже выбрал.
  // Вкладки, их порядок и разбор ?tab= — в utils/cabinetSections.ts
  // (studioTab): знак вплотную за адресом из ответа ассистента
  // («…?tab=bots）») не мешает, незнакомое значение — первая вкладка.
  const tab = studioTab(params.get('tab'));

  const rawAction = params.get('action');
  const actionId = isUuid(rawAction) ? rawAction : null;
  const closeAction = () => {
    const p = new URLSearchParams(params);
    p.delete('action');
    setParams(p, { replace: true });
  };

  // Карточка под списком ниже решила ожидающее действие (удаление доехало до
  // «готово», новый бот создан) — список продуктов этого не знает сам: у
  // ProductsSection нет способа перечитать себя снаружи (своего reload оно не
  // отдаёт — проверено), так что перечитывание — через remount по key.
  // Полный remount, а не точечный reloadList(): он же откатывает открытый
  // продукт обратно к списку, если решённое действие было про него.
  const [productsReloadKey, setProductsReloadKey] = useState(0);
  const onActionResolved = () => setProductsReloadKey((n) => n + 1);

  // Первая вкладка (Изображения) — голый /studio, остальные — ?tab=.
  const setTab = (next: StudioTab) => {
    const p = new URLSearchParams(params);
    if (next === STUDIO_TABS[0]) p.delete('tab');
    else p.set('tab', next);
    setParams(p, { replace: true });
  };

  const subtitles: Record<StudioTab, string> = {
    images: t('pages.studio.images_subtitle'),
    video: t('pages.studio.video_subtitle'),
    agents: t('pages.studio.agents_subtitle'),
    bots: t('pages.studio.bots_subtitle'),
    products: t('products.subtitle'),
    ads: t('ads.subtitle'),
  };
  // Баланс — на вкладках генераторов: он был в их шапке, а на телефоне
  // другого места, где его видно, нет.
  const isGenerator = tab === 'images' || tab === 'video';

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-4xl mx-auto px-4 pt-6">
        <div className="flex items-center justify-between gap-3 mb-1">
          <h1 className="text-2xl font-bold text-gray-900">{t('studio.title')}</h1>
          {isGenerator && user?.tokens !== undefined && (
            <div className="flex items-center gap-1.5 text-sm text-gray-600">
              <Coins className="w-4 h-4 text-forest-600" />
              <span className="font-medium">{formatNumber(user.tokens)}</span>
            </div>
          )}
        </div>
        <p className="text-sm text-gray-500 mb-4">{subtitles[tab]}</p>

        {/*
          На телефоне вкладки не влезали (с 16.12.2026 их пять; при 390 px «Продукты» обрезались,
          «Telegram-боты» ломались в две строки). На узком экране иконки скрыты,
          и вкладки помещаются целиком; прокрутка вбок — страховка для длинных
          языков и самых узких экранов.
          Серая линия — у внешнего блока, а прокрутка — у внутреннего, сдвинутого
          на 1px вниз: так подчёркивание активной вкладки ложится на линию и не
          обрезается краем прокрутки.
        */}
        <div className="border-b border-gray-200">
          <div
            className="-mb-px flex gap-1 overflow-x-auto scrollbar-hide"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            {STUDIO_TABS.map((k) => {
              const Icon = TAB_ICONS[k];
              return (
                <button
                  key={k}
                  onClick={() => setTab(k)}
                  className={`flex shrink-0 items-center gap-2 whitespace-nowrap px-3 sm:px-4 py-2.5 text-sm font-medium border-b-2 transition ${
                    tab === k
                      ? 'border-forest-600 text-forest-700'
                      : 'border-transparent text-gray-500 hover:text-forest-600'
                  }`}
                >
                  <Icon size={16} className="hidden sm:block" />
                  {t(`studio.tabs.${k}`)}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {tab === 'images' && <ImageGenInterface />}
      {tab === 'video' && <VideoInterface />}
      {tab === 'agents' && <CustomAgentsListView embedded />}
      {tab === 'bots' && <TgBotsListView embedded onOpenProducts={() => setTab('products')} />}
      {tab === 'products' && (
        <PendingProductActions focusId={actionId} onCloseFocus={closeAction} onResolved={onActionResolved} />
      )}
      {tab === 'products' && <ProductsSection key={productsReloadKey} embedded />}
      {tab === 'ads' && <UserAdsView embedded />}
    </div>
  );
};

export default StudioPage;
