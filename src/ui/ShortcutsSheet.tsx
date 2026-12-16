import { useEffect, useId, useRef } from 'react';
import { SHORTCUT_LIST } from './shortcuts.ts';

type Props = { onClose: () => void };

/**
 * The list of keyboard shortcuts, as a modal dialog: the page behind is inert, Escape or a click
 * outside closes it, and focus goes back to what had it before.
 */
export function ShortcutsSheet({ onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!element.open) element.showModal();
    close.current?.focus();
    return () => {
      element.close();
      // Strict mode runs this once with the dialog still on the page: only a real removal moves focus.
      if (!element.isConnected) before?.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className="shortcuts-sheet"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="sheet-frame">
        <header className="drawer-header">
          <h2 id={titleId} className="drawer-title">
            Keyboard shortcuts
          </h2>
          <button ref={close} type="button" className="drawer-close" onClick={onClose}>
            <span aria-hidden="true">{'×'}</span>
            <span className="sr-only">Close</span>
          </button>
        </header>
        <dl className="shortcut-list">
          {SHORTCUT_LIST.map(({ keys, text }) => (
            <div key={text}>
              <dt>
                {keys.map((key) => (
                  <kbd key={key}>{key}</kbd>
                ))}
              </dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
        <p className="sheet-note">Shortcuts are off while a field has the keyboard.</p>
      </div>
    </dialog>
  );
}
