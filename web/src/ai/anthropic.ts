import { BilledProviderError, ProviderRejectedError, estimateTokens, type Completion, type TokenUsage } from './provider';
import type { MeterableProvider } from './spendMeter';

/** The one hosted model (owner 2026-11-02: Opus only). It keys the meter's MODEL_PRICES; a model without a row there is never called. */
export const ANTHROPIC_MODEL = 'claude-opus-5-5';
/** Default output budget per call (full-depth answers below advanced, comprehension); the meter reserves all of it before each call. */
export const ANTHROPIC_MAX_TOKENS = 2048;
/** Output budget for a short answer (2 to 4 sentences, owner 2026-11-02): roomy for that, a fifth of the full budget. */
export const SHORT_MAX_TOKENS = 400;
/**
 * Output budget for a short answer with its "Suggested fixes" section (auto mode, ledger 646): the 75 words plus at most
 * 3 fixes of 1 or 2 sentences, about 200 words, at up to 3.2 tokens a word on code-heavy text (F-20 eval) is about 640.
 */
export const SHORT_FIXES_MAX_TOKENS = 800;
/**
 * Output budget for a short answer as dot points (ledger 655). Output tokens include the model's hidden reasoning: in
 * the 10-call measurement (29 Nov) points answers ran to 340 tokens and more, and a 400 ceiling cut off 2 of 5 of them.
 * It is a ceiling, so a normal answer costs the same.
 */
export const SHORT_POINTS_MAX_TOKENS = 800;
/**
 * Dot points with the Suggested fixes section (auto mode and select anywhere, the explainAuto path). Not measured: the
 * test key's cap had no room for a check, so it is the two parts' own ceilings stacked with room to spare, about 340+
 * for the points and about 640 for the fixes (lead SHOULD-440a). A ceiling only; the meter holds it in full per call.
 */
export const SHORT_POINTS_FIXES_MAX_TOKENS = 1200;
/**
 * Output budget for full-depth answers at the advanced and expert levels. These ran past 2048 tokens on 28-30-line
 * snippets (BUGS F-20). The prompt asks every full answer for about 750 words: about 2.8 tokens a word on average and
 * 3.2 on code-heavy answers (F-20 eval, 11 Nov) puts that at about 2,100-2,400 tokens, so 2560 is the margin.
 * Only these levels pay the larger worst-case hold against an account's daily share.
 */
export const DEEP_MAX_TOKENS = 2560;
/** Shown after an answer that hit the output budget, so a cut-off answer never looks finished. */
export const TRUNCATED_NOTE = '\n\n(This answer was cut off at the length limit.)';

const API_URL = 'https://api.anthropic.com/v1/messages';

/** https://docs.anthropic.com/en/api/messages (usage fields). */
type AnthropicUsage = {
  input_tokens?: unknown;
  output_tokens?: unknown;
  cache_creation_input_tokens?: unknown;
  cache_read_input_tokens?: unknown;
};

type AnthropicEvent = {
  type?: string;
  message?: { usage?: AnthropicUsage };
  delta?: { type?: string; text?: unknown; stop_reason?: unknown };
  usage?: AnthropicUsage;
  error?: { type?: unknown };
};

type AnthropicMessage = {
  content?: Array<{ type?: string; text?: unknown }>;
  stop_reason?: unknown;
  usage?: AnthropicUsage;
};

/**
 * Anthropic Messages API provider (ANTHROPIC_MODEL), streaming over SSE.
 * Errors carry only the HTTP status and Anthropic's error type: never the response body, the
 * request or its headers, so the key can't reach a log or a response. No retries: a second call
 * would spend again. The request carries no speed, inference_geo or cache_control, so the
 * standard list price applies.
 */
export class AnthropicProvider implements MeterableProvider {
  readonly model = ANTHROPIC_MODEL;
  readonly name = `anthropic:${ANTHROPIC_MODEL}`;
  readonly mock = false;

  constructor(private readonly apiKey: string, readonly maxOutputTokens: number = ANTHROPIC_MAX_TOKENS) {}

