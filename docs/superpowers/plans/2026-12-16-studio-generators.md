# Генераторы — вкладками Студии: план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** «Генератор изображений» и «Видео» уходят из меню и становятся первыми вкладками Студии (Изображения · Видео · Ассистенты · Telegram-боты · Продукты); старые адреса переадресуют, справка ассистентов ведёт на новые.

**Architecture:** Вкладки Студии — через `?tab=` (как сейчас `bots`/`products`), список и разбор вкладок — в `utils/cabinetSections.ts` (`STUDIO_TABS`, `studioTab`), там же `legacyStudioPath` для переадресаций. Генераторы теряют свою шапку и скролл и рисуются внутри `StudioPage`. На бэке — адреса разделов, подписи и тексты справки/промптов.

**Tech Stack:** React 18 + TS + Vite, react-router v6, i18next (7 локалей), vitest (jsdom, свой стенд `src/test/dom.tsx`); бэк — NestJS, jest.

**Спецификация:** `docs/superpowers/specs/2026-12-16-studio-generators-design.md` (в этом воркдереве).

**Где работать:**
- Фронт: `/Users/dmitry/Downloads/spirits_front/.worktrees/studio-generators` (ветка `feat/studio-generators` от `origin/main` `fc708e6`). Копию плана в основном чекауте не использовать.
- Бэк: `/Users/dmitry/Downloads/spirits_back/.worktrees/studio-generators` (ветка `feat/studio-generators` от `origin/main` `e5e74dfe`).
- Общие чекауты `~/Downloads/spirits_front` и `~/Downloads/spirits_back` не трогать: там чужая работа.

**Прогоны:**
- Точечный тест фронта на маке (только Node 22 — Node 26 ломает jsdom):
  `PATH=$HOME/.nvm/versions/node/v22.19.0/bin:$PATH ./node_modules/.bin/vitest run <файл>` из воркдерева фронта (`node_modules` — симлинк на основной чекаут, зависимости совпадают с `origin/main`).
- Всё остальное (полный vitest, tsc, сборка, jest бэка) — на ноде `dv@85.192.61.231`, Задачи 8 и 11.
- Коммитить поимённо (`git add <файлы>`), не `-A`. Перед каждым коммитом — `git branch --show-current` = `feat/studio-generators`.

---

## Карта файлов

**Фронт**
| Файл | Что |
|---|---|
| `src/i18n/locales/{ru,en,es,de,fr,pt,zh}.json` | ключи вкладок/подзаголовков, тексты «Помощи» |
| `src/utils/cabinetSections.ts` (+ `.test.ts`) | `STUDIO_TABS`, `studioTab`, `legacyStudioPath`, `SECTION_LINKS`, `deepSectionLink` |
| `src/components/LegacyStudioRedirect.tsx` (+ `.test.tsx`) | новый: переадресация `/image-gen`, `/video` |
| `src/App.tsx` | маршруты; `/my-agents` |
| `src/pages/ImageGenPage.tsx`, `src/pages/VideoPage.tsx` | удалить |
| `src/components/video/VideoInterface.tsx` (+ `.test.tsx` новый) | без шапки/скролла, свои параметры, «таблетка» |
| `src/components/imagegen/ImageGenInterface.tsx` (+ `.test.tsx` новый) | без шапки/скролла, «Сделать видео» → Студия |
| `src/pages/StudioPage.tsx` (+ `.test.tsx`) | пять вкладок, баланс |
| `src/components/layout/Navigation.tsx` (+ `navigationItems.test.ts` новый) | без двух пунктов |
| `src/pages/HelpPage.tsx`, `src/pages/helpContent.test.ts` | маршруты карточек |
| `src/services/widgetClient.ts` | ярлык виджета |

**Бэк**
| Файл | Что |
|---|---|
| `src/platform-kb/section-links.ts` (+ `.spec.ts`) | адреса `imageGen`, `video`, новый `studioAgents` |
| `src/platform-kb/label-keys.json`, `labels.generated.ts` | подписи `imageGen`/`video` из `studio.tabs.*` |
| `src/platform-kb/articles/{images,video,chat,studio-assistants}.ts` | пути «Студия → …» |
| `src/platform-kb/studio-generators-help.spec.ts` | новый: тексты справки |
| `src/chat/platform-guide.ts` (+ `.spec.ts`) | строка Студии в «Что есть в Linkeon» |
| `src/chat/chat.service.ts` (+ `chat.service.masha-prompt.spec.ts`) | промпт Маши |
| `src/support/support.service.ts` | сообщение о перезапуске ролика |

---

### Task 1: Локали — вкладки, подзаголовки, тексты «Помощи»

**Files:**
- Modify: `src/i18n/locales/{ru,en,es,de,fr,pt,zh}.json`
- Test: `src/pages/helpContent.test.ts`

- [ ] **Step 1: Красный тест** — в `src/pages/helpContent.test.ts`, в конец `describe('«Помощь»: содержание', …)`:

```ts
  // Генераторы переехали вкладками в Студию (16.12.2026): «Помощь» ведёт туда,
  // а не в пункт меню, которого больше нет.
  it.each(Object.keys(LOCALES))('%s: генераторы — вкладки Студии, а не разделы меню', (lang) => {
    const j = LOCALES[lang];
    const text = helpText(j);
    for (const label of [j.studio.tabs.images, j.studio.tabs.video]) expect(text, label).toContain(label);
    expect(text).not.toContain(j.nav.image_gen);
  });
```

- [ ] **Step 2: Убедиться, что красный**

Run: `PATH=$HOME/.nvm/versions/node/v22.19.0/bin:$PATH ./node_modules/.bin/vitest run src/pages/helpContent.test.ts`
Expected: FAIL в 7 новых случаях (`studio.tabs.images` нет — `toContain(undefined)`).

- [ ] **Step 3: Скрипт правки локалей** — записать в `/private/tmp/claude-501/-Users-dmitry-Downloads-spirits-front/6b6b3e3e-0388-4941-b035-6c16184eef70/scratchpad/locales-studio.mjs` (не в репозиторий):

