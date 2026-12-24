export function isComposioTool(name) {
  return (
    typeof name === 'string' &&
    /(?:composio|manage[_\s]+connections?|multi[_\s]+execute[_\s]+tool|search[_\s]+tools?|get[_\s]+tool[_\s]+schemas?|remote[_\s]+workbench|remote[_\s]+bash[_\s]+tool|\bgmail\b|\bgithub\b|\byoutube\b)/i.test(
      name
    )
  );
}

const COMPOSIO_META_TOOL_REGEX =
  /composio[_\s]+(?:search[_\s]+tools?|manage[_\s]+connections?|get[_\s]+tool[_\s]+schemas?|multi[_\s]+execute[_\s]+tool|remote[_\s]+workbench|remote[_\s]+bash[_\s]+tool)|\b(?:finding tools|checking connections|using connectors|preparing tool|running workspace action|search[_\s]+tools?|manage[_\s]+connections?|multi[_\s]+execute[_\s]+tool)\b/i;

/**
 * Resolves the platform ('gmail' | 'github' | 'youtube' | null) from a tool slug or status text.
 */
export function getComposioPlatform(tool, text = '') {
  const toolStr = String(tool || '');
  const textStr = String(text || '');
  if (COMPOSIO_META_TOOL_REGEX.test(toolStr) || COMPOSIO_META_TOOL_REGEX.test(textStr)) {
    // Only return a platform if an explicit platform tool slug (gmail_*, github_*, youtube_*) is present
    const slugCombined = `${toolStr} ${textStr}`;
    if (/\bgmail_/i.test(slugCombined)) return 'gmail';
    if (/\bgithub_/i.test(slugCombined)) return 'github';
    if (/\byoutube_/i.test(slugCombined)) return 'youtube';
    return null;
  }

  const combined = `${toolStr} ${textStr}`.toLowerCase();
  if (/\bgmail\b|\bgmail[_\s]/.test(combined)) return 'gmail';
  if (/\bgithub\b|\bgithub[_\s]/.test(combined)) return 'github';
  if (/\byoutube\b|\byoutube[_\s]/.test(combined)) return 'youtube';
  return null;
}

const COMPOSIO_LABEL_RULES = [
  // Meta-tools (match both snake_case tool slugs and space-separated status strings)
  [/composio[_\s]+search[_\s]+tools?|\bsearch[_\s]+tools?\b/i, 'Finding tools'],
  [/composio[_\s]+manage[_\s]+connections?|\bmanage[_\s]+connections?\b/i, 'Checking connections'],
  [/composio[_\s]+get[_\s]+tool[_\s]+schemas?|\bget[_\s]+tool[_\s]+schemas?\b/i, 'Preparing tool'],
  [/composio[_\s]+remote[_\s]+workbench|composio[_\s]+remote[_\s]+bash[_\s]+tool|\bremote[_\s]+workbench\b/i, 'Running workspace action'],

  // Gmail
  [/gmail[_\s]+(?:fetch[_\s]+emails?|list[_\s]+messages?|list[_\s]+threads?)/i, 'Checking Gmail'],
  [/gmail[_\s]+(?:fetch[_\s]+message[_\s]+by[_\s]+message[_\s]+id|get[_\s]+message|get[_\s]+thread)/i, 'Reading email'],
  [/gmail[_\s]+(?:create[_\s]+email[_\s]+draft|update[_\s]+draft)/i, 'Drafting email'],
  [/gmail[_\s]+(?:send[_\s]+email|send[_\s]+draft)/i, 'Sending email'],
  [/gmail[_\s]+reply/i, 'Replying to email'],
  [/gmail[_\s]+forward/i, 'Forwarding email'],
  [/gmail[_\s]+(?:move[_\s]+to[_\s]+trash|delete[_\s]+message|delete[_\s]+draft)/i, 'Deleting email'],
  [/gmail[_\s]+(?:list[_\s]+labels?|add[_\s]+label|remove[_\s]+label)/i, 'Organizing Gmail'],

  // GitHub
  [/github[_\s]+(?:list[_\s]+repositories|get[_\s]+a[_\s]+repository)/i, 'Checking GitHub repos'],
  [/github[_\s]+(?:get[_\s]+repository[_\s]+content|search[_\s]+code)/i, 'Reading GitHub code'],
  [/github[_\s]+(?:list[_\s]+issues|get[_\s]+an[_\s]+issue)/i, 'Checking GitHub issues'],
  [/github[_\s]+(?:create[_\s]+an[_\s]+issue|update[_\s]+an[_\s]+issue)/i, 'Updating GitHub issue'],
  [/github[_\s]+(?:list[_\s]+pull[_\s]+requests?|get[_\s]+a[_\s]+pull[_\s]+request)/i, 'Checking pull requests'],
  [/github[_\s]+(?:create[_\s]+a[_\s]+pull[_\s]+request|merge[_\s]+a[_\s]+pull[_\s]+request|update[_\s]+a[_\s]+pull[_\s]+request)/i, 'Updating pull request'],
  [/github[_\s]+(?:list[_\s]+commits|get[_\s]+a[_\s]+commit)/i, 'Checking commits'],

  // YouTube
  [/youtube[_\s]+(?:search[_\s]+you[_\s]+tube|list[_\s]+videos?)/i, 'Searching YouTube'],
  [/youtube[_\s]+(?:get[_\s]+video[_\s]+details|video[_\s]+details)/i, 'Checking YouTube video'],
  [/youtube[_\s]+(?:list[_\s]+channel|get[_\s]+channel)/i, 'Checking YouTube channel'],
  [/youtube[_\s]+(?:list[_\s]+playlists?|list[_\s]+playlist[_\s]+items?)/i, 'Checking YouTube playlists'],
];