  async stream(
    system: string,
    user: string,
    onToken: (text: string) => void,
    signal?: AbortSignal,
  ): Promise<TokenUsage | undefined> {
    const res = await this.post(system, user, true, signal);

    // Anthropic accepted the request, so from here it is billed: a failure below carries an
    // estimate (BilledProviderError), and the meter keeps its worst-case reservation for it.
    let emitted = 0;
    let input: MeasuredInput | undefined;
    let output: number | undefined;
    let stopReason: unknown;
    let failure: string | undefined;
    const take = (event: AnthropicEvent | undefined) => {
      if (!event) return;
      switch (event.type) {
        case 'message_start':
          input = measuredInput(event.message?.usage) ?? input;
          output = tokenCount(event.message?.usage?.output_tokens) ?? output;
          break;
        case 'content_block_delta':
          // Text only: no tools are offered, so any other block type is ignored.
          if (event.delta?.type === 'text_delta' && typeof event.delta.text === 'string' && event.delta.text) {
            onToken(event.delta.text);
            emitted += event.delta.text.length;
          }
          break;
        case 'message_delta':
          // Output counts here are cumulative; the last one is the total.
          output = tokenCount(event.usage?.output_tokens) ?? output;
          input = measuredInput(event.usage) ?? input;
          if (event.delta?.stop_reason !== undefined) stopReason = event.delta.stop_reason;
          break;
        case 'error':
          failure = typeof event.error?.type === 'string' ? event.error.type : 'stream_error';
          break;
      }
    };

    try {
      if (!res.body) throw new Error('Anthropic API stream had no body');
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let match: RegExpExecArray | null;
        while ((match = /\r?\n\r?\n/.exec(buffer))) {
          take(eventFromSse(buffer.slice(0, match.index)));
          buffer = buffer.slice(match.index + match[0].length);
        }
      }
      buffer += decoder.decode();
      if (buffer.trim()) take(eventFromSse(buffer));
      if (failure) throw new Error(`Anthropic API stream error: ${failure}`);
    } catch (error) {
      // Cut off midway (client abort, dropped connection, overloaded mid-stream): estimate.
      throw new BilledProviderError(error, estimate(system, user, emitted));
    }

    if (stopReason === 'max_tokens' && emitted > 0) onToken(TRUNCATED_NOTE);
    return input !== undefined && output !== undefined ? measured(input, output) : estimate(system, user, emitted);
  }

  async complete(system: string, user: string, signal?: AbortSignal): Promise<Completion> {
    const res = await this.post(system, user, false, signal);
    let data: AnthropicMessage;
    try {
      data = (await res.json()) as AnthropicMessage;
    } catch (error) {
      throw new BilledProviderError(error, estimate(system, user, 0));
    }
    let text = (Array.isArray(data.content) ? data.content : [])
      .map((block) => (block?.type === 'text' && typeof block.text === 'string' ? block.text : ''))
      .join('');
    if (data.stop_reason === 'max_tokens' && text) text += TRUNCATED_NOTE;
    const input = measuredInput(data.usage);
    const output = tokenCount(data.usage?.output_tokens);
    return {
      text,
      usage: input !== undefined && output !== undefined ? measured(input, output) : estimate(system, user, text.length),
    };
  }

  private async post(system: string, user: string, stream: boolean, signal?: AbortSignal): Promise<Response> {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: this.maxOutputTokens,
        system,
        messages: [{ role: 'user', content: user }],
        stream,
      }),
      signal,
      // The key goes to api.anthropic.com only: a redirect is a failure, never followed.
      redirect: 'error',
    });
    if (!res.ok) throw new ProviderRejectedError(res.status, `Anthropic API ${res.status}: ${await errorType(res)}`);
    return res;
  }
}

function tokenCount(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

type MeasuredInput = { total: number; cacheWrites: number };

/**
 * Billed input: plain input plus any cache writes and reads, with the writes kept apart because they
 * cost more. The app sends no cache_control, so the cache counts are 0; reads are counted as plain input.
 */
function measuredInput(usage: AnthropicUsage | undefined): MeasuredInput | undefined {
  const plain = tokenCount(usage?.input_tokens);
  if (plain === undefined) return undefined;
  const cacheWrites = tokenCount(usage?.cache_creation_input_tokens) ?? 0;
  return { total: plain + cacheWrites + (tokenCount(usage?.cache_read_input_tokens) ?? 0), cacheWrites };
}

function measured(input: MeasuredInput, output: number): TokenUsage {
  return input.cacheWrites > 0
    ? { inputTokens: input.total, outputTokens: output, cacheWriteTokens: input.cacheWrites }
    : { inputTokens: input.total, outputTokens: output };
}

/** chars/4 of the prompt sent and of the answer text delivered, marked as an estimate. */
function estimate(system: string, user: string, deliveredChars: number): TokenUsage {
  return { inputTokens: estimateTokens(system.length + user.length), outputTokens: estimateTokens(deliveredChars), estimated: true };
}

function eventFromSse(rawEvent: string): AnthropicEvent | undefined {
  const data = rawEvent
    .split(/\r?\n/)
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trimStart())
    .join('\n');
  if (!data) return undefined;
  try {
    const parsed: unknown = JSON.parse(data);
    return parsed && typeof parsed === 'object' ? (parsed as AnthropicEvent) : undefined;
  } catch {
    return undefined;
  }
}

/** Anthropic's error type (e.g. "overloaded_error"), never the message or body. */
async function errorType(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: { type?: unknown } };
    const type = body?.error?.type;
    return typeof type === 'string' && /^[a-z_]{1,60}$/.test(type) ? type : 'error';
  } catch {
    return 'error';
  }
}
