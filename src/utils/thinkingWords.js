/**
 * Meaningful status words/phrases shown after a short 1s delay while the
 * assistant is waiting for the first backend event after a query is submitted.
 *
 * Order here is irrelevant: the hook that consumes this list shuffles it with
 * Fisher-Yates on every cycle, so the on-screen order is always fresh.
 */
export const THINKING_WORDS = [
  'Understanding',
  'Taking it in',
  'Breaking it down',
  'Reading the context',
  'Thinking through',
  'Musing',
  'Connecting the dots',
  'Weighing options',
  'Sorting it out',
  'Working it out',
  'Figuring it out',
  'Getting to the point',
  'Putting it together',
  'Framing the answer',
];
