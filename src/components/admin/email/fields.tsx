import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { AlignCenter, AlignLeft, AlignRight, Braces, ChevronDown, X } from 'lucide-react';
import { BRAND_SWATCHES } from '../../../lib/email/brand';
import { MERGE_FIELDS } from '../../../lib/email/mergeFields';
import type { Align } from '../../../lib/email/types';

// Small form controls shared by the editor panels.

export function Field({ label, hint, children, htmlFor, aside }: { label: string; hint?: ReactNode; children: ReactNode; htmlFor?: string; aside?: ReactNode }) {
  return (
    <div className="es-field">
      <div className="es-field__head">
        <label className="es-field__label" htmlFor={htmlFor}>{label}</label>
        {aside}
      </div>
      {children}
      {hint && <p className="es-field__hint">{hint}</p>}
    </div>
  );
}

/** A button that opens a small panel beneath it. Closes on Escape, on choosing, or on a click elsewhere. */
export function Menu({ label, icon, children, align = 'right', className = 'es-btn es-btn--quiet es-btn--sm', title }: {
  label?: ReactNode; icon?: ReactNode; children: (close: () => void) => ReactNode; align?: 'left' | 'right'; className?: string; title?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopPropagation(); setOpen(false); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape, true);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape, true); };
  }, [open]);
  return (
    <div className="es-menu" ref={root}>
      <button type="button" className={className} aria-haspopup="menu" aria-expanded={open} title={title} aria-label={label ? undefined : title}
        onMouseDown={(event) => event.preventDefault()} onClick={() => setOpen((value) => !value)}>
        {icon}{label}{label && <ChevronDown size={14} aria-hidden="true" />}
      </button>
      {open && <div className={`es-menu__panel es-menu__panel--${align}`} role="menu">{children(() => setOpen(false))}</div>}
    </div>
  );
}

export function MenuItem({ children, onSelect, danger, hint }: { children: ReactNode; onSelect: () => void; danger?: boolean; hint?: string }) {
  return (
    <button type="button" role="menuitem" className={`es-menu__item${danger ? ' es-menu__item--danger' : ''}`}
      onMouseDown={(event) => event.preventDefault()} onClick={onSelect}>
      <span>{children}</span>{hint && <small>{hint}</small>}
    </button>
  );
}

/** Lists the merge fields. Choosing one hands back its {{placeholder}}. */
export function MergeFieldMenu({ onInsert }: { onInsert: (token: string) => void }) {
  const groups = [...new Set(MERGE_FIELDS.map((field) => field.group))];
  return (
    <Menu icon={<Braces size={14} aria-hidden="true" />} title="Insert a merge field" className="es-btn es-btn--quiet es-btn--icon es-btn--sm">
      {(close) => (
        <div className="es-mergemenu">
          {groups.map((group) => (
            <div key={group}>
              <p className="es-menu__title">{group}</p>
              {MERGE_FIELDS.filter((field) => field.group === group).map((field) => (
                <MenuItem key={field.key} hint={`{{${field.key}}}`} onSelect={() => { onInsert(`{{${field.key}}}`); close(); }}>{field.label}</MenuItem>
              ))}
            </div>
          ))}
        </div>
      )}
    </Menu>
  );
}

interface TextProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  hint?: ReactNode;
  placeholder?: string;
  /** Offer the merge-field menu beside the label. */
  tokens?: boolean;
  rows?: number;
  type?: string;
  count?: boolean;
}

/** One line of text, or several when rows is set. */
export function TextField({ value, onChange, label, hint, placeholder, tokens, rows, type = 'text', count }: TextProps) {
  const id = useId();
  const input = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const insert = (token: string) => {
    const element = input.current;
    const start = element?.selectionStart ?? value.length;
    const end = element?.selectionEnd ?? value.length;
    onChange(value.slice(0, start) + token + value.slice(end));
    requestAnimationFrame(() => { element?.focus(); element?.setSelectionRange(start + token.length, start + token.length); });
  };
  const shared = { id, ref: input, value, placeholder, onChange: (event: { target: { value: string } }) => onChange(event.target.value) };
  return (
    <Field label={label} hint={hint} htmlFor={id} aside={<span className="es-field__aside">{count && <span className="es-field__count">{value.length}</span>}{tokens && <MergeFieldMenu onInsert={insert} />}</span>}>
      {rows ? <textarea className="es-input es-textarea" rows={rows} {...shared} /> : <input className="es-input" type={type} {...shared} />}
    </Field>
  );
}

export function NumberField({ value, onChange, label, min = 0, max = 999, step = 1, unit = 'px', slider = true }: {
  value: number; onChange: (value: number) => void; label: string; min?: number; max?: number; step?: number; unit?: string; slider?: boolean;
}) {
  const id = useId();
  const clamp = (next: number) => onChange(Math.min(max, Math.max(min, Number.isFinite(next) ? next : min)));
  return (
    <Field label={label} htmlFor={id}>
      <div className="es-number">
        {slider && <input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(event) => clamp(Number(event.target.value))} />}
        <span className="es-number__box">
          <input id={id} className="es-input" type="number" min={min} max={max} step={step} value={value} onChange={(event) => clamp(Number(event.target.value))} />
          {unit && <span aria-hidden="true">{unit}</span>}
        </span>
      </div>
    </Field>
  );
}