/**
 * Maps complex Composio tool slugs / status strings to user-friendly UI labels.
 */
export function getComposioLabel(tool, text = '') {
  const combined = `${tool || ''} ${text || ''}`.trim();
  for (const [pattern, label] of COMPOSIO_LABEL_RULES) {
    if (pattern.test(combined)) return label;
  }

  const platform = getComposioPlatform(tool, text);
  if (platform === 'gmail') return 'Using Gmail';
  if (platform === 'github') return 'Using GitHub';
  if (platform === 'youtube') return 'Using YouTube';

  return 'Using connectors';
}

/**
 * Resolves the semantic stateType from type and descriptive text
 */
export function resolveStateType(type, text) {
  if (isComposioTool(type)) return 'composio';
  if (
    type === 'composio' ||
    type === 'web_search' ||
    type === 'workspace_search' ||
    type === 'search_workspace' ||
    type === 'deep_research' ||
    type === 'reconnecting' ||
    type === 'task_management' ||
    type === 'manage_tasks' ||
    type === 'manage_pages' ||
    type === 'page_management' ||
    type === 'remembering' ||
    type === 'user_memory' ||
    type === 'memory'
  ) {
    if (type === 'manage_tasks') return 'task_management';
    if (type === 'manage_pages') return 'page_management';
    if (type === 'search_workspace') return 'workspace_search';
    if (type === 'user_memory') return 'remembering';
    return type;
  }
  if (!text) return 'thinking';
  const lower = text.toLowerCase();
  if (isComposioTool(lower) || lower.includes('using connectors')) {
    return 'composio';
  }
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
    if (
      action === 'save' ||
      action === 'forget' ||
      sType === 'memory' ||
      /\b(?:memoriz|saving|updated? memory|forget)\b/.test(rawStatus)
    ) {
      return 'Updating memory';
    }
    return 'Recalling';
  }
  if (tool === 'web_search' || sType === 'web_search') return 'Searching';
  if (tool === 'search_workspace' || sType === 'workspace_search') return 'Searching';
  if (tool === 'deep_research' || sType === 'deep_research' || sType === 'research') return 'Researching';
  if (tool === 'manage_tasks' || sType === 'task_management') return 'Managing Task';
  if (tool === 'manage_pages' || sType === 'page_management') return 'Managing Pages';
  if (tool === 'kagz_info') return 'Checking';
  if (tool === 'ask_user') return 'Asking';
  if (
    isComposioTool(tool) ||
    sType === 'composio' ||
    isComposioTool(rawStatus) ||
    rawStatus.includes('using connectors')
  ) {
    return getComposioLabel(tool, rawStatus);
  }

  if (sType === 'reconnecting' || /\breconnect/.test(rawStatus)) return 'Reconnecting';
  if (/\bwrit/.test(rawStatus)) return 'Writing';
  if (/\bread/.test(rawStatus)) return 'Reading';
  if (/\bsearch/.test(rawStatus)) return 'Searching';
  if (/\bremember|recall/.test(rawStatus)) return 'Recalling';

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