```js
import fs from 'node:fs';

// Замены по подстроке: старой нет — отказ, а не тихий пропуск.
const L = {
  ru: {
    tabs: ['Изображения', 'Видео'],
    sub: ['Картинки и баннеры по описанию', 'Ролики со звуком — по описанию или по фото'],
    g6: ['Раздел «Генератор изображений» или в чате', '«Студия» → «Изображения» или в чате'],
    g7: ['Раздел Видео.', '«Студия» → «Видео».'],
    g8: ['Свои ассистенты, Telegram-боты', 'Генераторы изображений и видео, свои ассистенты, Telegram-боты'],
    f10: ['• В разделе «Генератор изображений» — введите', '• В «Студия» → «Изображения» — введите'],
    f11: ['Раздел Видео. Ролики делает', '«Студия» → «Видео». Ролики делает'],
    f16: ['В разделе «Студия» три вкладки:\n\n• «Ассистенты»', 'В разделе «Студия» пять вкладок:\n\n• «Изображения» — картинки и баннеры по описанию; готовые можно доработать, объединить или оживить в видео.\n• «Видео» — ролики со звуком по описанию или по фото человека.\n• «Ассистенты»'],
  },
  en: {
    tabs: ['Images', 'Video'],
    sub: ['Images and banners from a description', 'Clips with sound — from a description or a photo'],
    g6: ['The «Image generator» section, or just ask in the chat', '«Studio» → «Images», or just ask in the chat'],
    g7: ['Video section.', '«Studio» → «Video».'],
    g8: ['Your own assistants, Telegram bots', 'Image and video generators, your own assistants, Telegram bots'],
    f10: ['• In the «Image generator» section — enter', '• In «Studio» → «Images» — enter'],
    f11: ['Video section. Clips are made', '«Studio» → «Video». Clips are made'],
    f16: ['«Studio» has three tabs:\n\n• «Assistants»', '«Studio» has five tabs:\n\n• «Images» — images and banners from a description; finished ones can be edited, combined or turned into a video.\n• «Video» — clips with sound from a description or from photos of a person.\n• «Assistants»'],
  },
  es: {
    tabs: ['Imágenes', 'Vídeo'],
    sub: ['Imágenes y banners a partir de una descripción', 'Clips con sonido: a partir de una descripción o de una foto'],
    g6: ['La sección «Generador de imágenes» o directamente en el chat', '«Estudio» → «Imágenes» o directamente en el chat'],
    g7: ['Sección Vídeo.', '«Estudio» → «Vídeo».'],
    g8: ['Tus propios asistentes, bots', 'Generadores de imágenes y vídeo, tus propios asistentes, bots'],
    f10: ['• En la sección «Generador de imágenes»: escribe', '• En «Estudio» → «Imágenes»: escribe'],
    f11: ['Sección Vídeo. Los clips', '«Estudio» → «Vídeo». Los clips'],
    f16: ['«Estudio» tiene tres pestañas:\n\n• «Asistentes»', '«Estudio» tiene cinco pestañas:\n\n• «Imágenes»: imágenes y banners a partir de una descripción; las terminadas se pueden editar, combinar o convertir en vídeo.\n• «Vídeo»: clips con sonido a partir de una descripción o de fotos de una persona.\n• «Asistentes»'],
  },
  de: {
    tabs: ['Bilder', 'Video'],
    sub: ['Bilder und Banner nach Beschreibung', 'Clips mit Ton – nach Beschreibung oder Foto'],
    g6: ['Im Bereich „Bildgenerator“ oder direkt im Chat', '„Studio“ → „Bilder“ oder direkt im Chat'],
    g7: ['Bereich Video.', '„Studio“ → „Video“.'],
    g8: ['Eigene Assistenten, Telegram-Bots', 'Bild- und Videogeneratoren, eigene Assistenten, Telegram-Bots'],
    f10: ['• Im Bereich „Bildgenerator“ – gib', '• In „Studio“ → „Bilder“ – gib'],
    f11: ['Bereich Video. Die Clips', '„Studio“ → „Video“. Die Clips'],
    f16: ['„Studio“ hat drei Tabs:\n\n• „Assistenten“', '„Studio“ hat fünf Tabs:\n\n• „Bilder“ – Bilder und Banner nach Beschreibung; fertige kannst du bearbeiten, kombinieren oder in ein Video verwandeln.\n• „Video“ – Clips mit Ton nach Beschreibung oder nach Fotos einer Person.\n• „Assistenten“'],
  },
  fr: {
    tabs: ['Images', 'Vidéo'],
    sub: ["Images et bannières à partir d'une description", "Clips avec le son, à partir d'une description ou d'une photo"],
    g6: ["La section « Générateur d'images » ou directement dans le chat", '« Studio » → « Images » ou directement dans le chat'],
    g7: ['Section Vidéo.', '« Studio » → « Vidéo ».'],
    g8: ['Tes propres assistants, des bots', "Des générateurs d'images et de vidéos, tes propres assistants, des bots"],
    f10: ["• Dans la section « Générateur d'images » : saisis", '• Dans « Studio » → « Images » : saisis'],
    f11: ['Section Vidéo. Les clips', '« Studio » → « Vidéo ». Les clips'],
    f16: ['« Studio » a trois onglets :\n\n• « Assistants »', "« Studio » a cinq onglets :\n\n• « Images » : images et bannières à partir d'une description ; tu peux retoucher, combiner ou transformer en vidéo celles qui sont prêtes.\n• « Vidéo » : clips avec le son à partir d'une description ou de photos d'une personne.\n• « Assistants »"],
  },
  // pt — европейский португальский, формальное третье лицо (как соседние строки).
  pt: {
    tabs: ['Imagens', 'Vídeo'],
    sub: ['Imagens e banners a partir de uma descrição', 'Clipes com som — a partir de uma descrição ou de uma fotografia'],
    g6: ['A secção «Gerador de imagens» ou diretamente no chat', '«Estúdio» → «Imagens» ou diretamente no chat'],
    g7: ['Secção Vídeo.', '«Estúdio» → «Vídeo».'],
    g8: ['Assistentes próprios, bots', 'Geradores de imagens e vídeo, assistentes próprios, bots'],
    f10: ['• Na secção «Gerador de imagens» — escreva', '• Em «Estúdio» → «Imagens» — escreva'],
    f11: ['Secção Vídeo. Os clipes', '«Estúdio» → «Vídeo». Os clipes'],
    f16: ['O «Estúdio» tem três separadores:\n\n• «Assistentes»', 'O «Estúdio» tem cinco separadores:\n\n• «Imagens» — imagens e banners a partir de uma descrição; as que estão prontas podem ser editadas, combinadas ou transformadas em vídeo.\n• «Vídeo» — clipes com som a partir de uma descrição ou de fotografias de uma pessoa.\n• «Assistentes»'],
  },
  zh: {
    tabs: ['图片', '视频'],
    sub: ['根据描述生成图片和横幅', '带声音的视频——根据描述或照片生成'],
    g6: ['进入「图片生成器」，或直接在聊天中说', '进入「工作室」→「图片」，或直接在聊天中说'],
    g7: ['在「视频」板块。', '在「工作室」→「视频」。'],
    g8: ['创建你自己的助手、', '生成图片和视频、创建你自己的助手、'],
    f10: ['• 在「图片生成器」中——输入描述', '• 在「工作室」→「图片」中——输入描述'],
    f11: ['在「视频」板块，视频由', '在「工作室」→「视频」中，视频由'],
    f16: ['「工作室」有三个标签页：\n\n• 「助手」', '「工作室」有五个标签页：\n\n• 「图片」——根据描述生成图片和横幅；生成的图片可以修改、合并，或制作成视频。\n• 「视频」——根据描述或人物照片生成带声音的视频。\n• 「助手」'],
  },
};

const swap = (lang, obj, key, [from, to], where) => {
  if (!obj[key].includes(from)) throw new Error(`${lang} ${where}: нет «${from}»`);
  obj[key] = obj[key].replace(from, to);
};

for (const [lang, d] of Object.entries(L)) {
  const p = `src/i18n/locales/${lang}.json`;
  const j = JSON.parse(fs.readFileSync(p, 'utf8'));
  // Новые вкладки — первыми и в ключах: порядок как на экране.
  j.studio.tabs = { images: d.tabs[0], video: d.tabs[1], ...j.studio.tabs };
  j.pages.studio.images_subtitle = d.sub[0];
  j.pages.studio.video_subtitle = d.sub[1];
  swap(lang, j.help.guides[6], 'desc', d.g6, 'guides[6]');
  swap(lang, j.help.guides[7], 'desc', d.g7, 'guides[7]');
  swap(lang, j.help.guides[8], 'desc', d.g8, 'guides[8]');
  swap(lang, j.help.faq[10], 'a', d.f10, 'faq[10]');
  swap(lang, j.help.faq[11], 'a', d.f11, 'faq[11]');
  swap(lang, j.help.faq[16], 'a', d.f16, 'faq[16]');
  fs.writeFileSync(p, JSON.stringify(j, null, 2) + '\n');
  console.log('ok', lang);
}
```

