import { detectSuggestedConnectors } from '../../utils/composio';
import ToolkitIcon from './ToolkitIcon';

/**
 * Rounded "Suggested connector" card rendered in chat when the assistant
 * prompts the user to connect an unconnected app (Gmail, GitHub, YouTube).
 */
export default function SuggestedConnectorCard({
  toolkit,
  name,
  connected = false,
  configured = true,
  isConnecting = false,
  onConnect,
  onUse,
}) {
  const displayName = name || toolkit;

  return (
    <div className="mt-2.5 w-full max-w-[330px] rounded-[24px] border border-black/[0.08] dark:border-white/[0.12] bg-[#f4f4f5] dark:bg-[#232323] px-4 py-3.5 select-none">
      <div className="text-[13.5px] font-medium tracking-[-0.01em] text-[var(--c-text-primary)] mb-2.5">
        Suggested connector
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative w-7 h-7 rounded-[7px] bg-white border border-black/[0.06] flex items-center justify-center shrink-0">
            <ToolkitIcon toolkit={toolkit} className="w-4 h-4 !text-[#181717]" />
            {connected && (
              <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#22c55e] text-white ring-2 ring-[#f4f4f5] dark:ring-[#232323] flex items-center justify-center">
                <svg
                  width="9"
                  height="9"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </span>
            )}
          </div>
          <div className="min-w-0 flex flex-col">
            <span className="text-[14px] font-normal leading-tight text-[var(--c-text-primary)] truncate">
              {displayName}
            </span>
            {connected && (
              <span className="text-[11.5px] font-medium leading-tight text-[#22c55e] mt-0.5">
                Connected
              </span>
            )}
          </div>
        </div>

        {!configured ? (
          <span className="px-3.5 py-1.5 rounded-full text-[12.5px] font-medium bg-black/[0.06] dark:bg-white/[0.08] text-[var(--c-text-tertiary)] shrink-0">
            Unavailable
          </span>
        ) : connected ? (
          <button
            type="button"
            onClick={() => onUse?.(toolkit, displayName)}
            className="inline-flex items-center justify-center px-4 py-1.5 rounded-full text-[13px] font-medium bg-black/[0.08] text-[#18181b] hover:bg-black/[0.13] dark:bg-[#3f3f42] dark:text-white dark:hover:bg-[#525256] transition-colors cursor-pointer shrink-0"
          >
            Use
          </button>
        ) : (
          <button
            type="button"
            disabled={isConnecting}
            onClick={() => onConnect?.(toolkit)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-full text-[13px] font-medium bg-[#18181b] text-white hover:bg-[#27272a] dark:bg-[#ececec] dark:text-[#111111] dark:hover:bg-white disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
          >
            {isConnecting ? (
              <>
                <span className="material-symbols-outlined text-[14px] animate-spin leading-none">
                  progress_activity
                </span>
                <span>Connecting...</span>
              </>
            ) : (
              'Connect'
            )}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Renders "Suggested connector" cards below an assistant message when the reply
 * indicates an unconnected toolkit (Gmail, GitHub, YouTube) or includes an OAuth URL.
 */
export function AssistantSuggestedConnectors({
  content,
  isStreaming = false,
  composio,
  onError,
  onUse,
}) {
  if (isStreaming || !content || !composio) return null;

  const suggestions = detectSuggestedConnectors(content, composio.connections);
  if (suggestions.length === 0) return null;

  const handleConnect = async (toolkit, oauthUrl) => {
    const res = await composio.connectToolkit(toolkit, oauthUrl);
    if (!res?.ok && onError) {
      onError(res?.message || `Failed to connect ${toolkit}`);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {suggestions.map((item) => (
        <SuggestedConnectorCard
          key={item.toolkit}
          toolkit={item.toolkit}
          name={item.name}
          connected={item.connected}
          configured={composio.configured}
          isConnecting={composio.connectingToolkit === item.toolkit}
          onConnect={() => handleConnect(item.toolkit, item.oauthUrl)}
          onUse={onUse}
        />
      ))}
    </div>
  );
}
