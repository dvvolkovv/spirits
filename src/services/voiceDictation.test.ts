// src/services/voiceDictation.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../utils/tokenManager', () => ({ tokenManager: { getAccessToken: () => 'tok' } }));

import { VoiceDictation } from './voiceDictation';

/**
 * Жалоба 19.12.2026: на Android Chrome диктовка «через раз» — микрофон горит
 * красным, текста нет. Сервер видел, что кадры идут, но не мог сказать, есть
 * ли в них звук и что с микрофоном. Теперь клиент сообщает состояние трека
 * ({ type: 'diag' }), а после «стоп» больше не шлёт кадры: раньше они уходили
 * в уже завершённый стрим и сессия рвалась до финала SpeechKit.
 */

class FakeTrack {
  label = 'Микрофон телефона';
  muted = false;
  enabled = true;
  readyState = 'live';
  onmute: (() => void) | null = null;
  onunmute: (() => void) | null = null;
  onended: (() => void) | null = null;
  stop = vi.fn();
  getSettings() {
    return { sampleRate: 48000, channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true };
  }
}

class FakeStream {
  track = new FakeTrack();
  getTracks() { return [this.track]; }
  getAudioTracks() { return [this.track]; }
}

class FakeCtx {
  state = 'running';
  sampleRate = 44100;
  destination = {};
  audioWorklet = { addModule: vi.fn(async () => {}) };
  resume = vi.fn(async () => {});
  close = vi.fn(async () => { this.state = 'closed'; });
  createMediaStreamSource() { return { connect: vi.fn(), disconnect: vi.fn() }; }
  createGain() { return { gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() }; }
}

let node: any;
class FakeNode {
  port: { onmessage: ((ev: { data: unknown }) => void) | null } = { onmessage: null };
  connect = vi.fn();
  disconnect = vi.fn();
  constructor() { node = this; }
}

let ws: any;
class FakeWs {
  static OPEN = 1;
  readyState = 0;
  binaryType = '';
  sent: unknown[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((ev: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: (() => void) | null = null;
  constructor(public url: string) { ws = this; }
  send(d: unknown) { this.sent.push(d); }
  close() {}
}

let stream: FakeStream;
const listeners = new Map<string, Set<() => void>>();
const doc = {
  visibilityState: 'visible',
  addEventListener: vi.fn((type: string, fn: () => void) => {
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type)!.add(fn);
  }),
  removeEventListener: vi.fn((type: string, fn: () => void) => { listeners.get(type)?.delete(fn); }),
};
const fire = (type: string) => listeners.get(type)?.forEach((fn) => fn());

/** JSON-сообщения, ушедшие на сервер (кадры звука — ArrayBuffer — отдельно). */
const jsonSent = () => ws.sent.filter((d: unknown) => typeof d === 'string').map((d: string) => JSON.parse(d));
const framesSent = () => ws.sent.filter((d: unknown) => d instanceof ArrayBuffer).length;

async function startOpen() {
  const vd = new VoiceDictation();
  await vd.start({});
  ws.readyState = FakeWs.OPEN;
  ws.onopen?.();
  await Promise.resolve();
  await Promise.resolve();
  return vd;
}

beforeEach(() => {
  listeners.clear();
  doc.visibilityState = 'visible';
  stream = new FakeStream();
  vi.stubGlobal('navigator', {
    mediaDevices: {
      getUserMedia: vi.fn(async () => stream),
      enumerateDevices: vi.fn(async () => [{ kind: 'audioinput' }, { kind: 'audioinput' }, { kind: 'videoinput' }]),
    },
  });
  vi.stubGlobal('window', { AudioContext: FakeCtx });
  vi.stubGlobal('AudioWorkletNode', FakeNode);
  vi.stubGlobal('WebSocket', FakeWs);
  vi.stubGlobal('location', { protocol: 'https:', host: 'my.linkeon.io' });
  vi.stubGlobal('document', doc);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('диктовка: после «стоп»', () => {
  it('кадры ворклета после stop на сервер не уходят', async () => {
    const vd = await startOpen();
    node.port.onmessage({ data: new ArrayBuffer(3200) });
    expect(framesSent()).toBe(1);
    vd.stop();
    expect(jsonSent()).toContainEqual({ type: 'stop' });
    node.port.onmessage({ data: new ArrayBuffer(3200) });
    expect(framesSent()).toBe(1);
  });
});

describe('диктовка: диагностика микрофона на сервер', () => {
  it('при открытии сокета — состояние трека и аудиоконтекста', async () => {
    await startOpen();
    const diag = jsonSent().find((m: any) => m.type === 'diag' && 'label' in m);
    expect(diag).toEqual({
      type: 'diag',
      label: 'Микрофон телефона',
      muted: false,
      enabled: true,
      readyState: 'live',
      sampleRate: 48000,
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      ctxRate: 44100,
      ctxState: 'running',
      visibility: 'visible',
    });
  });

  it('сколько микрофонов видит браузер — отдельным сообщением', async () => {
    await startOpen();
    expect(jsonSent()).toContainEqual({ type: 'diag', inputs: 2 });
  });

  it('Android заглушил и вернул трек — события mute и unmute', async () => {
    await startOpen();
    stream.track.onmute?.();
    stream.track.onunmute?.();
    stream.track.onended?.();
    const events = jsonSent().filter((m: any) => m.event).map((m: any) => m.event);
    expect(events).toEqual(['mute', 'unmute', 'ended']);
  });

  it('вкладка ушла в фон и вернулась — события hidden и visible; после закрытия слушатель снят', async () => {
    await startOpen();
    doc.visibilityState = 'hidden';
    fire('visibilitychange');
    doc.visibilityState = 'visible';
    fire('visibilitychange');
    expect(jsonSent().filter((m: any) => m.event).map((m: any) => m.event)).toEqual(['hidden', 'visible']);
    ws.onclose?.();
    await Promise.resolve();
    expect(listeners.get('visibilitychange')?.size ?? 0).toBe(0);
  });

  it('сокет ещё не открыт — диагностика не шлётся и не падает', async () => {
    const vd = new VoiceDictation();
    await vd.start({});
    stream.track.onmute?.();
    expect(ws.sent).toEqual([]);
  });
});
