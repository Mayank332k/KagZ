/**
 * Authentic LLM processing status phrases shown after a 1s delay while
 * waiting for the first backend event after a query is submitted.
 *
 * Order here is irrelevant: the hook that consumes this list shuffles it with
 * Fisher-Yates on every cycle, so the on-screen order is always fresh.
 */
export const THINKING_WORDS = [
  'Understanding your request',
  'Reading the context',
  'Breaking down the problem',
  'Analyzing the details',
  'Evaluating approaches',
  'Reasoning through it',
  'Connecting relevant context',
  'Checking edge cases',
  'Synthesizing information',
  'Organizing key points',
  'Structuring the response',
  'Drafting the answer',
  'Refining the explanation',
  'Verifying accuracy',
];