Run (из воркдерева фронта): `node /private/tmp/claude-501/-Users-dmitry-Downloads-spirits-front/6b6b3e3e-0388-4941-b035-6c16184eef70/scratchpad/locales-studio.mjs`
Expected: семь строк `ok <lang>`. Отказ «нет «…»» — сверить подстроку с файлом (байты, а не глаз), поправить скрипт, `git checkout -- src/i18n/locales` и повторить.

- [ ] **Step 4: Зелёный + проверки локалей**

Run: `PATH=$HOME/.nvm/versions/node/v22.19.0/bin:$PATH ./node_modules/.bin/vitest run src/pages/helpContent.test.ts src/i18n && node scripts/check-locales.mjs && git diff --stat`
Expected: PASS; `check-locales` зелёный; дифф — только 7 локалей (по ~10 строк в каждой, без перестановки чужих ключей).

- [ ] **Step 5: Коммит**

```bash
git add src/i18n/locales/*.json src/pages/helpContent.test.ts
git commit -m "feat(i18n): вкладки «Изображения» и «Видео» Студии; «Помощь» ведёт в Студию

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>"
```

---

### Task 2: cabinetSections — вкладки Студии, адреса, переадресация

**Files:**
- Modify: `src/utils/cabinetSections.ts` (блок `SECTION_LINKS` ~стр. 95, `deepSectionLink` ~стр. 120, после `legacyProfilePath`)
- Test: `src/utils/cabinetSections.test.ts`

- [ ] **Step 1: Красные тесты.**

1a. Общая таблица (`// <<< АДРЕСА РАЗДЕЛОВ` … `// >>>`) — заменить массив целиком:

```ts
const SECTION_TABLE = [
  '/chat',
  '/help',
  '/profile',
  '/profile?open=calendars',
  '/profile?open=logins',
  '/profile?open=notifications',
  '/profile?open=partners',
  '/profile?open=reminders',
  '/profile?open=talerid',
  '/profile?open=telegram',
  '/profile?open=voices',
  '/profile?open=zoom',
  '/profile?settings=1',
  '/search',
  '/studio',
  '/studio?tab=agents',
  '/studio?tab=bots',
  '/studio?tab=images',
  '/studio?tab=products',
  '/studio?tab=video',
  '/support',
];
```

1b. В `it('чужие разделы и вкладки — null', …)` строку `expect(deepSectionLink('/studio', '?tab=agents')).toBeNull();` заменить на `expect(deepSectionLink('/studio', '?tab=other')).toBeNull();` (у ассистентов теперь свой адрес).

1c. В импорт добавить `STUDIO_TABS, legacyStudioPath, studioTab,` (по алфавиту в списке), в конец файла:

```ts
describe('studioTab — вкладка Студии по ?tab=', () => {
  it('порядок: генераторы первыми, первая — без параметра', () => {
    expect([...STUDIO_TABS]).toEqual(['images', 'video', 'agents', 'bots', 'products']);
  });

  it.each([
    [null, 'images'],
    ['', 'images'],
    ['images', 'images'],
    ['video', 'video'],
    ['agents', 'agents'],
    ['bots', 'bots'],
    ['products', 'products'],
    ['video）', 'video'],
    ['videox', 'images'],
    ['чего-то-нет', 'images'],
  ])('%s → %s', (value, tab) => {
    expect(studioTab(value)).toBe(tab);
  });
});

describe('deepSectionLink — вкладки Студии', () => {
  it.each(['images', 'video', 'agents', 'bots', 'products'])('?tab=%s запоминается входом', (tab) => {
    expect(deepSectionLink('/studio', `?tab=${tab}&utm=1`)).toBe(`/studio?tab=${tab}`);
  });
});

describe('legacyStudioPath — прежние /image-gen и /video', () => {
  it.each([
    ['images', '', '/studio?tab=images'],
    ['images', '?src=shortcut', '/studio?tab=images&src=shortcut'],
    [
      'video',
      '?mode=image2video&sourceImageUrl=%2Fstatic%2Fa.png',
      '/studio?tab=video&mode=image2video&sourceImageUrl=%2Fstatic%2Fa.png',
    ],
    ['video', '?tab=bots&x=1', '/studio?tab=video&x=1'],
  ] as const)('%s %s → %s', (tab, search, to) => {
    expect(legacyStudioPath(tab, search)).toBe(to);
  });
});
```

- [ ] **Step 2: Красный**

Run: `PATH=$HOME/.nvm/versions/node/v22.19.0/bin:$PATH ./node_modules/.bin/vitest run src/utils/cabinetSections.test.ts`
Expected: FAIL — `STUDIO_TABS`/`studioTab`/`legacyStudioPath` не экспортируются, таблица расходится.

- [ ] **Step 3: Реализация** в `src/utils/cabinetSections.ts`.

3a. Перед `export const SECTION_LINKS` вставить:

```ts
/**
 * Вкладки Студии по порядку на экране. Первая открывается на голом /studio;
 * генераторы — первыми (решение владельца 16.12.2026: перенесены из меню).
 */
export const STUDIO_TABS = ['images', 'video', 'agents', 'bots', 'products'] as const;
export type StudioTab = (typeof STUDIO_TABS)[number];

const isStudioTab = (word: string | null): word is StudioTab =>
  word !== null && (STUDIO_TABS as readonly string[]).includes(word);

/**
 * Вкладка Студии по значению ?tab=. Знак вплотную за адресом из ответа
 * ассистента («…?tab=video）») не мешает (paramWord); пустое и незнакомое —
 * первая вкладка.
 */
export function studioTab(value: string | null): StudioTab {
  const word = paramWord(value);
  return isStudioTab(word) ? word : STUDIO_TABS[0];
}
```

3b. В `SECTION_LINKS` строки `'/image-gen',`, `'/video',`, `'/studio',`, `'/studio?tab=bots',`, `'/studio?tab=products',` заменить на:

```ts
  '/studio',
  ...STUDIO_TABS.map((tab) => `/studio?tab=${tab}`),
```

3c. В `deepSectionLink` ветку `/studio` заменить на:

```ts
  if (pathname === '/studio') {
    const tab = paramWord(q.get('tab'));
    if (isStudioTab(tab)) link = `/studio?tab=${tab}`;
  } else if (pathname === '/profile') {
```

3d. После `legacyProfilePath` добавить:

```ts
/**
 * Куда ведут прежние адреса генераторов /image-gen и /video: во вкладку
 * Студии с параметрами — их несут ярлык виджета (?src=shortcut), закладки и
 * «Сделать видео» (?mode=image2video&sourceImageUrl=…). Вкладку задаёт путь,
 * свой tab старого адреса не в счёт; tab — первым.
 */
export function legacyStudioPath(tab: 'images' | 'video', search: string): string {
  const q = new URLSearchParams(search);
  q.delete('tab');
  const rest = q.toString();
  return `/studio?tab=${tab}${rest ? `&${rest}` : ''}`;
}
```

`CABINET_ROUTES` не трогать: `image-gen` и `video` там остаются — старая ссылка из ответа ассистента открывается в той же вкладке и переадресуется.

- [ ] **Step 4: Зелёный**

