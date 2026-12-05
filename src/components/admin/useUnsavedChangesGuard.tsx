import React, { useCallback, useEffect, useId, useMemo, useState, useSyncExternalStore } from 'react';
import { ConfirmDialog } from '../ui/Primitives';

// ---------------------------------------------------------------------------
// Global registry of dirty form scopes (R22.10, design §9 EC-10)
// Every useUnsavedChangesGuard registers its scope here. The admin navigation
// guard subscribes so switching section or logging out with unsaved edits asks
// first instead of silently discarding typed work.
// ---------------------------------------------------------------------------
const dirtyScopes = new Set<string>();
const scopeListeners = new Set<() => void>();

function emitDirtyChange(): void {
  for (const listener of scopeListeners) listener();
}

export function setScopeDirty(key: string, dirty: boolean): void {
  const had = dirtyScopes.has(key);
  if (had === dirty) return;
  if (dirty) dirtyScopes.add(key);
  else dirtyScopes.delete(key);
  emitDirtyChange();
}

function subscribeDirtyScopes(listener: () => void): () => void {
  scopeListeners.add(listener);
  return () => {
    scopeListeners.delete(listener);
  };
}

function hasDirtyScopes(): boolean {
  return dirtyScopes.size > 0;
}

function getServerSnapshot(): boolean {
  return false;
}

/** True while any admin form reports unsaved changes. */
export function useHasDirtyScopes(): boolean {
  return useSyncExternalStore(subscribeDirtyScopes, hasDirtyScopes, getServerSnapshot);
}

interface UseUnsavedChangesGuardOptions {
  isDirty: boolean;
  /** Register this form in the global registry so admin navigation asks before leaving. Default true. */
  registerScope?: boolean;
  message?: string;
  confirmTitle?: string;
  confirmBody?: string;
  keepEditingLabel?: string;
  discardLabel?: string;
}

export function useUnsavedChangesGuard({
  isDirty,
  registerScope = true,
  confirmTitle = 'Buang perubahan?',
  confirmBody = 'Perubahan yang kamu buat belum disimpan. Yakin ingin menutup dan membuang perubahan ini?',
  keepEditingLabel = 'Lanjut Mengedit',
  discardLabel = 'Buang',
}: UseUnsavedChangesGuardOptions) {
  const scopeKey = useId();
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

  // Global registry: lets the admin navigation guard know about this form
  useEffect(() => {
    setScopeDirty(scopeKey, registerScope && isDirty);
    return () => setScopeDirty(scopeKey, false);
  }, [scopeKey, registerScope, isDirty]);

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
    if (pendingAction) {
      pendingAction();
      setPendingAction(null);
    }
  }, [pendingAction]);

  const handleCancelDiscard = useCallback(() => {
    setShowConfirm(false);
    setPendingAction(null);
  }, []);

  const DiscardDialog = (
    <ConfirmDialog
      open={showConfirm}
      title={confirmTitle}
      description={confirmBody}
      confirmLabel={discardLabel}
      cancelLabel={keepEditingLabel}
      variant="danger"
      onConfirm={handleConfirmDiscard}
      onClose={handleCancelDiscard}
    />
  );

  return {
    confirmDiscard,
    DiscardDialog,
    showConfirm,
    setShowConfirm,
  };
}

/** Admin-level guard: asks before switching section or logging out while any form is dirty. */
export function useNavigationGuard() {
  const anyDirty = useHasDirtyScopes();
  return useUnsavedChangesGuard({
    isDirty: anyDirty,
    registerScope: false,
    confirmTitle: 'Tinggalkan halaman ini?',
    confirmBody:
      'Ada perubahan yang belum disimpan di halaman ini. Pindah halaman sekarang akan membuang perubahan tersebut.',
    keepEditingLabel: 'Tetap Di Sini',
    discardLabel: 'Tinggalkan & Buang',
  });
}

/**
 * Dirty detection for inline admin forms. The baseline is re-captured whenever
 * `resetKey` changes (form reset, another item loaded, successful save), so
 * "dirty" always means "differs from the last clean state".
 */
export function useFormDirtySnapshot(values: unknown, resetKey: string | number): boolean {
  const serialized = JSON.stringify(values);
  const baseline = useMemo(() => serialized, [resetKey]);
  return serialized !== baseline;
}
