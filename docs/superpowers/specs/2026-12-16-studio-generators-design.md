# Генераторы изображений и видео — вкладками Студии

Дата: 16.12.2026. Решение владельца: «нужно в Студию перенести Генератор
изображений и Видео»; порядок вкладок — генераторы первыми, по умолчанию
открываются Изображения.

## Что меняется для человека

- В меню больше нет пунктов «Генератор изображений» и «Видео». Меню:
  Чат · Нетворкинг · Студия · (Админка) · Профиль · Помощь.
- Студия — пять вкладок: **Изображения · Видео · Ассистенты · Telegram-боты ·
  Продукты**. Голый `/studio` открывает Изображения.
- Генераторы внутри Студии работают как прежде: режим «Картинка/Баннер»,
  история генераций, внутренние вкладки видео «Создать / Мои видео»,
  «Сделать видео» из картинки.
- Старые адреса продолжают работать: `/image-gen…` и `/video…` переадресуют во
  вкладку с сохранением параметров (ярлык виджета `?src=shortcut`, ссылки в
  истории чатов, закладки). `/my-agents` → `/studio?tab=agents`.

## Адреса

| Вкладка | Адрес |
|---|---|
| Изображения | `/studio` или `/studio?tab=images` |
| Видео | `/studio?tab=video` |
| Ассистенты | `/studio?tab=agents` |
| Telegram-боты | `/studio?tab=bots` |
| Продукты | `/studio?tab=products` |

Параметр разбирается через `paramWord` (как сейчас): мусор после значения
(«…?tab=video）») не ломает вкладку, незнакомое значение — вкладка по
умолчанию (Изображения).

Переадресация: `/image-gen?src=shortcut` → `/studio?tab=images&src=shortcut`,
`/video?mode=image2video&sourceImageUrl=…` → `/studio?tab=video&mode=…&sourceImageUrl=…`.
`tab` идёт первым; свой `tab` в старом адресе отбрасывается — вкладку задаёт
путь. Фрагмент (`#…`) сохраняется.

## Фронт (spirits_front)

1. **StudioPage** — пять вкладок в указанном порядке, иконки `Image`, `Film`
   (lucide) у новых. Подзаголовок по вкладке: новые ключи
   `pages.studio.images_subtitle`, `pages.studio.video_subtitle`. На вкладках
   генераторов справа от заголовка «Студия» — баланс токенов (как был в шапке
   генераторов: на телефоне другого места, где он виден, нет).
   `setTab('images')` удаляет `tab` из адреса, остальные — ставят.
2. **ImageGenInterface / VideoInterface живут только в Студии** (отдельные
   страницы удаляются), поэтому без пропа `embedded`: своя шапка (заголовок +
   баланс) и свой скролл-контейнер убираются совсем, ширина —
   `max-w-4xl mx-auto`, как у остальных вкладок. Модалки `fixed` — без
   изменений. Внутренние вкладки видео «Создать / Мои видео» становятся
   переключателем-«таблеткой», как «Картинка / Баннер» у картинок: две строки
   подчёркнутых вкладок подряд читались бы как одна навигация.
3. **VideoInterface стирает только свои параметры** (`mode`,
   `sourceImageUrl`), а не весь адрес: сейчас `setSearchParams({})` внутри
   Студии стёр бы `tab=video` и выкинул на Изображения.
4. **«Сделать видео»** (две кнопки в ImageGenInterface) →
   `/studio?tab=video&mode=image2video&sourceImageUrl=…`.
5. **App.tsx**: `/image-gen` и `/video` — компонент-переадресация
   `LegacyStudioRedirect` (по образцу `LegacyProfileRedirect`, путь считает
   чистая функция `legacyStudioPath(tab, search)` в `cabinetSections.ts`).
   `ImageGenPage`/`VideoPage` удаляются. `/my-agents` → `/studio?tab=agents`.
6. **Navigation**: пункты `/image-gen` и `/video` убраны, неиспользуемые
   иконки — из импорта.
7. **cabinetSections.ts**:
   - `SECTION_LINKS`: убрать `/image-gen`, `/video`; добавить
     `/studio?tab=images`, `/studio?tab=video`, `/studio?tab=agents`.
   - `deepSectionLink('/studio', …)` принимает `images|video|agents|bots|products`.
   - `CABINET_ROUTES` оставляет `image-gen` и `video`: старая ссылка из
     ответа ассистента открывается в той же вкладке и переадресуется.