Run: `PATH=$HOME/.nvm/versions/node/v22.19.0/bin:$PATH ./node_modules/.bin/vitest run src/utils/cabinetSections.test.ts src/components/PendingDestinationRedirect.test.tsx src/components/onboarding src/pages/OnboardingPage.intent.test.tsx`
Expected: PASS.

- [ ] **Step 5: Коммит**

```bash
git add src/utils/cabinetSections.ts src/utils/cabinetSections.test.ts
git commit -m "feat(studio): вкладки Студии и адреса генераторов в cabinetSections

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>"
```

---

### Task 3: Переадресация старых адресов, маршруты App.tsx

**Files:**
- Create: `src/components/LegacyStudioRedirect.tsx`, `src/components/LegacyStudioRedirect.test.tsx`
- Modify: `src/App.tsx` (стр. 13, 34–35, 262, 269–270)
- Delete: `src/pages/ImageGenPage.tsx`, `src/pages/VideoPage.tsx`

- [ ] **Step 1: Красный тест** `src/components/LegacyStudioRedirect.test.tsx`:

```tsx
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
```

- [ ] **Step 2: Красный**

Run: `PATH=$HOME/.nvm/versions/node/v22.19.0/bin:$PATH ./node_modules/.bin/vitest run src/components/LegacyStudioRedirect.test.tsx`
Expected: FAIL — модуля `./LegacyStudioRedirect` нет.

- [ ] **Step 3: Реализация.**

3a. `src/components/LegacyStudioRedirect.tsx`:

```tsx
import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { legacyStudioPath } from '../utils/cabinetSections';

/**
 * Прежние адреса генераторов /image-gen и /video — во вкладку Студии
 * (utils/cabinetSections.ts, legacyStudioPath) с параметрами и фрагментом.
 */
const LegacyStudioRedirect: React.FC<{ tab: 'images' | 'video' }> = ({ tab }) => {
  const { search, hash } = useLocation();
  return <Navigate to={legacyStudioPath(tab, search) + hash} replace />;
};

export default LegacyStudioRedirect;
```

3b. `src/App.tsx`:
- после строки 13 (`import LegacyProfileRedirect …`) добавить
  `import LegacyStudioRedirect from './components/LegacyStudioRedirect'; // eager: как и LegacyProfileRedirect — две строки`
- удалить строки `const ImageGenPage = lazy(...)` и `const VideoPage = lazy(...)`;
- `<Route path="/my-agents" element={<Navigate to="/studio" replace />} />` → `<Route path="/my-agents" element={<Navigate to="/studio?tab=agents" replace />} />`;
- `<Route path="/image-gen" element={<ImageGenPage />} />` → `<Route path="/image-gen" element={<LegacyStudioRedirect tab="images" />} />`;
- `<Route path="/video" element={<VideoPage />} />` → `<Route path="/video" element={<LegacyStudioRedirect tab="video" />} />`.

3c. `git rm src/pages/ImageGenPage.tsx src/pages/VideoPage.tsx`; проверить `grep -rn "ImageGenPage\|VideoPage" src` — пусто.

- [ ] **Step 4: Зелёный**

Run: `PATH=$HOME/.nvm/versions/node/v22.19.0/bin:$PATH ./node_modules/.bin/vitest run src/components/LegacyStudioRedirect.test.tsx src/components/LegacyProfileRedirect.test.tsx`
Expected: PASS.

- [ ] **Step 5: Коммит**

```bash
git add src/components/LegacyStudioRedirect.tsx src/components/LegacyStudioRedirect.test.tsx src/App.tsx
git commit -m "feat(studio): /image-gen и /video переадресуют во вкладки Студии

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>"
```
(удаление страниц уже в индексе после `git rm`.)

---

### Task 4: VideoInterface — вкладка Студии

**Files:**
- Modify: `src/components/video/VideoInterface.tsx`
- Create: `src/components/video/VideoInterface.test.tsx`

- [ ] **Step 1: Красный тест** `src/components/video/VideoInterface.test.tsx`:

```tsx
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
```

- [ ] **Step 2: Красный**

Run: `PATH=$HOME/.nvm/versions/node/v22.19.0/bin:$PATH ./node_modules/.bin/vitest run src/components/video/VideoInterface.test.tsx`
Expected: FAIL в 1-м (адрес очищен целиком: `at:/studio`) и 3-м (шапка с `video.pageTitle` и `N12345`).

- [ ] **Step 3: Реализация** в `src/components/video/VideoInterface.tsx`:

3a. Импорты: убрать `Film, Coins` (строка lucide целиком), `useAuth`, `formatNumber`; добавить `import { clsx } from 'clsx';`. Убрать `const { user } = useAuth();`.

3b. Комментарий над prefill: `(приход с /image-gen «Сделать видео»)` → `(приход со вкладки «Изображения» по «Сделать видео»)`.

3c. Эффект очистки заменить:

```tsx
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
```

3d. Весь `return (...)` заменить:

```tsx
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
```

- [ ] **Step 4: Зелёный**

Run: `PATH=$HOME/.nvm/versions/node/v22.19.0/bin:$PATH ./node_modules/.bin/vitest run src/components/video`
Expected: PASS (включая `VideoJobCard.test.tsx`, `videoPricing.test.ts`).

- [ ] **Step 5: Коммит**

```bash
git add src/components/video/VideoInterface.tsx src/components/video/VideoInterface.test.tsx
git commit -m "feat(studio): видео — вкладка Студии; стирать только свои параметры адреса

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>"
```

---

### Task 5: ImageGenInterface — вкладка Студии

**Files:**
- Modify: `src/components/imagegen/ImageGenInterface.tsx` (стр. 1–39 импорты, ~85 компонент, 216 корень, 508–520 шапка, 522 скролл, 380–388 и 876–879 «Сделать видео»)
- Create: `src/components/imagegen/ImageGenInterface.test.tsx`

- [ ] **Step 1: Красный тест** `src/components/imagegen/ImageGenInterface.test.tsx`:

```tsx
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
```

- [ ] **Step 2: Красный**

Run: `PATH=$HOME/.nvm/versions/node/v22.19.0/bin:$PATH ./node_modules/.bin/vitest run src/components/imagegen/ImageGenInterface.test.tsx`
Expected: FAIL — в тексте есть `Генерация изображений` и `N12345`; `navigate` вызван с `/video?mode=…`. Если падение другое (импорт тянет i18n и т. п.) — сначала заглушить источник в тесте, добиться именно этих двух падений.

- [ ] **Step 3: Реализация** в `src/components/imagegen/ImageGenInterface.tsx`:

3a. Над `const ImageGenInterface` добавить:

```tsx
// «Сделать видео»: вкладка «Видео» Студии, картинка — первым референс-фото
// (VideoInterface читает mode и sourceImageUrl и стирает их из адреса).
const videoFromImagePath = (imageUrl: string): string =>
  `/studio?${new URLSearchParams({ tab: 'video', mode: 'image2video', sourceImageUrl: imageUrl })}`;
```

3b. Кнопка в окне подробностей (~стр. 380):

```tsx
                  onClick={() => {
                    const url = detailsItem.image_url;
                    setDetailsItem(null);
                    navigate(videoFromImagePath(url));
                  }}
```
(прежние `const params = new URLSearchParams({...})` и `navigate(`/video?${params.toString()}`)` удалить).

3c. Иконка в истории (~стр. 876):

```tsx
                        onClick={() => navigate(videoFromImagePath(h.image_url))}
```

