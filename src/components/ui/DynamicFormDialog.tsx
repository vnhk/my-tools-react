import { useIsMobile } from '../../common/hooks/useIsMobile'
import { CSSProperties, ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "./Button";
import { DialogOperationContext } from "./DialogOperationContext";
import styles from "./DynamicFormDialog.module.css";

interface DialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  submitOnEnter?: boolean;
  onConfirm?: () => void;
  confirmLabel?: string;
  confirmVariant?: "primary" | "danger";
  footer?: ReactNode;
  leftAdditionalButton?: ReactNode;
  children: ReactNode;
  width?: string;
  height?: string;
  mobileForm?: boolean;
}

export function DynamicFormDialog({
  open,
  title,
  onClose,
  onConfirm,
  submitOnEnter = false,
  confirmLabel = "Save",
  confirmVariant = "primary",
  footer,
  leftAdditionalButton,
  children,
  width = "min(90vw, 720px)",
  height,
  mobileForm = true,
}: DialogProps) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [operationBusy, setOperationBusy] = useState(false);
  const isMobile = useIsMobile(640);
  const [visualViewportBounds, setVisualViewportBounds] = useState<{height: number; top: number} | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !operationBusy) onClose();
    };
    if (open) document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, onClose, operationBusy]);

  useEffect(() => {
    if (!open || !isMobile || !mobileForm) {
      setVisualViewportBounds(null);
      return;
    }

    const previousBodyOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const visualViewport = window.visualViewport;
    const updateViewportBounds = () => {
      setVisualViewportBounds({
        height: visualViewport?.height ?? window.innerHeight,
        top: visualViewport?.offsetTop ?? 0,
      });
    };
    updateViewportBounds();
    visualViewport?.addEventListener("resize", updateViewportBounds);
    visualViewport?.addEventListener("scroll", updateViewportBounds);
    window.addEventListener("resize", updateViewportBounds);

    const keepFocusedFieldVisible = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !dialogRef.current?.contains(target)) return;
      if (!target.matches("input, textarea, select, [contenteditable='true']")) return;
      window.setTimeout(() => target.scrollIntoView({block: "nearest", behavior: "smooth"}), 250);
    };

    const dialog = dialogRef.current;
    dialog?.addEventListener("focusin", keepFocusedFieldVisible);

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
      visualViewport?.removeEventListener("resize", updateViewportBounds);
      visualViewport?.removeEventListener("scroll", updateViewportBounds);
      window.removeEventListener("resize", updateViewportBounds);
      dialog?.removeEventListener("focusin", keepFocusedFieldVisible);
    };
  }, [open, isMobile, mobileForm]);

  useEffect(() => {
    if (!open) setOperationBusy(false);
  }, [open]);

  if (!open) return null;

  const viewportStyle = visualViewportBounds ? {
    "--mobile-visual-viewport-height": `${visualViewportBounds.height}px`,
    "--mobile-visual-viewport-top": `${visualViewportBounds.top}px`,
  } as CSSProperties : undefined;

  return (
    <DialogOperationContext.Provider value={{busy: operationBusy, setBusy: setOperationBusy}}>
      <div
        className={styles.backdrop}
        data-mobile-form={mobileForm}
        ref={backdropRef}
        style={viewportStyle}
        onClick={(e) => {
          if (!operationBusy && e.target === backdropRef.current) onClose();
        }}
      >
        <div
          className={styles.dialog}
          ref={dialogRef}
          style={{ width, height }}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          aria-busy={operationBusy || undefined}
        >
          <div className={styles.header}>
            <span className={styles.title}>{title}</span>
            <Button type="button" aria-label="Close" size="sm" onClick={onClose}>
              ✕
            </Button>
          </div>
          <div className={styles.body}>
            <fieldset className={styles.formContents} disabled={operationBusy} onKeyDown={event => {
              if (!submitOnEnter || event.key !== 'Enter' || event.defaultPrevented || event.nativeEvent.isComposing) return
              if (event.target instanceof HTMLInputElement && event.target.type === 'text') {
                event.preventDefault()
                confirmRef.current?.click()
              }
            }}>
              {children}
            </fieldset>
          </div>
          {(footer ?? onConfirm) && (
            <div className={styles.footer}>
              {leftAdditionalButton && <span className={styles.leftAdditionalButton}>{leftAdditionalButton}</span>}

              <span className={styles.primaryButtons}>
                {footer ?? (
                  <>
                    <Button variant="ghost" onClick={onClose}>
                      Cancel
                    </Button>
                    <Button buttonRef={confirmRef} type="button" variant={confirmVariant} onClick={onConfirm}>
                      {confirmLabel}
                    </Button>
                  </>
                )}
              </span>
            </div>
          )}
        </div>
      </div>
    </DialogOperationContext.Provider>
  );
}
