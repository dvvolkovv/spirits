import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * Карточки ответа на сообщение с ФАЙЛОМ (тикет 5bc027b9-96d2-4799-8a13-3740c7173763).
 *
 * Бэк дописывает метки [VIDEO_JOB:…] и [CALENDAR_PROPOSAL:…] и на этом пути.
 * Лента рисует карточку не из текста, а из inlineJobIds/calendarProposalIds
 * сообщения, и путь загрузки обязан их заполнить — иначе карточка появлялась бы
 * только после перезагрузки. ChatInterface целиком в тестах не монтируется,
 * поэтому связку сторожим по исходнику, как в filesWiring.test.ts.
 */
const SRC = readFileSync(join(__dirname, 'ChatInterface.tsx'), 'utf8');

const uploadPath = (() => {
  const start = SRC.indexOf("apiClient.post('/webhook/agent/upload-and-chat'");
  const end = SRC.indexOf("'file_upload_error'", start);
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  return SRC.slice(start, end);
})();

describe('ответ на сообщение с файлом — карточки в живой ленте', () => {
  it('id видео и предложений календаря берутся из текста ответа', () => {
    expect(uploadPath).toContain('extractVideoJobIds(accumulatedContent)');
    expect(uploadPath).toContain('extractCalendarProposalIds(accumulatedContent)');
  });

  it('и попадают в сообщение, по которому лента рисует карточки', () => {
    const message = uploadPath.slice(uploadPath.indexOf('const assistantMsg: Message = {'), uploadPath.indexOf('setMessages(prev => [...prev, assistantMsg])'));
    expect(message).toMatch(/inlineJobIds: jobIds\.length > 0 \? jobIds : undefined/);
    expect(message).toMatch(/calendarProposalIds: calIds\.length > 0 \? calIds : undefined/);
  });

  it('видео сразу запрашивает состояние ролика, не дожидаясь минутного опроса', () => {
    expect(uploadPath).toContain("new CustomEvent('video-job-poll-bump')");
  });
});