3d. Корень `return`: `<div className="flex flex-col h-full">` → `<div className="max-w-4xl mx-auto">`. Над ним комментарий:
`{/* Внутри Студии: шапку (заголовок и баланс) рисует она, листается тоже она. */}` — комментарий поставить строкой выше `return (` как `//`-комментарий.

3e. Удалить блок `{/* Header */}` целиком (`<div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">` … его закрывающий `</div>`, ~стр. 508–520).

3f. `<div className="flex-1 overflow-y-auto">` → `<div>`.

3g. Убрать из импортов то, что стало неиспользуемым: `Coins` (lucide), `formatNumber` — только если `grep -n "formatNumber\|Coins\|user\b" src/components/imagegen/ImageGenInterface.tsx` больше нигде не находит; `useAuth`/`user` — по тому же правилу.

- [ ] **Step 4: Зелёный**

Run: `PATH=$HOME/.nvm/versions/node/v22.19.0/bin:$PATH ./node_modules/.bin/vitest run src/components/imagegen`
Expected: PASS.

- [ ] **Step 5: Коммит**

```bash
git add src/components/imagegen/ImageGenInterface.tsx src/components/imagegen/ImageGenInterface.test.tsx
git commit -m "feat(studio): генератор картинок — вкладка Студии; «Сделать видео» во вкладку «Видео»

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>"
```

---

### Task 6: StudioPage — пять вкладок и баланс

**Files:**
- Modify: `src/pages/StudioPage.tsx`, `src/pages/StudioPage.test.tsx`

- [ ] **Step 1: Красные тесты** в `src/pages/StudioPage.test.tsx`.

1a. После заглушки `PendingProductActions` добавить:

```tsx
// Генераторы заглушены, как и соседи: тянут контексты и API.
vi.mock('../components/imagegen/ImageGenInterface', () => ({ default: () => <div>ГЕНЕРАТОР-КАРТИНОК</div> }));
vi.mock('../components/video/VideoInterface', () => ({ default: () => <div>ГЕНЕРАТОР-ВИДЕО</div> }));
// Настоящий formatNumber тянет i18n/index.ts — тот же обрыв, что у PendingProductActions.
vi.mock('../utils/formatters', () => ({ formatNumber: (n: number) => `N${n}` }));
```

1b. Заглушку `useAuth` заменить (баланс теперь читает и страница):

```tsx
let isAdmin = false;
let tokens: number | undefined = 12345;
vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { isAdmin, tokens } }),
}));
```
и в `afterEach` добавить `tokens = 12345;`. В комментарии над заглушкой «хотя страница их больше не спрашивает» → «хотя права страница больше не спрашивает (а баланс — спрашивает)».

1c. Голый адрес теперь — Изображения. Поправить существующие:
- `it('вкладка видна обычному пользователю')`: `toContain('СПИСОК-АССИСТЕНТОВ')` → `toContain('ГЕНЕРАТОР-КАРТИНОК')`.
- `it('без параметра открыты ассистенты, а не продукты')` → название `'без параметра открыты Изображения — не продукты и не ассистенты'`, тело:
  ```tsx
    const { container } = mount(<StudioPage />);

    expect(container.textContent).toContain('ГЕНЕРАТОР-КАРТИНОК');
    expect(container.textContent).not.toContain('РАЗДЕЛ-ПРОДУКТОВ');
    expect(container.textContent).not.toContain('СПИСОК-АССИСТЕНТОВ');
  ```
  Комментарий: «продукты — пятая вкладка, а не экран Студии по умолчанию; по умолчанию — генератор картинок (16.12.2026)».
- `it('чужая вкладка не ломает экран')`: `'СПИСОК-АССИСТЕНТОВ'` → `'ГЕНЕРАТОР-КАРТИНОК'`.
- `it('буквы сверх названия — уже чужая вкладка')`: `'СПИСОК-АССИСТЕНТОВ'` → `'ГЕНЕРАТОР-КАРТИНОК'`.

1d. В конец файла:

```tsx
describe('генераторы — первые вкладки Студии (16.12.2026)', () => {
  it('пять вкладок, генераторы первыми', () => {
    const { container } = mount(<StudioPage />);
    // На Изображениях соседи не нарисованы — все кнопки на экране это вкладки.
    const tabs = Array.from(container.querySelectorAll('button')).map((b) => b.textContent);
    expect(tabs).toEqual(['images', 'video', 'agents', 'bots', 'products'].map((k) => tRu(`studio.tabs.${k}`)));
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
  ])('подзаголовок при ?%s — свой', (s, key) => {
    search = s;
    const { container } = mount(<StudioPage />);
    expect(container.textContent).toContain(tRu(key));
  });
});
```

- [ ] **Step 2: Красный**

Run: `PATH=$HOME/.nvm/versions/node/v22.19.0/bin:$PATH ./node_modules/.bin/vitest run src/pages/StudioPage.test.tsx`
Expected: FAIL — на голом адресе ассистенты, вкладок три, баланса нет.

- [ ] **Step 3: Реализация** — `src/pages/StudioPage.tsx`:

3a. Импорты (заменить блок импортов):

```tsx
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Bot, Coins, Film, Image, Send, Server } from 'lucide-react';
import { CustomAgentsListView } from '../components/custom-agents/CustomAgentsListView';
import { TgBotsListView } from '../components/tg-bot/TgBotsListView';
import { ProductsSection } from '../components/products/ProductsSection';
import { PendingProductActions } from '../components/products/PendingProductActions';
import ImageGenInterface from '../components/imagegen/ImageGenInterface';
import VideoInterface from '../components/video/VideoInterface';
import { useAuth } from '../contexts/AuthContext';
import { formatNumber } from '../utils/formatters';
import { isUuid } from '../utils/uuid';
import { STUDIO_TABS, studioTab, type StudioTab } from '../utils/cabinetSections';

const TAB_ICONS: Record<StudioTab, React.ComponentType<{ size?: number; className?: string }>> = {
  images: Image,
  video: Film,
  agents: Bot,
  bots: Send,
  products: Server,
};
```
(`type Tab = …` удалить.)

3b. В теле: после `const { t } = useTranslation();` — `const { user } = useAuth();`. Разбор вкладки (две строки `const raw = …` / `const tab: Tab = …`) заменить на `const tab = studioTab(params.get('tab'));`, а последний абзац комментария над ним («Ведущие буквы значения…») — на:
```
  // Вкладки, их порядок и разбор ?tab= — в utils/cabinetSections.ts
  // (studioTab): знак вплотную за адресом из ответа ассистента
  // («…?tab=bots）») не мешает, незнакомое значение — первая вкладка.
```

3c. `setTab`:

```tsx
  // Первая вкладка (Изображения) — голый /studio, остальные — ?tab=.
  const setTab = (next: StudioTab) => {
    const p = new URLSearchParams(params);
    if (next === STUDIO_TABS[0]) p.delete('tab');
    else p.set('tab', next);
    setParams(p, { replace: true });
  };
```

3d. `const tabs = [...]` и `const subtitle = …` заменить:

```tsx
  const subtitles: Record<StudioTab, string> = {
    images: t('pages.studio.images_subtitle'),
    video: t('pages.studio.video_subtitle'),
    agents: t('pages.studio.agents_subtitle'),
    bots: t('pages.studio.bots_subtitle'),
    products: t('products.subtitle'),
  };
  // Баланс — на вкладках генераторов: он был в их шапке, а на телефоне
  // другого места, где его видно, нет.
  const isGenerator = tab === 'images' || tab === 'video';
```

