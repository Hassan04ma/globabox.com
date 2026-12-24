/**
 * Provider-independent AI layer. The handler only depends on `AiProvider`;
 * switching to another provider (e.g. Gemini through a server-side secret)
 * means adding one class here — the frontend and catalog logic do not change.
 */

export interface ChatMessage { role: 'system' | 'user' | 'assistant'; content: string }

export interface AiReply { reply: string; productIds: string[]; quickReplies: string[]; /** Arabic-script version for the voice (Darija in Latin letters only). */ speech?: string }

export interface AiProvider {
  readonly name: string;
  readonly model: string;
  generate(messages: ChatMessage[]): Promise<AiReply>;
}

export class AiProviderError extends Error {
  constructor(message: string, readonly kind: 'unavailable' | 'quota' | 'invalid_output') { super(message); }
}

interface WorkersAiBinding { run(model: string, input: Record<string, unknown>): Promise<unknown> }

export const DEFAULT_WORKERS_AI_MODEL = '@cf/meta/llama-4-scout-17b-16e-instruct';

const REPLY_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    productIds: { type: 'array', items: { type: 'string' } },
    quickReplies: { type: 'array', items: { type: 'string' } },
    speech: { type: 'string' },
  },
  required: ['reply', 'productIds'],
};

/** Extracts the JSON object from a model answer (object, JSON string or fenced block). */
export function parseAiReply(raw: unknown): AiReply {
  let value: unknown = raw;
  if (value && typeof value === 'object' && 'response' in (value as Record<string, unknown>)) value = (value as Record<string, unknown>).response;
  if (typeof value === 'string') {
    const text = value.trim();
    const start = text.indexOf('{'), end = text.lastIndexOf('}');
    if (start < 0 || end <= start) throw new AiProviderError('Model answer is not JSON', 'invalid_output');
    try { value = JSON.parse(text.slice(start, end + 1)); }
    catch { throw new AiProviderError('Model answer is not valid JSON', 'invalid_output'); }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new AiProviderError('Model answer has no object', 'invalid_output');
  const v = value as Record<string, unknown>;
  const reply = typeof v.reply === 'string' ? v.reply.trim().slice(0, 1200) : '';
  if (!reply) throw new AiProviderError('Model answer has no reply', 'invalid_output');
  const ids = Array.isArray(v.productIds) ? v.productIds.filter((x): x is string => typeof x === 'string').slice(0, 12) : [];
  const quick = Array.isArray(v.quickReplies) ? v.quickReplies.filter((x): x is string => typeof x === 'string' && x.trim().length > 0 && x.length <= 60).slice(0, 3) : [];
  const speech = typeof v.speech === 'string' && /[\u0600-\u06FF]/.test(v.speech) ? v.speech.trim().slice(0, 1200) : '';
  return { reply, productIds: ids, quickReplies: quick, ...(speech ? { speech } : {}) };
}

export class WorkersAiProvider implements AiProvider {
  readonly name = 'cloudflare-workers-ai';
  constructor(private readonly ai: WorkersAiBinding, readonly model: string = DEFAULT_WORKERS_AI_MODEL, private readonly timeoutMs = 20000) {}

  async generate(messages: ChatMessage[]): Promise<AiReply> {
    let raw: unknown;
    try {
      raw = await Promise.race([
        this.ai.run(this.model, {
          messages, max_tokens: 500, temperature: 0.3,
          response_format: { type: 'json_schema', json_schema: REPLY_SCHEMA },
        }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), this.timeoutMs)),
      ]);
    } catch (err) {
      const msg = String((err as Error)?.message || err);
      // Workers AI reports exhausted allocations with 429 / "neurons" / "quota" wording.
      if (/429|quota|neuron|limit|capacity/i.test(msg)) throw new AiProviderError(msg, 'quota');
      throw new AiProviderError(msg, 'unavailable');
    }
    return parseAiReply(raw);
  }
}
