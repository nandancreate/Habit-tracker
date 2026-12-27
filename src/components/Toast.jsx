import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

export default function Toast({ toast, onDismiss }) {
  const actionHandler = toast?.onAction || toast?.onUndo;
  const actionLabel = toast?.actionLabel || (toast?.onUndo ? 'Undo' : null);

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.id ?? toast.message}
          className="toast"
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          <span>{toast.message}</span>
          {actionLabel && actionHandler && (
            <button
              type="button"
              className="toast-undo"
              onClick={() => {
                actionHandler();
                onDismiss?.();
              }}
            >
              {actionLabel}
            </button>
          )}
          {onDismiss && (
            <button
              type="button"
              className="toast-undo"
              style={{ color: 'var(--paper-muted)', padding: 2 }}
              onClick={onDismiss}
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