3e. Шапка: `<h1 …>{t('studio.title')}</h1>` и `<p …>{subtitle}</p>` заменить:

```tsx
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
```

3f. В комментарии над вкладками «На телефоне три вкладки не влезали» → «На телефоне вкладки не влезали (с 16.12.2026 их пять)». Цикл вкладок:

```tsx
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
```

3g. Перед `{tab === 'agents' && …}`:

```tsx
      {tab === 'images' && <ImageGenInterface />}
      {tab === 'video' && <VideoInterface />}
```

- [ ] **Step 4: Зелёный**

Run: `PATH=$HOME/.nvm/versions/node/v22.19.0/bin:$PATH ./node_modules/.bin/vitest run src/pages/StudioPage.test.tsx`
Expected: PASS (13 старых + новые).

- [ ] **Step 5: Коммит**

```bash
git add src/pages/StudioPage.tsx src/pages/StudioPage.test.tsx
git commit -m "feat(studio): вкладки «Изображения» и «Видео» первыми, баланс на вкладках генераторов

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>"
```

---

### Task 7: Меню, «Помощь», ярлык виджета

**Files:**
- Modify: `src/components/layout/Navigation.tsx` (стр. 72–83 пункты, импорт иконок, комментарий ~120)
- Create: `src/components/layout/navigationItems.test.ts`
- Modify: `src/pages/HelpPage.tsx:16-17`, `src/pages/helpContent.test.ts:32-35`, `src/services/widgetClient.ts:82`

- [ ] **Step 1: Красные тесты.**

1a. `src/components/layout/navigationItems.test.ts`:

```ts
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

/**
 * Генераторы переехали вкладками в Студию (16.12.2026): в меню их нет,
 * Студия на месте. Меню проверяется по исходнику: смонтировать Navigation
 * значит поднять токены, модалки покупки и опрос баланса ради двух строк.
 */
const SRC = readFileSync(join(__dirname, 'Navigation.tsx'), 'utf8');

describe('меню', () => {
  it('без пунктов генераторов', () => {
    expect(SRC).not.toContain("to: '/image-gen'");
    expect(SRC).not.toContain("to: '/video'");
  });

  it('Студия на месте', () => {
    expect(SRC).toContain("to: '/studio'");
  });
});
```

1b. `src/pages/helpContent.test.ts`, тест `'ссылки ведут на живые разделы, а не на редиректы'`:

```ts
    for (const dead of ['/compatibility', '/chats', '/chat?view=video', '/image-gen', '/video']) expect(routes).not.toContain(dead);
    for (const live of ['/search?tab=compatibility', '/search?tab=requests', '/search?tab=chats', '/studio?tab=images', '/studio?tab=video', '/studio']) {
      expect(routes).toContain(live);
    }
```

- [ ] **Step 2: Красный**

Run: `PATH=$HOME/.nvm/versions/node/v22.19.0/bin:$PATH ./node_modules/.bin/vitest run src/components/layout/navigationItems.test.ts src/pages/helpContent.test.ts`
Expected: FAIL в «без пунктов генераторов» и «ссылки ведут на живые разделы».

- [ ] **Step 3: Реализация.**

3a. `Navigation.tsx`: из `baseNavItems` удалить объекты `{ to: '/image-gen', … }` и `{ to: '/video', … }`. Из импорта lucide убрать `Image as ImageIcon` (или `ImageIcon`) и `Film`, если `grep -n "ImageIcon\|Film" src/components/layout/Navigation.tsx` больше ничего не находит. Комментарий у `studioNavItem` в `navItems`:
```
    // Студия доступна всем: генераторы изображений и видео, ассистенты,
    // Telegram-боты и продукты — вкладками. Отдельных пунктов генераторов
    // больше нет (16.12.2026).
```

3b. `HelpPage.tsx`:
```ts
  { icon: Image, route: '/studio?tab=images' },                 // Генерация картинок
  { icon: Film, route: '/studio?tab=video' },                   // Генерация видео
```

3c. `widgetClient.ts:82`: `path: '/image-gen?src=shortcut'` → `path: '/studio?tab=images&src=shortcut'`.

- [ ] **Step 4: Зелёный**

Run: `PATH=$HOME/.nvm/versions/node/v22.19.0/bin:$PATH ./node_modules/.bin/vitest run src/components/layout src/pages/helpContent.test.ts`
Expected: PASS.

- [ ] **Step 5: Коммит**

```bash
git add src/components/layout/Navigation.tsx src/components/layout/navigationItems.test.ts src/pages/HelpPage.tsx src/pages/helpContent.test.ts src/services/widgetClient.ts
git commit -m "feat(nav): генераторы из меню — в Студию; «Помощь» и ярлык виджета на новые адреса

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>"
```

---

### Task 8: Фронт — полный прогон на ноде и взгляд глазами

- [ ] **Step 1: Пуш ветки**

```bash
git push -u origin feat/studio-generators
SHA=$(git rev-parse HEAD); echo $SHA
```

- [ ] **Step 2: Свой воркдерев на ноде** (общий `~/ci/spirits_front` не переключать):

```bash
ssh dv@85.192.61.231 "git -C ~/ci/spirits_front fetch -q origin && git -C ~/ci/spirits_front worktree add --detach ~/ci/wt/front-studio-gen $SHA && git -C ~/ci/wt/front-studio-gen log --oneline -1"
```

- [ ] **Step 3: Прогоны**

```bash
ssh dv@85.192.61.231 'cd ~/ci/wt/front-studio-gen && source ~/.nvm/nvm.sh && pnpm install --frozen-lockfile >/dev/null && pnpm test 2>&1 | tail -15'
ssh dv@85.192.61.231 'cd ~/ci/wt/front-studio-gen && source ~/.nvm/nvm.sh && node scripts/check-locales.mjs && node scripts/check-keys-exist.mjs && node scripts/check-no-hardcoded.mjs && node scripts/check-no-hardcoded-locale.mjs; pnpm build 2>&1 | tail -3'
```
Expected: vitest — все зелёные (сверить число падений с базой `fc708e6`, если на базе что-то красное); check-* — как на базе; build — успех.

- [ ] **Step 4: Типы — дельтой** (`tsc` в корне пустой — только `-p tsconfig.app.json`):

```bash
ssh dv@85.192.61.231 'cd ~/ci/wt/front-studio-gen && source ~/.nvm/nvm.sh && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep "error TS" | sort > /tmp/studio-gen-tsc-branch.txt; git checkout -q fc708e6 && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep "error TS" | sort > /tmp/studio-gen-tsc-base.txt; git checkout -q -; wc -l /tmp/studio-gen-tsc-*.txt; grep -E "StudioPage|ImageGen|VideoInterface|cabinetSections|LegacyStudio|Navigation|HelpPage|widgetClient" /tmp/studio-gen-tsc-branch.txt'
```
Expected: число ошибок на ветке ≤ базы; в своих файлах — пусто.

- [ ] **Step 5: Глазами** — стенд «кабинет на моках» (заметка памяти `project_front_visual_preview_harness`): Vite из воркдерева на маке, node-скрипт `@playwright/test` с поддельным JWT в `addInitScript` и `context.route(/\/webhook\//)` → `{}` / `[]`. Снять `/studio`, `/studio?tab=video`, `/studio?tab=agents` на 390 и 1280, ru и de; плюс `/image-gen?src=shortcut` → должен оказаться на `/studio?tab=images&src=shortcut`. Смотреть: пять вкладок без обрезки (de «Telegram-Bots»), баланс у заголовка, «таблетка» видео, отсутствие двух пунктов в меню. Скриншоты — в scratchpad; временные файлы стенда не коммитить, после — `git status` чистый.

