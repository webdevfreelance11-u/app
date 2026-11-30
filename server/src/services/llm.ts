import Anthropic from '@anthropic-ai/sdk';
import { getBannedTags } from '../config/banned-tags.js';
import { env } from '../env.js';
import { logger } from '../logger.js';
import {
  llmOutputSchema,
  type GenerateInput,
  type LlmOutput,
  type PlatformRule,
  type PromptTemplatePayload,
} from '../types.js';
import { parseJson, sleep, stripCodeFences } from '../utils.js';

export class LlmUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LlmUnavailableError';
  }
}

export interface LlmGenerateParams {
  platform: PlatformRule;
  input: GenerateInput;
  template?: PromptTemplatePayload | null;
}

const STRICT_JSON_SCHEMA = `Return ONLY a single JSON object, with no markdown fences and no commentary.
The object must match exactly this shape:
{
  "titles": ["string", "string", "string"],
  "tags": ["string"],
  "hashtags": ["string"],
  "keywords": { "primary": ["string"], "secondary": ["string"], "longTail": ["string"] },
  "description": "string",
  "hook": "string",
  "cta": "string"
}
All values must be strings or arrays of strings. Do not wrap the JSON in any other object.`;

function renderTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => values[key] ?? '');
}

function buildSystemPrompt(params: LlmGenerateParams): string {
  const { platform, input, template } = params;
  const base =
    template?.systemPrompt?.trim() ||
    'You are a meticulous social media SEO copywriter. Produce original, useful, non-spammy content in the requested language and tone. Never invent facts, statistics, or claims.';
  const bannedExamples = [...getBannedTags().slice(0, 60), ...platform.bannedExamples].join(', ');
  return [
    base,
    `Platform: ${platform.name} (${platform.id}). Tag style: ${platform.tagStyle}.`,
    `Platform guidance: ${platform.promptGuidance}`,
    `Best practices: ${platform.bestPractices.join('; ')}`,
    `Hard limits: title ${platform.limits.title} characters, description ${platform.limits.description} characters, ${platform.limits.tagsCount} tags maximum, ${platform.limits.hashtagsMin}-${platform.limits.hashtagsMax} hashtags, ${platform.limits.tagsChars} characters of tags.`,
    `Requested language: ${input.language}. Tone: ${input.tone}. Length: ${input.length}.`,
    `NEVER use these banned or spammy hashtags: ${bannedExamples}`,
    'Hashtags must be relevant to the topic. Do not use generic reach-bait tags.',
    STRICT_JSON_SCHEMA,
  ].join('\n');
}

function buildUserPrompt(params: LlmGenerateParams): string {
  const { platform, input, template } = params;
  const values: Record<string, string> = {
    platform: platform.name,
    platformId: platform.id,
    contentType: input.contentType,
    topic: input.topic,
    description: input.description,
    audience: input.audience,
    niche: input.niche,
    language: input.language,
    tone: input.tone,
    keyword: input.keyword,
    length: input.length,
    variation: String(input.variation),
  };
  const defaultTemplate =
    'Create {{length}} {{language}} {{contentType}} SEO content about "{{topic}}". ' +
    'Keyword: "{{keyword}}". Audience: "{{audience}}". Niche: "{{niche}}". Tone: {{tone}}. ' +
    'Variation {{variation}}. Return the required JSON object only.';
  const prompt = renderTemplate(template?.userTemplate?.trim() || defaultTemplate, values);
  if (input.variation > 0) {
    return `${prompt}\nThis is variation ${input.variation}; use different wording and angles from any obvious first draft.`;
  }
  return prompt;
}

/** Calls Claude with a structured JSON contract, validates it, and retries transient failures. */
export async function generateWithLlm(params: LlmGenerateParams): Promise<LlmOutput> {
  if (!env.ANTHROPIC_API_KEY) throw new LlmUnavailableError('ANTHROPIC_API_KEY is not configured');
  if (!env.ANTHROPIC_MODEL) throw new LlmUnavailableError('ANTHROPIC_MODEL is not configured');

  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 0 });
  const model = params.template?.model?.trim() || env.ANTHROPIC_MODEL;
  const maxTokens = params.template?.maxTokens ?? 1600;
  const temperature = params.template?.temperature ?? 0.7;
  let lastError: unknown;

  for (let attempt = 0; attempt <= env.LLM_MAX_RETRIES; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), env.LLM_TIMEOUT_MS);
    try {
      const message = await client.messages.create(
        {
          model,
          max_tokens: maxTokens,
          temperature,
          system: buildSystemPrompt(params),
          messages: [{ role: 'user', content: buildUserPrompt(params) }],
        },
        { signal: controller.signal },
      );

      const text = message.content
        .filter((block): block is { type: 'text'; text: string } => block.type === 'text')
        .map((block) => block.text)
        .join('\n');
      const parsedJson = parseJson<unknown>(stripCodeFences(text));
      if (!parsedJson || typeof parsedJson !== 'object' || Array.isArray(parsedJson)) {
        throw new Error('Claude did not return a JSON object');
      }
      const validated = llmOutputSchema.safeParse(parsedJson);
      if (!validated.success) {
        const paths = validated.error.issues.map((issue) => issue.path.join('.')).join(', ');
        throw new Error(`Claude output failed validation: ${paths}`);
      }
      return validated.data;
    } catch (error) {
      lastError = error;
      logger.warn({ err: error, attempt, model }, 'Claude generation attempt failed');
      if (attempt < env.LLM_MAX_RETRIES) await sleep(env.LLM_RETRY_DELAY_MS * (attempt + 1));
    } finally {
      clearTimeout(timeout);
    }
  }

  const reason = lastError instanceof Error ? lastError.message : 'unknown error';
  throw new LlmUnavailableError(`Claude generation failed after retries: ${reason}`);
}

export interface LlmTestResult {
  ok: boolean;
  preview: string;
  error: string | null;
}

export async function testLlm(platform: PlatformRule, topic: string): Promise<LlmTestResult> {
  const input: GenerateInput = {
    platform: platform.id,
    contentType: 'video',
    topic,
    description: '',
    audience: '',
    niche: platform.name,
    language: 'English',
    tone: 'professional',
    keyword: topic,
    length: 'medium',
    variation: 0,
  };
  try {
    const output = await generateWithLlm({ platform, input });
    return {
      ok: true,
      preview: JSON.stringify({ titles: output.titles.slice(0, 3), description: output.description.slice(0, 240) }),
      error: null,
    };
  } catch (error) {
    return {
      ok: false,
      preview: '',
      error: error instanceof Error ? error.message : 'Unknown LLM error',
    };
  }
}
