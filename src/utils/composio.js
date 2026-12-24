export const COMPOSIO_TOOLKITS = {
  gmail: {
    toolkit: 'gmail',
    name: 'Gmail',
    description: 'Read, search, and manage your emails and drafts',
  },
  github: {
    toolkit: 'github',
    name: 'GitHub',
    description: 'Browse repositories, issues, pull requests, and code',
  },
  youtube: {
    toolkit: 'youtube',
    name: 'YouTube',
    description: 'Search videos, channels, and playlists',
  },
};

export const DEFAULT_COMPOSIO_CONNECTIONS = [
  { toolkit: 'gmail', name: 'Gmail', connected: false, connectionId: null, status: 'NOT_CONNECTED' },
  { toolkit: 'github', name: 'GitHub', connected: false, connectionId: null, status: 'NOT_CONNECTED' },
  { toolkit: 'youtube', name: 'YouTube', connected: false, connectionId: null, status: 'NOT_CONNECTED' },
];

const TOOLKIT_PATTERNS = [
  { toolkit: 'gmail', regex: /\b(gmail|google\s*mail|e-?mails?|inbox|mails?)\b/i },
  { toolkit: 'github', regex: /\b(github|git\s*hub|pull\s*requests?|repositories|repos?)\b/i },
  { toolkit: 'youtube', regex: /\b(youtube|yt)\b/i },
];

const CONNECT_INTENT_REGEX =
  /\b(not\s+connected|isn['’]?t\s+connected|connect\s+(?:your|the)|link\s+(?:your|the)|authorize|authorise|authenticate|oauth|grant\s+access|connect\s+account|haven['’]?t\s+connected|need(?:s)?\s+to\s+(?:be\s+)?connect(?:ed)?|please\s+connect)\b/i;

const COMPOSIO_URL_REGEX =
  /https?:\/\/[^\s)>"']*composio[^\s)>"']*/i;

/**
 * Detects whether an assistant message is prompting the user to connect
 * Gmail, GitHub, or YouTube, and returns matching suggested connectors.
 */
export function detectSuggestedConnectors(text, connections = []) {
  if (!text || typeof text !== 'string') return [];

  const oauthMatch = text.match(COMPOSIO_URL_REGEX);
  const hasConnectIntent = CONNECT_INTENT_REGEX.test(text) || Boolean(oauthMatch);
  if (!hasConnectIntent) return [];

  const connectionMap = new Map(
    (connections || []).map((c) => [String(c.toolkit).toLowerCase(), c])
  );

  const suggestions = [];
  for (const { toolkit, regex } of TOOLKIT_PATTERNS) {
    if (!regex.test(text)) continue;
    const existing = connectionMap.get(toolkit);

    const meta = COMPOSIO_TOOLKITS[toolkit];
    const isConnected = Boolean(
      existing?.connected || String(existing?.status || '').toUpperCase() === 'ACTIVE'
    );
    suggestions.push({
      toolkit,
      name: existing?.name || meta.name,
      connected: isConnected,
      oauthUrl: oauthMatch ? oauthMatch[0] : null,
    });
  }

  return suggestions;
}