---

### Task 9: Бэк — адреса разделов, подписи, справка

Воркдерев: `/Users/dmitry/Downloads/spirits_back/.worktrees/studio-generators`.

**Files:**
- Modify: `src/platform-kb/section-links.ts`, `src/platform-kb/section-links.spec.ts`, `src/platform-kb/label-keys.json`, `src/platform-kb/labels.generated.ts` (генерируется), `src/platform-kb/articles/{images,video,chat,studio-assistants}.ts`
- Create: `src/platform-kb/studio-generators-help.spec.ts`

- [ ] **Step 1: Красные тесты.**

1a. `section-links.spec.ts`: массив `SECTION_TABLE` — **дословно** тот же, что в Task 2, шаг 1a (общая таблица). В `ARTICLE_LINKS`: `'studio-assistants': ['studio'],` → `'studio-assistants': ['studioAgents'],`. В `describe('таблица адресов разделов')` добавить:

```ts
  it('генераторы и ассистенты — вкладки Студии (16.12.2026)', () => {
    expect(sectionUrl('imageGen')).toBe('https://my.linkeon.io/studio?tab=images');
    expect(sectionUrl('video')).toBe('https://my.linkeon.io/studio?tab=video');
    expect(sectionUrl('studioAgents')).toBe('https://my.linkeon.io/studio?tab=agents');
  });
```

1b. `src/platform-kb/studio-generators-help.spec.ts`:

```ts
import { KB_ARTICLES } from './articles';
import { renderArticle } from './render';

/**
 * Генераторы переехали из меню вкладками в Студию (16.12.2026): справка
 * называет путь «Студия → Изображения/Видео», а не пункт меню, которого нет.
 */
const art = (id: string) => KB_ARTICLES.find((a) => a.id === id)!;

describe('генераторы — вкладки Студии', () => {
  it('картинки: «Студия» → «Изображения», без «в меню»', () => {
    const t = renderArticle(art('images'), 'ru', 'web');
    expect(t).toContain('«Студия» → «Изображения»');
    expect(t).not.toMatch(/в меню/);
    expect(t).not.toContain('Генератор изображений');
  });

  it('видео: «Студия» → «Видео», без «в меню»', () => {
    const t = renderArticle(art('video'), 'ru', 'web');
    expect(t).toContain('«Студия» → «Видео»');
    expect(t).not.toMatch(/в меню/);
  });

  it('чат: за картинками от Маши — в «Студия» → «Изображения»', () => {
    expect(renderArticle(art('chat'), 'ru', 'web')).toContain('«Студия» → «Изображения» и «Видео»');
  });

  it('свои ассистенты: ссылка — на их вкладку', () => {
    expect(renderArticle(art('studio-assistants'), 'ru', 'web')).toContain('https://my.linkeon.io/studio?tab=agents');
  });

  it('на языке пользователя — подписи вкладок этого языка', () => {
    expect(renderArticle(art('images'), 'en', 'web')).toContain('«Studio» → «Images»');
    expect(renderArticle(art('video'), 'de', 'web')).toContain('«Studio» → «Video»');
  });
});
```

- [ ] **Step 2: Красный — на ноде** (jest из воркдерева на маке слеп, а тяжёлое — на ноде). Закоммитить тесты (`test(kb): … (красный)`), запушить ветку, поднять свой воркдерев:

```bash
git add src/platform-kb/section-links.spec.ts src/platform-kb/studio-generators-help.spec.ts
git commit -m "test(kb): генераторы — вкладки Студии (красный)

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>"
git push -u origin feat/studio-generators
SHA=$(git rev-parse HEAD)
ssh dv@85.192.61.231 "git -C ~/ci/spirits_back fetch -q origin && git -C ~/ci/spirits_back worktree add --detach ~/ci/wt/back-studio-gen $SHA && cd ~/ci/wt/back-studio-gen && source ~/.nvm/nvm.sh && npm ci >/dev/null 2>&1 && npx jest --testPathPattern='src/platform-kb' 2>&1 | tail -20"
```
Expected: FAIL в `section-links.spec.ts` и `studio-generators-help.spec.ts`; строка `Tests:` с ненулевым числом (не `0 matches`).

- [ ] **Step 3: Реализация.**

3a. `section-links.ts`, `SECTION_PATHS`:

```ts
export const SECTION_PATHS = {
  chat: '/chat',
  networking: '/search',
  studio: '/studio',
  // Генераторы — вкладки Студии с 16.12.2026 (прежние /image-gen и /video
  // кабинет переадресует, но давать их незачем).
  imageGen: '/studio?tab=images',
  video: '/studio?tab=video',
  studioAgents: '/studio?tab=agents',
  studioBots: '/studio?tab=bots',
  studioProducts: '/studio?tab=products',
  profile: '/profile',
  …остальное без изменений…
```

3b. `label-keys.json`: `"imageGen": "nav.image_gen"` → `"imageGen": "studio.tabs.images"`, `"video": "video.navTitle"` → `"video": "studio.tabs.video"`. Затем (локали фронта из Task 1 уже в воркдереве фронта):

```bash
node scripts/sync-kb-labels.mjs /Users/dmitry/Downloads/spirits_front/.worktrees/studio-generators
git diff --stat src/platform-kb/labels.generated.ts
```
Expected: в `labels.generated.ts` поменялись только `imageGen` и `video` в семи языках (ru `imageGen: "Изображения"`).

3c. `articles/images.ts`, раздел «Где» и «Как»:
- `${q('imageGen')} в меню — или прямо в чате: «нарисуй…». Готовое — в истории генераций раздела и в ${q('files')} чата.` → `${q('studio')} → ${q('imageGen')} — или прямо в чате: «нарисуй…». Готовое — в истории генераций вкладки и в ${q('files')} чата.`
- `- В разделе: ${q('modeImage')}` → `- Во вкладке: ${q('modeImage')}`
- `- В разделе новая картинка всегда обычного качества` → `- Во вкладке новая картинка всегда обычного качества`
- строку-источник `// источник: где и как — …` дополнить: `; вкладка Студии — spirits_front src/pages/StudioPage.tsx`.

3d. `articles/video.ts`: `${q('video')} в меню: ${q('videoCreate')} и ${q('myVideos')}.` → `${q('studio')} → ${q('video')}: ${q('videoCreate')} и ${q('myVideos')}.`

3e. `articles/chat.ts:40`: `для этого другие ассистенты или ${q('imageGen')} и ${q('video')}.` → `для этого другие ассистенты или ${q('studio')} → ${q('imageGen')} и ${q('video')}.`

3f. `articles/studio-assistants.ts`: `Ссылка: ${url('studio')}` → `Ссылка: ${url('studioAgents')}`.

- [ ] **Step 4: Зелёный — на ноде**

