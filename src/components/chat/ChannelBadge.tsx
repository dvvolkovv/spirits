import { useTranslation } from 'react-i18next';

/**
 * Пометка сообщения, пришедшего не из веб-чата. Личка с Telegram-ботом — тот
 * же разговор, что и веб-чат (spirits_back, спека 2026-12-25-tg-bot-via-relay,
 * раздел 1а): лента одна, а откуда сообщение — видно здесь.
 *
 * Цвет не задан нарочно — берётся у подвала пузыря: из Telegram приходят и
 * реплики человека, а на бирюзовом пузыре (bg-forest-600) серый текст почти
 * не виден.
 */
export function ChannelBadge({ channel }: { channel?: string }) {
  const { t } = useTranslation();
  if (channel !== 'telegram') return null;
  return <span>{t('chat.from_telegram')}</span>;
}
