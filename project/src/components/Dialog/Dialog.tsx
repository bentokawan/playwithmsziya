import { useEffect, useRef, type ReactNode } from 'react';
import styles from './Dialog.module.css';

export interface DialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly labelledBy: string;
  readonly size?: 'default' | 'wide';
  readonly children: ReactNode;
}

export function Dialog({ open, onClose, labelledBy, size = 'default', children }: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;

    if (open) {
      triggerRef.current = document.activeElement as HTMLElement | null;
      if (!el.open) {
        el.showModal();
      }
    } else if (el.open) {
      el.close();
      triggerRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    const handleCancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    el.addEventListener('cancel', handleCancel);
    return () => el.removeEventListener('cancel', handleCancel);
  }, [onClose]);

  // On-screen keyboards (tablets) cover the lower part of the screen: keep the typed-in field visible.
  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    let timer: number | null = null;
    let focused: HTMLElement | null = null;
    const reveal = () => focused?.scrollIntoView({ block: 'center' });
    const onFocusIn = (e: FocusEvent) => {
      const t = e.target;
      if (!(t instanceof HTMLElement) || !t.matches('input, textarea, [contenteditable]')) return;
      focused = t;
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(reveal, 300);
    };
    const onFocusOut = () => {
      focused = null;
    };
    const vv = window.visualViewport;
    el.addEventListener('focusin', onFocusIn);
    el.addEventListener('focusout', onFocusOut);
    vv?.addEventListener('resize', reveal);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      el.removeEventListener('focusin', onFocusIn);
      el.removeEventListener('focusout', onFocusOut);
      vv?.removeEventListener('resize', reveal);
    };
  }, []);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialogRef.current) {
      onClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className={`${styles.dialog} ${size === 'wide' ? styles.wide : ''}`}
      aria-labelledby={labelledBy}
      onClick={handleBackdropClick}
    >
      {open ? children : null}
    </dialog>
  );
}
