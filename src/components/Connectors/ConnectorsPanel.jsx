import { useState } from 'react';
import { useComposioConnections } from '../../hooks/useComposioConnections';
import { COMPOSIO_TOOLKITS } from '../../utils/composio';
import ToolkitIcon from './ToolkitIcon';
import { useToast } from '../../context/ToastContext';
import ActionModal from '../UI/ActionModal';
import ConnectorsIcon from '../UI/ConnectorsIcon';

/**
 * Settings panel for managing Composio app connectors (Gmail, GitHub, YouTube).
 */
export default function ConnectorsPanel() {
  const { showToast } = useToast();
  const {
    connections,
    configured,
    loading,
    error,
    connectingToolkit,
    disconnectingId,
    refresh,
    connectToolkit,
    disconnectToolkit,
  } = useComposioConnections({ enabled: true });

  const [pendingDisconnect, setPendingDisconnect] = useState(null);

  const handleConnect = async (toolkit) => {
    const result = await connectToolkit(toolkit);
    if (!result.ok) {
      showToast(result.message || `Failed to connect ${toolkit}`, 'error');
    }
  };

  const handleConfirmDisconnect = async () => {
    if (!pendingDisconnect) return;
    const { connectionId, name } = pendingDisconnect;
    setPendingDisconnect(null);
    const result = await disconnectToolkit(connectionId);
    if (result.ok) {
      showToast(`${name} disconnected`, 'success');
    } else {
      showToast(result.message || `Failed to disconnect ${name}`, 'error');
    }
  };

  return (
    <div className="flex flex-col max-w-[680px] w-full mx-auto select-none">
      {/* Header */}
      <div className="flex items-center justify-between pb-3">
        <div>
          <div className="flex items-center gap-2">
            <ConnectorsIcon size={16} className="shrink-0 text-[var(--c-text-primary)]" />
            <h3 className="text-[13.5px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)]">
              Connectors
            </h3>
          </div>
          <p className="text-[12px] max-md:text-[12.5px] text-[var(--c-text-secondary)] mt-0.5">
            Connect your apps so KagZ AI can search and act on your behalf in chat
          </p>
        </div>

        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          title="Refresh connections"
          className="flex items-center gap-1.5 px-2.5 h-8 rounded-[6px] text-[12.5px] font-medium text-[var(--c-text-secondary)] hover:text-[var(--c-text-primary)] hover:bg-[var(--ca-hover)] disabled:opacity-40 transition-colors cursor-pointer shrink-0"
        >
          <span
            className={`material-symbols-outlined text-[16px] leading-none ${
              loading ? 'animate-spin' : ''
            }`}
          >
            refresh
          </span>
          <span className="max-sm:hidden">Refresh</span>
        </button>
      </div>

      {/* Unavailable banner when backend Composio integration is not configured */}
      {!configured && !loading && (
        <div className="mt-4 flex items-start gap-3 p-3.5 rounded-[10px] border border-amber-500/25 bg-amber-500/10 text-[12.5px] text-[var(--c-text-primary)]">
          <span className="material-symbols-outlined text-[18px] text-amber-500 shrink-0 mt-0.5">
            info
          </span>
          <div>
            <div className="font-medium">Connectors are currently unavailable</div>
            <p className="text-[var(--c-text-secondary)] mt-0.5">
              App integrations are not configured on the server yet. Contact your administrator to enable Composio.
            </p>
          </div>
        </div>
      )}

      {/* Error State */}
      {error && !loading && (
        <div className="mt-4 flex items-center justify-between gap-3 p-3.5 rounded-[10px] border border-red-500/25 bg-red-500/10 text-[12.5px]">
          <div className="flex items-center gap-2.5 text-red-600 dark:text-red-400">
            <span className="material-symbols-outlined text-[18px] shrink-0">
              error
            </span>
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={refresh}
            className="px-3 py-1 rounded-[6px] text-[12px] font-medium bg-red-500/15 text-red-600 dark:text-red-300 hover:bg-red-500/25 transition-colors cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && connections.every((c) => !c.connected) ? (
        <div className="mt-3 flex flex-col divide-y divide-[var(--c-border-hairline)]">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center justify-between py-4 animate-pulse">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-[9px] bg-black/[0.06] dark:bg-white/[0.08]" />
                <div className="space-y-1.5">
                  <div className="w-24 h-3.5 rounded bg-black/[0.06] dark:bg-white/[0.08]" />
                  <div className="w-44 h-3 rounded bg-black/[0.04] dark:bg-white/[0.05]" />
                </div>
              </div>
              <div className="w-20 h-8 rounded-[7px] bg-black/[0.06] dark:bg-white/[0.08]" />
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-1 flex flex-col divide-y divide-[var(--c-border-hairline)]">
          {connections.map((item) => {
            const key = String(item.toolkit).toLowerCase();
            const meta = COMPOSIO_TOOLKITS[key] || {
              toolkit: key,
              name: item.name || key,
              description: '',
            };
            const isConnected = Boolean(item.connected);
            const isConnecting = connectingToolkit === key;
            const isDisconnecting = disconnectingId && disconnectingId === item.connectionId;

            return (
              <div
                key={key}
                className="flex items-center justify-between gap-3 py-3.5"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-[9px] bg-white border border-black/[0.08] dark:border-white/[0.1] flex items-center justify-center shrink-0 shadow-xs">
                    <ToolkitIcon toolkit={key} className="w-5 h-5 !text-[#181717]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[14px] font-medium text-[var(--c-text-primary)]">
                        {item.name || meta.name}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${
                          isConnected
                            ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                            : 'bg-black/[0.05] dark:bg-white/[0.07] text-[var(--c-text-tertiary)]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isConnected ? 'bg-emerald-500' : 'bg-current opacity-50'
                          }`}
                        />
                        {isConnected ? 'Connected' : 'Not connected'}
                      </span>
                    </div>
                    {meta.description && (
                      <p className="text-[12px] text-[var(--c-text-secondary)] mt-0.5 line-clamp-2 sm:truncate">
                        {meta.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!configured ? (
                    <button
                      type="button"
                      disabled
                      className="px-3.5 h-8 rounded-[7px] text-[12.5px] font-medium bg-black/[0.05] dark:bg-white/[0.06] text-[var(--c-text-tertiary)] cursor-not-allowed"
                    >
                      Unavailable
                    </button>
                  ) : isConnected ? (
                    <button
                      type="button"
                      disabled={Boolean(isDisconnecting)}
                      onClick={() =>
                        setPendingDisconnect({
                          connectionId: item.connectionId,
                          name: item.name || meta.name,
                        })
                      }
                      className="px-3.5 h-8 rounded-[7px] text-[12.5px] font-medium bg-[#FF3B30] hover:bg-[#e0342b] dark:bg-[#FF453A] dark:hover:bg-[#ff5a50] text-white disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {isDisconnecting ? 'Disconnecting...' : 'Disconnect'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isConnecting}
                      onClick={() => handleConnect(key)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 h-8 rounded-[7px] text-[12.5px] font-medium bg-[var(--c-text-primary)] text-[var(--c-surface)] hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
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
          })}
        </div>
      )}

      {/* Disconnect Confirmation Modal */}
      <ActionModal
        isOpen={Boolean(pendingDisconnect)}
        onClose={() => setPendingDisconnect(null)}
        type="confirm"
        title={`Disconnect ${pendingDisconnect?.name || 'app'}?`}
        description={`KagZ AI will no longer be able to access your ${pendingDisconnect?.name || 'app'} account until you reconnect it.`}
        confirmText="Disconnect"
        cancelText="Cancel"
        isDanger
        onConfirm={handleConfirmDisconnect}
      />
    </div>
  );
}
