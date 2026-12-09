/**
 * «Перерисовать» под ответом с картинкой (бэклог c5c30c48, «Затыки недели»
 * за неделю с 30.11.2026): у Киры на фарфоровой балерине вышло три ноги, и
 * человек сам писал, что не так. Кнопка шлёт ассистенту готовую просьбу
 * исправить искажения — он решает сам, править картинку или рисовать заново.
 *
 * Картинку генерации узнаём по имени в бакете: generate/edit/compose/banner
 * кладут её в linkeon-assets/images/<время>-<случайное> (spirits_back
 * MiscService.uploadAssetImage) — и в тексте ответа она стоит ссылкой, обычно
 * ![](url). В тот же каталог с меткой в имени (images/bodygraph-…) ложится
 * бодиграф Райи — точную схему не «перерисовывают», под ним кнопки нет.
 * Загрузки человека (/webhook/chat-uploads/…) и чужие картинки тоже мимо.
 */
const GENERATED_IMAGE_RE = /\/linkeon-assets\/images\/\d{13}-[a-z0-9]{1,8}\.(?:png|jpe?g|webp)/i;

export const hasGeneratedImage = (content: string): boolean => GENERATED_IMAGE_RE.test(content);

interface RedrawCandidate {
  id: string;
  type: 'user' | 'assistant';
  content: string;
  isStreaming?: boolean;
  imageUrl?: string;
}

/**
 * id ответа, под которым показать кнопку, или null. Только последнее
 * сообщение ленты: просьба говорит о «последней картинке», и после реплики
 * человека она уже неоднозначна. Идущий ответ — нет: картинка в нём ещё
 * может смениться.
 */
export function redrawTargetId(messages: RedrawCandidate[]): string | null {
  const last = messages[messages.length - 1];
  if (!last || last.type !== 'assistant' || last.isStreaming) return null;
  if (last.imageUrl) return last.id;
  return typeof last.content === 'string' && hasGeneratedImage(last.content) ? last.id : null;
}
