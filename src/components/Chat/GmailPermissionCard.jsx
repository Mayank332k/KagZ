import { useState } from 'react';
import { motion } from 'framer-motion';
import ToolkitIcon from '../Connectors/ToolkitIcon';

/**
 * GmailPermissionCard
 *
 * Dedicated approval UI for Gmail send / reply / forward / trash / delete actions
 * emitted by the backend permission guard via `ask_user` with `approval.kind === "gmail_permission"`.
 */
export default function GmailPermissionCard({
  approval,
  question,
  onApprove,
  onCancel,
}) {
  const [submittedAction, setSubmittedAction] = useState(null); // 'approve' | 'cancel' | null

  const isDelete = approval?.actionType === 'delete';
  const actions = Array.isArray(approval?.actions) ? approval.actions : [];
  const primary = actions[0] || {};
  const isDisabled = submittedAction !== null;

  const handleApprove = () => {
    if (isDisabled) return;
    setSubmittedAction('approve');
    onApprove?.();
  };

  const handleCancel = () => {
    if (isDisabled) return;
    setSubmittedAction('cancel');
    onCancel?.();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 6 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      className={`w-full rounded-[20px] border overflow-hidden select-none shadow-sm ${
        isDelete
          ? 'border-red-500/25 bg-[#fdf6f6] dark:bg-[#23191a]'
          : 'border-black/[0.08] dark:border-white/[0.1] bg-[#f7f7f8] dark:bg-[#1c1c1e]'
      }`}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4.5 py-3 border-b border-black/[0.06] dark:border-white/[0.08]">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`material-symbols-outlined text-[18px] leading-none shrink-0 ${
              isDelete
                ? 'text-red-500'
                : 'text-[var(--c-text-secondary)]'
            }`}
          >
            {isDelete ? 'delete' : 'mail'}
          </span>
          <span
            className={`text-[14px] font-medium truncate ${
              isDelete
                ? 'text-red-600 dark:text-red-400'
                : 'text-[var(--c-text-primary)]'
            }`}
          >
            {isDelete ? 'Delete Email' : 'Send Email'}
          </span>
        </div>

        <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--c-text-tertiary)] shrink-0">
          <ToolkitIcon toolkit="gmail" className="w-3.5 h-3.5" />
          <span>Gmail</span>
        </span>
      </div>

      {/* Action Details */}
      <div className="px-4.5 py-3 text-[13.5px]">
        {actions.length > 0 ? (
          <div className="flex flex-col gap-3">
            {actions.map((act, idx) => (
              <div
                key={act.messageId || `${act.toolSlug || 'act'}-${idx}`}
                className={
                  idx > 0
                    ? 'pt-3 border-t border-black/[0.06] dark:border-white/[0.08]'
                    : ''
                }
              >
                {act.to && (
                  <div className="flex items-center gap-2.5 pb-2.5 border-b border-black/[0.06] dark:border-white/[0.08]">
                    <span className="text-[12.5px] text-[var(--c-text-tertiary)] shrink-0">
                      To
                    </span>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[13px] bg-black/[0.06] dark:bg-white/[0.09] text-[var(--c-text-primary)] truncate max-w-full">
                      {act.to}
                    </span>
                  </div>
                )}

                {act.subject && (
                  <div className="py-2.5 border-b border-black/[0.06] dark:border-white/[0.08] text-[14px] font-medium text-[var(--c-text-primary)]">
                    {act.subject}
                  </div>
                )}

                {act.bodyPreview && (
                  <div className="pt-2.5 text-[13.5px] leading-relaxed text-[var(--c-text-secondary)] whitespace-pre-wrap break-words max-h-[140px] overflow-y-auto custom-scrollbar">
                    {act.bodyPreview}
                  </div>
                )}

                {isDelete && act.messageId && (
                  <div className="pt-2 flex items-center gap-2 text-[12px] text-[var(--c-text-tertiary)]">
                    <span>Message ID:</span>
                    <code className="px-1.5 py-0.5 rounded bg-black/[0.05] dark:bg-white/[0.07] font-mono text-[11.5px] text-[var(--c-text-secondary)]">
                      {act.messageId}
                    </code>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          question && (
            <p className="text-[var(--c-text-secondary)] leading-relaxed">
              {question}
            </p>
          )
        )}

        {isDelete && !primary.bodyPreview && question && (
          <p className="mt-2 text-[12.5px] text-red-600/90 dark:text-red-400/90">
            {question}
          </p>
        )}
      </div>

      {/* Bottom Action Bar */}
      <div className="flex items-center justify-between gap-3 px-4.5 py-3 border-t border-black/[0.06] dark:border-white/[0.08]">
        <button
          type="button"
          disabled={isDisabled}
          onClick={handleCancel}
          className="px-4 py-1.5 rounded-full text-[13px] font-medium text-[var(--c-text-secondary)] hover:text-[var(--c-text-primary)] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          {submittedAction === 'cancel' ? 'Cancelled' : 'Cancel'}
        </button>

        <button
          type="button"
          disabled={isDisabled}
          onClick={handleApprove}
          className={`inline-flex items-center justify-center gap-2 px-4 py-1.5 rounded-full text-[13px] font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer ${
            isDelete
              ? 'bg-red-600 text-white hover:bg-red-700'
              : 'bg-[#18181b] text-white hover:bg-[#27272a] dark:bg-[#2c2c30] dark:text-white dark:hover:bg-[#3a3a40] border border-black/[0.08] dark:border-white/[0.1]'
          }`}
        >
          {!isDelete && <ToolkitIcon toolkit="gmail" className="w-4 h-4 shrink-0" />}
          <span>
            {submittedAction === 'approve'
              ? isDelete
                ? 'Deleting...'
                : 'Sending...'
              : isDelete
                ? 'Approve Delete'
                : 'Send via Gmail'}
          </span>
        </button>
      </div>
    </motion.div>
  );
}
