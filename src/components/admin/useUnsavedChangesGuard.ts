import React, { useCallback, useEffect, useState } from 'react';
import { ConfirmDialog } from '../ui/Primitives';

interface UseUnsavedChangesGuardOptions {
  isDirty: boolean;
  message?: string;
  confirmTitle?: string;
  confirmBody?: string;
  keepEditingLabel?: string;
  discardLabel?: string;
}

export function useUnsavedChangesGuard({
  isDirty,
  message,
  confirmTitle = 'Buang perubahan?',
  confirmBody,
  keepEditingLabel = 'Lanjut Mengedit',
  discardLabel = 'Buang',
}: UseUnsavedChangesGuardOptions) {
  const resolvedBody =
    confirmBody ??
    message ??
    'Perubahan yang kamu buat belum disimpan. Yakin ingin menutup dan membuang perubahan ini?';
  const [showConfirm, setShowConfirm] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  // Browser navigation / tab closing guard
  useEffect(() => {
    if (!isDirty) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      // Modern browsers require returnValue to be set
      e.returnValue = '';
      return '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isDirty]);

  /**
   * Run an action (such as closing a modal or switching a tab).
   * If dirty, opens a ConfirmDialog first; if clean, runs immediately.
   */
  const confirmDiscard = useCallback(
    (action: () => void) => {
      if (!isDirty) {
        action();
        return;
      }
      setPendingAction(() => action);
      setShowConfirm(true);
    },
    [isDirty]
  );

  const handleConfirmDiscard = useCallback(() => {
    setShowConfirm(false);
    const fn = pendingAction;
    setPendingAction(null);
    if (fn) {
      fn();
    }
  }, [pendingAction]);

  const handleCancelDiscard = useCallback(() => {
    setShowConfirm(false);
    setPendingAction(null);
  }, []);

  const DiscardDialog = React.createElement(ConfirmDialog, {
    open: showConfirm,
    title: confirmTitle,
    description: resolvedBody,
    confirmLabel: discardLabel,
    cancelLabel: keepEditingLabel,
    variant: 'danger',
    onConfirm: handleConfirmDiscard,
    onClose: handleCancelDiscard,
  });

  return {
    confirmDiscard,
    DiscardDialog,
    showConfirm,
    setShowConfirm,
  };
}