8. **widgetClient**: ярлык → `/studio?tab=images&src=shortcut` (без лишнего
   прыжка через переадресацию).
9. **Помощь** (`HelpPage`): карточки инструкции → `/studio?tab=images`,
   `/studio?tab=video`. Тексты во всех 7 локалях: инструкция (пункты
   «Генерация картинок», «Генерация видео», «Студия») и FAQ («Как
   генерировать изображения?», «Как создать видео?», «Что такое «Студия»?» —
   пять вкладок вместо трёх) называют путь «Студия → Изображения/Видео».
10. **Локали** (ru, en, es, de, fr, pt, zh): `studio.tabs.images`,
    `studio.tabs.video`, `pages.studio.images_subtitle`,
    `pages.studio.video_subtitle`. `nav.image_gen` и `video.navTitle`
    остаются (их читают другие места), из меню они просто уходят.

## Бэк (spirits_back) — справка ассистентов

1. `section-links.ts`: `imageGen: '/studio?tab=images'`,
   `video: '/studio?tab=video'`, новый `studioAgents: '/studio?tab=agents'`.
   `studio: '/studio'` остаётся.
2. `label-keys.json`: `imageGen` → `studio.tabs.images`, `video` →
   `studio.tabs.video`; `node scripts/sync-kb-labels.mjs <фронт>` пересобирает
   `labels.generated.ts`.
3. Статьи: `images` и `video` — «Где: «Студия» → «Изображения»/«Видео»»;
   `studio-assistants` — ссылка `url('studioAgents')`; `chat` — «…или
   «Студия» → «Изображения» и «Видео»».
   Захардкоженные пути вне справки: промпт Маши (`chat.service.ts`, «раздел
   «Генератор изображений» или «Видео» в меню») и сообщение поддержки о
   перезапуске ролика (`support.service.ts`, «в разделе «Видео»»).
4. `platform-guide.ts` (блок «Что есть в Linkeon»): отдельная строка про
   генераторы уходит в строку Студии — Изображения и Видео со своими адресами,
   Ассистенты — со своим `(…?tab=agents)`.
5. Общая таблица «АДРЕСА РАЗДЕЛОВ» — в `section-links.spec.ts` бэка и
   `cabinetSections.test.ts` фронта, одинаковая:

```
'/chat', '/help', '/profile', …карточки профиля…, '/profile?settings=1',
'/search', '/studio', '/studio?tab=agents', '/studio?tab=bots',
'/studio?tab=images', '/studio?tab=products', '/studio?tab=video', '/support'
```

`ARTICLE_LINKS`: `studio-assistants: ['studioAgents']`.

## Порядок выката

Фронт и бэк катятся одним `deploy.sh`. Порядок не критичен: старые адреса
переадресуют, а новые ссылки бэка до выката фронта открыли бы Студию на
вкладке по умолчанию — неприятно, но не сломано.

## Известное, не входит

- Flutter-приложение из стора: своё меню (Изображения, Видео в боковой
  панели), а справка по-прежнему называет пути подписями веба — так уже было
  со «Студия → Ассистенты». Не меняется.
- Старые ответы ассистентов со ссылкой `/studio` (было — Ассистенты) теперь
  откроют Изображения.

## Тесты (сначала красные)

- StudioPage: порядок пяти вкладок; голый адрес — Изображения;
  `?tab=video|agents|bots|products` — своё; мусор и незнакомое — Изображения;
  баланс только на вкладках генераторов. Заглушки генераторов — как у
  соседей.
- VideoInterface: prefill читается, после монтирования из адреса уходят только
  `mode` и `sourceImageUrl`, `tab=video` остаётся; своей шапки и баланса нет.
- ImageGenInterface: своей шапки и баланса нет; «Сделать видео» ведёт на
  `/studio?tab=video&mode=image2video&sourceImageUrl=…`.
- `legacyStudioPath` + `LegacyStudioRedirect`: параметры сохраняются, `tab`
  перекрывается; App.tsx ведёт оба старых адреса через неё.
- Navigation: нет `/image-gen` и `/video`, Студия есть.
- cabinetSections: общая таблица, `deepSectionLink` для новых вкладок.
- helpContent: живые маршруты — новые адреса.
- Бэк: section-links.spec, platform-guide.spec, тексты статей.
