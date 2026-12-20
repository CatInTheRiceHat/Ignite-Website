import { useEffect, useRef, useState } from 'react';
import { Bold, Italic, Link2, List, ListOrdered, Underline } from 'lucide-react';
import { safeHref, sanitizeRichText } from '../../../lib/email/richText';
import { Field, MergeFieldMenu } from './fields';

/**
 * A small rich-text box: bold, italic, underline, links, lists and merge fields. Whatever is typed or
 * pasted is reduced to that safe subset before it is stored, so nothing else can reach an email.
 */
export function RichTextField({ value, onChange, label, hint }: { value: string; onChange: (html: string) => void; label: string; hint?: string }) {
  const editor = useRef<HTMLDivElement>(null);
  const emitted = useRef(value);
  const savedRange = useRef<Range | null>(null);
  const [linking, setLinking] = useState(false);
  const [url, setUrl] = useState('');

  // Only rewrite the box when the change came from outside it (undo, or another block being selected).
  useEffect(() => {
    const element = editor.current;
    if (element && value !== emitted.current) {
      element.innerHTML = sanitizeRichText(value);
      emitted.current = value;
    }
  }, [value]);
  useEffect(() => { if (editor.current) editor.current.innerHTML = sanitizeRichText(emitted.current); }, []);

  const emit = () => {
    const html = sanitizeRichText(editor.current?.innerHTML ?? '');
    emitted.current = html;
    onChange(html);
  };
  const command = (name: string, argument?: string) => {
    editor.current?.focus();
    document.execCommand(name, false, argument);
    emit();
  };
  const currentLink = () => {
    const node = window.getSelection()?.anchorNode;
    const element = node instanceof Element ? node : node?.parentElement;
    return element?.closest('a') ?? null;
  };
  const openLink = () => {
    const selection = window.getSelection();
    savedRange.current = selection && selection.rangeCount && editor.current?.contains(selection.anchorNode) ? selection.getRangeAt(0).cloneRange() : null;
    setUrl(currentLink()?.getAttribute('href') ?? '');
    setLinking(true);
  };
  const restore = () => {
    editor.current?.focus();
    const selection = window.getSelection();
    if (savedRange.current && selection) { selection.removeAllRanges(); selection.addRange(savedRange.current); }
  };
  const applyLink = () => {
    const href = safeHref(url);
    restore();
    if (!href) document.execCommand('unlink');
    else if (window.getSelection()?.isCollapsed && !currentLink()) document.execCommand('insertHTML', false, `<a href="${href.replace(/"/g, '&quot;')}">${href.replace(/^mailto:/, '').replace(/</g, '&lt;')}</a>`);
    else document.execCommand('createLink', false, href);
    setLinking(false);
    emit();
  };

  const tools: [string, string, typeof Bold][] = [
    ['bold', 'Bold', Bold], ['italic', 'Italic', Italic], ['underline', 'Underline', Underline],
    ['insertUnorderedList', 'Bulleted list', List], ['insertOrderedList', 'Numbered list', ListOrdered],
  ];

  return (
    <Field label={label} hint={hint}>
      <div className="es-rich">
        <div className="es-rich__tools" role="toolbar" aria-label={`${label} formatting`}>
          {tools.map(([name, title, Icon]) => (
            <button key={name} type="button" className="es-btn es-btn--quiet es-btn--icon es-btn--sm" title={title} aria-label={title}
              onMouseDown={(event) => event.preventDefault()} onClick={() => command(name)}>
              <Icon size={15} aria-hidden="true" />
            </button>
          ))}
          <button type="button" className="es-btn es-btn--quiet es-btn--icon es-btn--sm" title="Link" aria-label="Link" aria-expanded={linking}
            onMouseDown={(event) => event.preventDefault()} onClick={() => (linking ? setLinking(false) : openLink())}>
            <Link2 size={15} aria-hidden="true" />
          </button>
          <span className="es-rich__gap" />
          <MergeFieldMenu onInsert={(token) => command('insertText', token)} />
        </div>
        {linking && (
          <form className="es-rich__link" onSubmit={(event) => { event.preventDefault(); applyLink(); }}>
            <input className="es-input" autoFocus aria-label="Link address" placeholder="https://… or {{dashboard_link}}" value={url} onChange={(event) => setUrl(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); setLinking(false); } }} />
            <button type="submit" className="es-btn es-btn--sm es-btn--primary">{url.trim() ? 'Apply' : 'Remove'}</button>
          </form>
        )}
        <div ref={editor} className="es-rich__box" contentEditable role="textbox" aria-multiline="true" aria-label={label} suppressContentEditableWarning
          onFocus={() => document.execCommand('defaultParagraphSeparator', false, 'p')}
          onInput={emit}
          onPaste={(event) => {
            event.preventDefault();
            document.execCommand('insertText', false, event.clipboardData.getData('text/plain'));
          }} />
      </div>
    </Field>
  );
}
