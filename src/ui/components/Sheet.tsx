// A dialog that slides over the page: modal where the browser can, a plain open dialog elsewhere.
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { t } from '../../i18n';
import { lang } from '../state';

interface Props {
  open: boolean;
  label: string;
  onClose: () => void;
  children: ComponentChildren;
}

export function Sheet({ open, label, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d || d.open === open) return;
    if (!open) d.removeAttribute('open');
    else if (d.showModal) d.showModal();
    else d.setAttribute('open', '');
  }, [open]);
  return (
    <dialog ref={ref} class="sheet no-print" aria-label={label} onClose={onClose}>
      <button type="button" onClick={onClose}>
        {t(lang.value, 'sheetDone')}
      </button>
      {children}
    </dialog>
  );
}
