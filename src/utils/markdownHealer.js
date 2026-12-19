/**
 * Markdown Healer for Active Streaming
 * 
 * Auto-closes incomplete markdown blocks (code fences, math equations, bold tags)
 * while a stream is actively typing. Prevents visual jumps, parser errors,
 * or layout breaks when a token splits in the middle of a markdown structure.
 */

export function healStreamingMarkdown(text) {
  if (!text || typeof text !== 'string') return '';

  let inCodeBlock = false;
  const lines = text.split('\n');

  // Track code blocks line-by-line
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (trimmed.startsWith('```')) {
      inCodeBlock = !inCodeBlock;
    }
  }

  // Case 1: Unclosed code block
  if (inCodeBlock) {
    return text + '\n```';
  }

  let healed = text;

  // Hold incomplete trailing block markers (e.g. "\n-" or "\n##") until space/text arrives
  healed = healed.replace(/\n(?:[-*+]|\d+\.|#{1,6})$/, '');

  // Hold incomplete trailing markdown link "[label](partial..." until closing ")" arrives
  healed = healed.replace(/\[[^\]\n]{1,60}\]\([^)\n]*$/, '');

  // Hold incomplete trailing single "*" at end of a word (likely first char of "**")
  healed = healed.replace(/(?:^|\s)\*$/, '');

  // Case 2: Unclosed display math ($$)
  const mathBlockMatches = healed.match(/\$\$/g);
  if (mathBlockMatches && mathBlockMatches.length % 2 !== 0) {
    healed += '\n$$';
    return healed;
  }

  // Case 3: Unclosed inline code (single ` outside of code blocks)
  const singleBackticks = healed.match(/(?<!`)`(?!`)/g);
  if (singleBackticks && singleBackticks.length % 2 !== 0) {
    healed += '`';
  }

  // Case 4: Unclosed bold (**)
  const boldMatches = healed.match(/\*\*/g);
  if (boldMatches && boldMatches.length % 2 !== 0) {
    healed += '**';
  }

  return healed;
}
