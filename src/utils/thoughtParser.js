/**
 * Resolves the semantic stateType from type and descriptive text
 */
export function resolveStateType(type, text) {
  if (
    type === 'web_search' ||
    type === 'workspace_search' ||
    type === 'search_workspace' ||
    type === 'deep_research' ||
    type === 'reconnecting' ||
    type === 'task_management' ||
    type === 'manage_tasks' ||
    type === 'remembering' ||
    type === 'user_memory' ||
    type === 'memory'
  ) {
    if (type === 'manage_tasks') return 'task_management';
    if (type === 'search_workspace') return 'workspace_search';
    if (type === 'user_memory') return 'remembering';
    return type;
  }
  if (!text) return 'thinking';
  const lower = text.toLowerCase();
  if (lower.includes('remember') || lower.includes('memory') || lower.includes('yaad')) {
    return 'remembering';
  }
  if (lower.includes('reconnect') || lower.includes('trying to reconnect') || lower.includes('wifi')) {
    return 'reconnecting';
  }
  if (
    lower.includes('task') ||
    lower.includes('fetching your task') ||
    lower.includes('creating task') ||
    lower.includes('updating task') ||
    lower.includes('deleting task') ||
    lower.includes('managing task') ||
    lower.includes('kanban')
  ) {
    return 'task_management';
  }
  if (
    lower.includes('file') ||
    lower.includes('workspace') ||
    lower.includes('note') ||
    lower.includes('document')
  ) {
    return 'workspace_search';
  }
  if (
    lower.includes('web') ||
    lower.includes('google') ||
    lower.includes('internet') ||
    lower.includes('search')
  ) {
    return 'web_search';
  }
  return 'thinking';
}

/**
 * Returns a compact 1-2 word live status label for a running tool step or status.
 */
export function getCompactActionLabel({ step, fallbackStep, status, stateType } = {}) {
  const target = step || fallbackStep;
  const tool = (target?.tool || '').toLowerCase();
  const action = (target?.action || '').toLowerCase();
  const sType = (target?.stateType || stateType || '').toLowerCase();
  const rawStatus = typeof status === 'string' ? status.trim().toLowerCase() : '';

  if (tool === 'user_memory' || sType === 'memory' || sType === 'remembering') {
    if (action === 'save' || sType === 'memory' || /\b(?:memoriz|saving|updated memory)\b/.test(rawStatus)) {
      return 'Memorizing';
    }
    if (action === 'forget' || /\bforget/.test(rawStatus)) {
      return 'Forgetting';
    }
    return 'Remembering';
  }
  if (tool === 'web_search' || sType === 'web_search') return 'Searching';
  if (tool === 'search_workspace' || sType === 'workspace_search') return 'Searching';
  if (tool === 'deep_research' || sType === 'deep_research' || sType === 'research') return 'Researching';
  if (tool === 'manage_tasks' || sType === 'task_management') return 'Managing Task';
  if (tool === 'kagz_info') return 'Checking';
  if (tool === 'ask_user') return 'Asking';

  if (sType === 'reconnecting' || /\breconnect/.test(rawStatus)) return 'Reconnecting';
  if (/\bwrit/.test(rawStatus)) return 'Writing';
  if (/\bread/.test(rawStatus)) return 'Reading';
  if (/\bsearch/.test(rawStatus)) return 'Searching';
  if (/\bremember|recall/.test(rawStatus)) return 'Remembering';

  return 'Working';
}

/**
 * Parses <think>...</think>, <thought>...</thought>, <thinking>...</thinking>,
 * <reasoning>...</reasoning>, <plan>...</plan> tags from content.
 * Gracefully handles unclosed tags during active streaming and strips
 * leading meta-planning monologues if any leaked through.
 */
export function parseThoughtAndContent(rawContent) {
  if (!rawContent || typeof rawContent !== 'string') {
    return { thoughts: [], finalContent: '', isThinkingTagActive: false };
  }

  const thoughts = [];
  let content = rawContent;
  let isThinkingTagActive = false;

  // 1. Match closed thought tags with optional attributes: <think>, <thought>, <thinking>, <reasoning>, <plan>
  const closedRegex = /<(?:think|thought|thinking|reasoning|plan)(?:\s+[^>]*)?>([\s\S]*?)<\/(?:think|thought|thinking|reasoning|plan)>/gi;
  let match;
  while ((match = closedRegex.exec(content)) !== null) {
    if (match[1] && match[1].trim()) {
      thoughts.push(match[1].trim());
    }
  }
  content = content.replace(closedRegex, '');

  // 2. Check for unclosed opening tag at the tail (during streaming)
  const openRegex = /<(?:think|thought|thinking|reasoning|plan)(?:\s+[^>]*)?>([\s\S]*)$/i;
  const openMatch = openRegex.exec(content);
  if (openMatch) {
    isThinkingTagActive = true;
    if (openMatch[1] && openMatch[1].trim()) {
      thoughts.push(openMatch[1].trim());
    }
    content = content.replace(openRegex, '');
  }

  return {
    thoughts,
    finalContent: content.trimStart(),
    isThinkingTagActive,
  };
}
