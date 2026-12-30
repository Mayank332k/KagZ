// Chat model catalog shared by the composer and the chat context.
// `value` is sent to the backend, which routes it to the right provider.

export const CHAT_MODELS = [
  {
    value: 'ministral-14b-latest',
    tier: 'lite',
    provider: 'mistral',
    maxTokens: 8192,
    defaultReasoning: null,
    label: 'kagZ lite',
    subtitle: 'Fastest everyday',
    description: 'Fast answers for everyday questions and tasks',
    iconColor: '#38bdf8',
    speed: 5,
    intelligence: 3,
  },
  {
    value: 'nvidia/nemotron-3.5-lightning:free',
    tier: 'flash',
    provider: 'openrouter',
    maxTokens: 8192,
    defaultReasoning: { enabled: true, effort: 'low' },
    label: 'kagZ flash',
    subtitle: 'Blazing speed',
    badge: 'New',
    description: 'Ultra-fast processing for quick responses',
    iconColor: '#10b981',
    speed: 5,
    intelligence: 4,
  },
  {
    value: 'sarvam-105b',
    tier: 'pro',
    provider: 'sarvam',
    maxTokens: 16384,
    defaultReasoning: { reasoning_effort: 'low' },
    label: 'kagZ pro',
    subtitle: 'Advanced reasoning',
    description: 'Advanced reasoning and deep problem solving',
    iconColor: '#a855f7',
    speed: 4,
    intelligence: 4,
  },
  {
    value: 'gemini-3.5-flash-lite',
    tier: 'max',
    provider: 'gemini',
    maxTokens: 16384,
    defaultReasoning: { reasoning_effort: 'low' },
    label: 'kagZ max',
    subtitle: 'Most capable',
    description: 'Maximum capability with massive 1M context window',
    iconColor: '#f97316',
    speed: 3,
    intelligence: 5,
  },
];

const DEFAULT_CHAT_MODEL = 'sarvam-105b';

// Older clients may still have one of these IDs cached in localStorage.
const LEGACY_MODEL_ALIASES = {
  'nvidia/nemotron-3.5-lightning-30b-a3b': 'ministral-14b-latest',
  'qwen/qwen4-35b-a3b': 'ministral-14b-latest',
  'nvidia/qwen4-35b-a3b': 'ministral-14b-latest',
  'qwen4-35b': 'ministral-14b-latest',
  'meta/llama-3.2-11b-vision-instruct': 'ministral-14b-latest',
  'nvidia/nemotron-3.5-bolt-e4b': 'ministral-14b-latest',
  'kag-lite': 'ministral-14b-latest',
  'kagz-lite': 'ministral-14b-latest',
  lite: 'ministral-14b-latest',
  'sarvam-105b-conversations': 'sarvam-105b',
  'nvidia/nemotron-3-super-120b-a12b': 'sarvam-105b',
  'kag-pro': 'sarvam-105b',
  'kagz-pro': 'sarvam-105b',
  pro: 'sarvam-105b',
  'openrouter/free': 'nvidia/nemotron-3.5-lightning:free',
  'kagz-flash': 'nvidia/nemotron-3.5-lightning:free',
  'kagz-pro-flash': 'nvidia/nemotron-3.5-lightning:free',
  'kag-pro-flash': 'nvidia/nemotron-3.5-lightning:free',
  'kag-flash': 'nvidia/nemotron-3.5-lightning:free',
  flash: 'nvidia/nemotron-3.5-lightning:free',
  'nvidia/nemotron-3-ultra-550b-a55b': 'gemini-3.5-flash-lite',
  'gemini-3.5-flash': 'gemini-3.5-flash-lite',
  'gemini-flash': 'gemini-3.5-flash-lite',
  'kag-max': 'gemini-3.5-flash-lite',
  max: 'gemini-3.5-flash-lite',
  'kagz-max': 'gemini-3.5-flash-lite',
};

export function normalizeChatModel(value) {
  const migrated = LEGACY_MODEL_ALIASES[value] || value;
  const isKnown = CHAT_MODELS.some((model) => model.value === migrated);
  return isKnown ? migrated : DEFAULT_CHAT_MODEL;
}
