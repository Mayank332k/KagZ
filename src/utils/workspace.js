/**
 * Returns true when a workspace node or workspace object is the
 * AI-managed Agent Workspace (read-only for the user).
 */
export function isAgentWorkspace(ws) {
  if (!ws || typeof ws !== 'object') return false;
  return ws.isSystem === true || ws.systemKey === 'agent_workspace' || ws.isSystemWorkspace === true;
}
