import { CSSProperties, ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "./Button";
import { DialogOperationContext } from "./DialogOperationContext";
import styles from "./DynamicFormDialog.module.css";

interface DialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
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
  confirmLabel = "Save",
  confirmVariant = "primary",
  footer,
  leftAdditionalButton,
  children,
  width = "min(90vw, 720px)",
  height,
  mobileForm = true,
}: DialogProps) {
  const backdropRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [operationBusy, setOperationBusy] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [visualViewportBounds, setVisualViewportBounds] = useState<{height: number; top: number} | null>(null);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 640px)");
    const updateMobile = () => setIsMobile(mediaQuery.matches);
    updateMobile();
    mediaQuery.addEventListener("change", updateMobile);
    return () => mediaQuery.removeEventListener("change", updateMobile);
  }, []);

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

    const viewportMeta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    const previousViewportContent = viewportMeta?.getAttribute("content") ?? null;
    viewportMeta?.setAttribute("content", "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no");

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

    const preventGestureZoom = (event: Event) => event.preventDefault();
    const preventMultiTouchZoom = (event: TouchEvent) => {
      if (event.touches.length > 1) event.preventDefault();
    };
    const keepFocusedFieldVisible = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !dialogRef.current?.contains(target)) return;
      if (!target.matches("input, textarea, select, [contenteditable='true']")) return;
      window.setTimeout(() => target.scrollIntoView({block: "nearest", behavior: "smooth"}), 250);
    };

    document.addEventListener("gesturestart", preventGestureZoom, {passive: false});
    document.addEventListener("gesturechange", preventGestureZoom, {passive: false});
    document.addEventListener("touchstart", preventMultiTouchZoom, {passive: false});
    document.addEventListener("touchmove", preventMultiTouchZoom, {passive: false});
    dialogRef.current?.addEventListener("focusin", keepFocusedFieldVisible);

    return () => {
      if (previousViewportContent == null) viewportMeta?.removeAttribute("content");
      else viewportMeta?.setAttribute("content", previousViewportContent);
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
      visualViewport?.removeEventListener("resize", updateViewportBounds);
      visualViewport?.removeEventListener("scroll", updateViewportBounds);
      window.removeEventListener("resize", updateViewportBounds);
      document.removeEventListener("gesturestart", preventGestureZoom);
      document.removeEventListener("gesturechange", preventGestureZoom);
      document.removeEventListener("touchstart", preventMultiTouchZoom);
      document.removeEventListener("touchmove", preventMultiTouchZoom);
      dialogRef.current?.removeEventListener("focusin", keepFocusedFieldVisible);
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
            <button className={styles.closeBtn} onClick={onClose} disabled={operationBusy}>
              ✕
            </button>
          </div>
          <div className={styles.body}>
            <fieldset className={styles.formContents} disabled={operationBusy}>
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
                    <Button variant={confirmVariant} onClick={onConfirm}>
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