```bash
git add src/platform-kb/section-links.ts src/platform-kb/label-keys.json src/platform-kb/labels.generated.ts src/platform-kb/articles/images.ts src/platform-kb/articles/video.ts src/platform-kb/articles/chat.ts src/platform-kb/articles/studio-assistants.ts
git commit -m "feat(kb): генераторы и ассистенты — вкладки Студии в справке и адресах разделов

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>"
git push
SHA=$(git rev-parse HEAD)
ssh dv@85.192.61.231 "cd ~/ci/wt/back-studio-gen && git fetch -q origin && git checkout -q $SHA && source ~/.nvm/nvm.sh && npx jest --testPathPattern='src/platform-kb' 2>&1 | tail -8"
```
Expected: PASS всего `src/platform-kb` (включая `kb.spec.ts` — пределы размера статей, `labels.spec.ts`).

---

### Task 10: Бэк — «Что есть в Linkeon», промпт Маши, сообщение поддержки

**Files:**
- Modify: `src/chat/platform-guide.ts:139-143`, `src/chat/platform-guide.spec.ts:32`, `src/chat/chat.service.ts:1649`, `src/chat/chat.service.masha-prompt.spec.ts:137`, `src/support/support.service.ts:1010`

- [ ] **Step 1: Красные тесты.**

1a. `platform-guide.spec.ts:32`: `'«Генератор изображений»'` → `'«Изображения»'`. В `describe('текст блока')` добавить:

```ts
  it('генераторы и ассистенты — вкладки Студии, со своими адресами (16.12.2026)', () => {
    const s = flat(platformSections('ru'));
    expect(s).toContain(
      '«Студия» (https://my.linkeon.io/studio): «Изображения» (https://my.linkeon.io/studio?tab=images) — картинки и баннеры, ' +
        '«Видео» (https://my.linkeon.io/studio?tab=video) — ролики; «Ассистенты» (https://my.linkeon.io/studio?tab=agents)',
    );
    expect(s).not.toMatch(/отдельные разделы для картинок/);
  });
```

1b. `chat.service.masha-prompt.spec.ts:137`: `expect(flat).toMatch(/«Генератор изображений» или «Видео»/);` → `expect(flat).toMatch(/вкладки «Изображения» и «Видео» в разделе «Студия»/);`

- [ ] **Step 2: Красный — на ноде**

```bash
git add src/chat/platform-guide.spec.ts src/chat/chat.service.masha-prompt.spec.ts
git commit -m "test(chat): генераторы — вкладки Студии в блоке разделов и промпте Маши (красный)

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>"
git push; SHA=$(git rev-parse HEAD)
ssh dv@85.192.61.231 "cd ~/ci/wt/back-studio-gen && git fetch -q origin && git checkout -q $SHA && source ~/.nvm/nvm.sh && npx jest --testPathPattern='src/chat/(platform-guide|chat.service.masha-prompt)' 2>&1 | tail -12"
```
Expected: FAIL в двух новых/изменённых проверках.

- [ ] **Step 3: Реализация.**

3a. `platform-guide.ts`: строку
```ts
    `• «${l.imageGen}»${u('imageGen')} и «${l.video}»${u('video')} — отдельные разделы для картинок и роликов.`,
```
удалить, а строку Студии заменить:
```ts
    `• «${l.studio}»${u('studio')}: «${l.imageGen}»${u('imageGen')} — картинки и баннеры, «${l.video}»${u('video')} — ролики; ` +
      `«${l.studioAgents}»${u('studioAgents')} — свои ассистенты со своими инструкциями; ` +
      `«${l.studioBots}»${u('studioBots')} — бот с ассистентом для Telegram-группы пользователя; ` +
      `«${l.studioProducts}»${u('studioProducts')} — свой сайт или Telegram-бот, который Linkeon размещает ` +
      'и дорабатывает по просьбам обычными словами. Создать, удалить или вернуть продукт можно и попросив ассистента в чате.',
```

3b. `chat.service.ts:1649`: `предложи раздел «Генератор изображений» или «Видео» в меню либо переключиться` → `предложи вкладки «Изображения» и «Видео» в разделе «Студия» либо переключиться`.

3c. `support.service.ts:1010`: `Следите за статусом в разделе «Видео».` → `Следите за статусом в разделе «Студия» → «Видео».` (перед правкой — `grep -rn "Следите за статусом" src --include='*.spec.ts'`; если спек сверяет текст — поправить его в этом же шаге).

- [ ] **Step 4: Зелёный — на ноде**

```bash
git add src/chat/platform-guide.ts src/chat/chat.service.ts src/support/support.service.ts
git commit -m "feat(chat): «Что есть в Linkeon», Маша и поддержка ведут в «Студия» → «Изображения/Видео»

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>"
git push; SHA=$(git rev-parse HEAD)
ssh dv@85.192.61.231 "cd ~/ci/wt/back-studio-gen && git fetch -q origin && git checkout -q $SHA && source ~/.nvm/nvm.sh && npx jest --testPathPattern='src/(chat|support|platform-kb|tg-bot)' --maxWorkers=2 2>&1 | tail -8"
```
Expected: PASS. Если упало то, что красно и на базе `e5e74dfe`, — сверить дельтой (заметка `project_back_full_test_suite_noisy`).

---

### Task 11: Бэк — сборка и типы; общая таблица; итог

- [ ] **Step 1: Сборка и типы на ноде**

```bash
ssh dv@85.192.61.231 'cd ~/ci/wt/back-studio-gen && source ~/.nvm/nvm.sh && npx tsc --noEmit -p tsconfig.build.json 2>&1 | tail -5; npm run build 2>&1 | tail -3; cd tests && npx jest unit/ --silent --maxWorkers=2 2>&1 | tail -5'
```
Expected: `tsconfig.build.json` — пусто (на базе чистый); build — успех; `tests/unit` — зелёный (грузит свежий `dist`).

- [ ] **Step 2: Общая таблица одинакова в обоих репо**

```bash
diff \
  <(sed -n '/<<< АДРЕСА РАЗДЕЛОВ/,/>>> АДРЕСА РАЗДЕЛОВ/p' /Users/dmitry/Downloads/spirits_front/.worktrees/studio-generators/src/utils/cabinetSections.test.ts) \
  <(sed -n '/<<< АДРЕСА РАЗДЕЛОВ/,/>>> АДРЕСА РАЗДЕЛОВ/p' /Users/dmitry/Downloads/spirits_back/.worktrees/studio-generators/src/platform-kb/section-links.spec.ts) \
  && echo SAME
```
Expected: `SAME`.

- [ ] **Step 3: Промпты ассистентов в базе** (только чтение, база тестового стенда — строка подключения из `.env` живого чекаута, сам чекаут не трогаем): не отправляют ли промпты ассистентов в «Генератор изображений»:

```bash
ssh dv@85.192.61.231 'psql "$(sed -n "s/^DATABASE_URL=//p" ~/spirits_back/.env | tail -n 1)" -Atc "select id, name from agents where system_prompt ilike '"'"'%генератор изображ%'"'"' or system_prompt ilike '"'"'%image generator%'"'"'"'
```
Найденное — показать владельцу, не править (промпты меняются через версии ассистента в админке, это решение владельца).

- [ ] **Step 4: Снять воркдеревья на ноде после мержа** — `git -C ~/ci/spirits_front worktree remove ~/ci/wt/front-studio-gen`, то же для бэка.

- [ ] **Step 5: Отчёт владельцу и вопрос про выкат.** Мерж в `main` — через проверенный sha (`git merge --ff-only` либо мерж-коммит в detached-воркдереве, проверка `deploy.sh` на обеих машинах отдельным шагом), выкат — `deploy.sh` (фронт и бэк одним прогоном) **только после OK владельца**.