export interface Option<T extends string> { value: T; label: string; icon?: ReactNode }

/** A row of mutually exclusive choices. With iconOnly, each label becomes a tooltip. */
export function Segmented<T extends string>({ value, onChange, options, label, iconOnly, size }: {
  value: T; onChange: (value: T) => void; options: Option<NoInfer<T>>[]; label: string; iconOnly?: boolean; size?: 'sm';
}) {
  return (
    <div className={`es-seg${size ? ' es-seg--sm' : ''}`} role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" className="es-seg__item" aria-pressed={option.value === value}
          title={iconOnly ? option.label : undefined} aria-label={iconOnly ? option.label : undefined} onClick={() => onChange(option.value)}>
          {option.icon}{!iconOnly && <span>{option.label}</span>}
        </button>
      ))}
    </div>
  );
}

export function SegmentedField<T extends string>(props: { value: T; onChange: (value: T) => void; options: Option<T>[]; label: string; hint?: ReactNode }) {
  return <Field label={props.label} hint={props.hint}><Segmented {...props} /></Field>;
}

export function SelectField<T extends string>({ value, onChange, options, label, hint }: { value: T; onChange: (value: T) => void; options: Option<T>[]; label: string; hint?: ReactNode }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <select id={id} className="es-input es-select" value={value} onChange={(event) => onChange(event.target.value as T)}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </Field>
  );
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (checked: boolean) => void; label: string; hint?: ReactNode }) {
  const id = useId();
  return (
    <div className="es-toggle">
      <input id={id} type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <label htmlFor={id}>{label}{hint && <small>{hint}</small>}</label>
    </div>
  );
}

const ALIGN_OPTIONS: Option<Align>[] = [
  { value: 'left', label: 'Left', icon: <AlignLeft size={16} aria-hidden="true" /> },
  { value: 'center', label: 'Center', icon: <AlignCenter size={16} aria-hidden="true" /> },
  { value: 'right', label: 'Right', icon: <AlignRight size={16} aria-hidden="true" /> },
];

export function AlignField({ value, onChange }: { value: Align; onChange: (value: Align) => void }) {
  return <Field label="Alignment"><Segmented label="Alignment" value={value} onChange={onChange} options={ALIGN_OPTIONS} iconOnly /></Field>;
}

const HEX = /^#([\da-f]{3}|[\da-f]{6})$/i;

/** A colour well, a hex box and Ignite's brand colours. allowNone adds a "no colour" choice for backgrounds. */
export function ColorField({ value, onChange, label, allowNone }: { value: string; onChange: (value: string) => void; label: string; allowNone?: boolean }) {
  const id = useId();
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const six = HEX.test(value) ? (value.length === 4 ? `#${[...value.slice(1)].map((digit) => digit + digit).join('')}` : value) : '#ffffff';
  return (
    <Field label={label} htmlFor={id}>
      <div className="es-color">
        <input type="color" aria-label={`${label} picker`} value={six.toLowerCase()} onChange={(event) => onChange(event.target.value.toUpperCase())} className={value ? '' : 'is-empty'} />
        <input id={id} className="es-input es-color__hex" value={draft} placeholder={allowNone ? 'None' : '#F07B2A'} spellCheck={false}
          onChange={(event) => {
            const next = event.target.value.trim();
            setDraft(next);
            if (HEX.test(next) || (allowNone && next === '')) onChange(next.toUpperCase());
          }}
          onBlur={() => setDraft(value)} />
        <span className="es-color__swatches">
          {BRAND_SWATCHES.map((swatch) => (
            <button key={swatch.value} type="button" title={swatch.name} aria-label={`${swatch.name} ${swatch.value}`} aria-pressed={swatch.value.toLowerCase() === value.toLowerCase()}
              style={{ backgroundColor: swatch.value }} onClick={() => onChange(swatch.value)} />
          ))}
          {allowNone && <button type="button" className="es-color__none" title="No colour" aria-label="No colour" aria-pressed={value === ''} onClick={() => onChange('')}><X size={12} aria-hidden="true" /></button>}
        </span>
      </div>
    </Field>
  );
}

/** A titled group of fields that can be folded away. */
export function Section({ title, children, defaultOpen = true }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="es-section" open={defaultOpen}>
      <summary className="es-section__title"><span>{title}</span><ChevronDown size={16} aria-hidden="true" /></summary>
      <div className="es-section__body">{children}</div>
    </details>
  );
}

/** A modal built on the browser's own dialog, so focus is trapped and Escape closes it. */
export function Dialog({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);
  if (!open) return null;
  return (
    <dialog ref={dialog} className={`es-dialog${wide ? ' es-dialog--wide' : ''}`} aria-labelledby={titleId} onClose={onClose}
      onMouseDown={(event) => { if (event.target === dialog.current) onClose(); }}>
      <div className="es-dialog__box">
        <header className="es-dialog__head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="es-btn es-btn--quiet es-btn--icon" aria-label="Close" onClick={onClose}><X size={18} aria-hidden="true" /></button>
        </header>
        <div className="es-dialog__body">{children}</div>
        {footer && <footer className="es-dialog__foot">{footer}</footer>}
      </div>
    </dialog>
  );
}
