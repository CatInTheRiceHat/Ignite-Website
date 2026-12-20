import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDown, ArrowLeft, ArrowUp, Copy, Download, Flame, GraduationCap, GripVertical, Heading, Image, ListChecks, Megaphone, Minus, Monitor, Moon,
  MousePointerClick, PanelBottom, PanelTop, Pencil, Plus, Redo2, Share2, Smartphone, Sun, Trash2, Type, Undo2, UnfoldVertical, X, type LucideIcon,
} from 'lucide-react';
import { BLOCK_INFO, cloneBlock, createBlock, describeBlock } from '../../../lib/email/blocks';
import { fieldsUsed } from '../../../lib/email/preflight';
import { counterpart, SAMPLE_RECIPIENTS } from '../../../lib/email/recipients';
import { renderEmail } from '../../../lib/email/render';
import { BLOCK_TYPES, type Audience, type BlockType, type EmailBlock, type EmailTemplate, type EmailTheme, type MergeValues, type TemplateStatus } from '../../../lib/email/types';
import { ExportDialog, SampleDataDialog } from './dialogs';
import { Dialog, Menu, Segmented } from './fields';
import { BlockInspector, EmailSettings, ThemeSettings } from './Inspector';
import { Preview } from './Preview';
import { EMAIL_STUDIO_PATH, STATUS_LABEL, explain, firstAudience, relativeTime, useStudio } from './studioContext';

const BLOCK_ICONS: Record<BlockType, LucideIcon> = {
  logo: Flame, banner: PanelTop, heading: Heading, text: Type, button: MousePointerClick, image: Image, checklist: ListChecks,
  callout: Megaphone, course: GraduationCap, divider: Minus, spacer: UnfoldVertical, social: Share2, footer: PanelBottom,
};

interface History { past: EmailTemplate[]; present: EmailTemplate; future: EmailTemplate[] }

/** The working copy with undo and redo. Quick edits to the same thing (typing) count as one step. */
function useHistory(initial: EmailTemplate) {
  const [state, setState] = useState<History>({ past: [], present: initial, future: [] });
  const last = useRef({ tag: '', at: 0 });
  const change = useCallback((recipe: (template: EmailTemplate) => EmailTemplate, tag = '') => {
    const now = Date.now();
    const merge = tag !== '' && tag === last.current.tag && now - last.current.at < 900;
    last.current = { tag, at: now };
    setState((current) => {
      const next = recipe(current.present);
      if (next === current.present) return current;
      return { past: merge && current.past.length ? current.past : [...current.past.slice(-99), current.present], present: next, future: [] };
    });
  }, []);
  const undo = useCallback(() => {
    last.current = { tag: '', at: 0 };
    setState((current) => (current.past.length ? { past: current.past.slice(0, -1), present: current.past[current.past.length - 1], future: [current.present, ...current.future] } : current));
  }, []);
  const redo = useCallback(() => {
    last.current = { tag: '', at: 0 };
    setState((current) => (current.future.length ? { past: [...current.past, current.present], present: current.future[0], future: current.future.slice(1) } : current));
  }, []);
  return { template: state.present, change, undo, redo, canUndo: state.past.length > 0, canRedo: state.future.length > 0 };
}

interface View {
  device: 'desktop' | 'mobile';
  scheme: 'light' | 'dark';
  audience: Audience;
  data: 'sample' | 'placeholders';
  recipientId: string;
  fonts: 'brand' | 'fallback';
}

const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

function Workspace({ initial }: { initial: EmailTemplate }) {
  const studio = useStudio();
  const navigate = useNavigate();
  const { template, change, undo, redo, canUndo, canRedo } = useHistory(initial);
  const [saved, setSaved] = useState({ snapshot: initial, at: initial.updatedAt });
  const dirty = template !== saved.snapshot;
  // In shared storage, the saved version this work is based on. It moves on only when this editor saves,
  // so a teammate's save in the meantime is noticed and never overwritten.
  const revision = useRef(initial.revision);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<'block' | 'email' | 'style'>('email');
  const [pane, setPane] = useState<'outline' | 'preview' | 'inspector'>('preview');
  const [view, setView] = useState<View>({ device: window.innerWidth < 720 ? 'mobile' : 'desktop', scheme: 'light', audience: firstAudience(initial), data: 'sample', recipientId: SAMPLE_RECIPIENTS[0].id, fonts: 'brand' });
  const [overrides, setOverrides] = useState<MergeValues>({});
  const [dialog, setDialog] = useState<null | 'export' | 'sample' | 'leave'>(null);
  const [adding, setAdding] = useState(false);
  const [drop, setDrop] = useState<{ index: number } | null>(null);
  const dragging = useRef<string | null>(null);
  const [, tick] = useState(0);

  const selected = template.blocks.find((block) => block.id === selectedId) ?? null;
  const recipient = counterpart(view.recipientId, view.audience);
  const values = useMemo(() => ({ ...recipient.values, ...overrides }), [recipient, overrides]);
  const rendered = useMemo(() => renderEmail(template, {
    audience: view.audience, tokens: view.data === 'sample' ? 'merge' : 'chips', values, colorScheme: view.scheme, webFonts: view.fonts === 'brand',
    annotate: true, assetBase: studio.artworkBase, resolveAsset: studio.resolveAsset,
  }), [template, view, values, studio.artworkBase, studio.resolveAsset]);
  const used = useMemo(() => fieldsUsed(template, view.audience), [template, view.audience]);

  // Keep "Saved 2 min ago" fresh.
  useEffect(() => {
    const timer = window.setInterval(() => tick((count) => count + 1), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const save = useCallback(async () => {
    try {
      const stored = await studio.save({ ...template, revision: revision.current });
      revision.current = stored.revision;
      setSaved({ snapshot: template, at: stored.updatedAt });
      studio.notify(template.status === 'review' ? 'Saved.' : 'Draft saved.');
      return true;
    } catch (error) {
      studio.notify(explain(error, 'The template could not be saved.'), 'error');
      return false;
    }
  }, [studio, template]);

  // Unsaved work is never dropped silently: the browser asks before a reload or a closed tab, and
  // leaving any other way (the Back button) saves it, unless "Discard changes" was chosen.
  const exit = useRef({ studio, template, dirty, discard: false });
  exit.current = { ...exit.current, studio, template, dirty };
  useEffect(() => () => {
    const { studio: latest, template: working, dirty: unsaved, discard } = exit.current;
    if (unsaved && !discard) {
      void latest.save({ ...working, revision: revision.current }).then(() => latest.notify(`Saved your changes to “${working.name}”.`))
        // The original could not be saved (a teammate changed it, say). Keep the work as a copy instead of losing it.
        .catch(() => latest.duplicate(working).then((copy) => latest.notify(`“${working.name}” could not be saved, so your changes are in a copy, “${copy.name}”.`, 'error')))
        .catch((error: unknown) => latest.notify(`Your changes to “${working.name}” were not saved. ${explain(error, '')}`.trim(), 'error'));
    }
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const patchTemplate = (patch: Partial<EmailTemplate>) => change((current) => ({ ...current, ...patch }), `email:${Object.keys(patch).join()}`);
  const patchTheme = (patch: Partial<EmailTheme>) => change((current) => ({ ...current, theme: { ...current.theme, ...patch } }), `theme:${Object.keys(patch).join()}`);
  const patchBlock = (id: string, patch: Partial<EmailBlock>) => change(
    (current) => ({ ...current, blocks: current.blocks.map((block) => (block.id === id ? ({ ...block, ...patch } as EmailBlock) : block)) }),
    `block:${id}:${Object.keys(patch).join()}`,
  );

  const select = (id: string | null, from: 'preview' | 'outline' = 'preview') => {
    setSelectedId(id);
    if (!id) return;
    setTab('block');
    const block = template.blocks.find((entry) => entry.id === id);
    // A block written for one audience is shown in that audience's preview.
    if (from === 'outline' && block?.audience && block.audience !== view.audience) setView((current) => ({ ...current, audience: block.audience! }));
  };
  const move = (id: string, to: number) => change((current) => {
    const from = current.blocks.findIndex((block) => block.id === id);
    const target = Math.max(0, Math.min(current.blocks.length - 1, to));
    if (from < 0 || from === target) return current;
    const blocks = [...current.blocks];
    const [block] = blocks.splice(from, 1);
    blocks.splice(target, 0, block);
    return { ...current, blocks };
  });
  const shift = (id: string, by: number) => move(id, template.blocks.findIndex((block) => block.id === id) + by);
  const duplicateBlock = (id: string) => {
    const source = template.blocks.find((block) => block.id === id);
    if (!source) return;
    const copy = cloneBlock(source);
    change((current) => {
      const index = current.blocks.findIndex((block) => block.id === id);
      return { ...current, blocks: [...current.blocks.slice(0, index + 1), copy, ...current.blocks.slice(index + 1)] };
    });
    setSelectedId(copy.id);
  };
  const removeBlock = (id: string) => {
    const index = template.blocks.findIndex((block) => block.id === id);
    if (index < 0) return;
    change((current) => ({ ...current, blocks: current.blocks.filter((block) => block.id !== id) }));
    setSelectedId(template.blocks[index + 1]?.id ?? template.blocks[index - 1]?.id ?? null);
  };
  const addBlock = (type: BlockType) => {
    const block = createBlock(type);
    change((current) => {
      let index = current.blocks.findIndex((entry) => entry.id === selectedId) + 1;
      if (index === 0) {
        // Nothing selected: add at the end of the body, above the closing space and the footer.
        index = current.blocks.length;
        if (current.blocks[index - 1]?.type === 'footer') index--;
        if (current.blocks[index - 1]?.type === 'spacer') index--;
      }
      return { ...current, blocks: [...current.blocks.slice(0, index), block, ...current.blocks.slice(index)] };
    });
    setSelectedId(block.id);
    setTab('block');
    setAdding(false);
  };

  const duplicateTemplate = async () => {
    // The copy is made from what is on screen. If the original could not be saved (someone else changed it,
    // say), the copy still holds this work, so the original is left as it is stored.
    const originalSaved = !dirty || (await save());
    try {
      const copy = await studio.duplicate(template);
      exit.current.discard = true;
      studio.notify(originalSaved ? `Duplicated as “${copy.name}”. You’re now editing the copy.` : `Your changes are in a copy, “${copy.name}”. You’re now editing the copy.`);
      navigate(`${EMAIL_STUDIO_PATH}/${copy.id}`);
    } catch (error) {
      studio.notify(explain(error, 'The copy could not be made.'), 'error');
    }
  };
  const leave = async (discard: boolean) => {
    // "Save and leave" waits for the save, and stays put if it fails, so work is never lost on the way out.
    if (!discard && dirty && !(await save())) { setDialog(null); return; }
    exit.current.discard = true;
    navigate(EMAIL_STUDIO_PATH);
  };

  const keys = useRef<(event: KeyboardEvent) => void>(() => undefined);
  keys.current = (event) => {
    const command = event.metaKey || event.ctrlKey;
    const key = event.key.toLowerCase();
    const inFrame = (event.target as Node | null)?.ownerDocument !== document;
    if (command && key === 's') { event.preventDefault(); void save(); return; }
    if (dialog || (isTyping(event.target) && !inFrame)) return;
    if (command && key === 'z') { event.preventDefault(); if (event.shiftKey) redo(); else undo(); return; }
    if (command && key === 'y') { event.preventDefault(); redo(); return; }
    if (key === 'escape') { setSelectedId(null); setAdding(false); return; }
    if (!selectedId) return;
    const onBlock = inFrame || (event.target instanceof HTMLElement && event.target.closest('.es-row') !== null);
    if (!onBlock) return;
    if (key === 'delete' || key === 'backspace') { event.preventDefault(); removeBlock(selectedId); }
    else if (event.altKey && key === 'arrowup') { event.preventDefault(); shift(selectedId, -1); }
    else if (event.altKey && key === 'arrowdown') { event.preventDefault(); shift(selectedId, 1); }
  };
  useEffect(() => {
    const handle = (event: KeyboardEvent) => keys.current(event);
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, []);
  const frameKeys = useCallback((event: KeyboardEvent) => keys.current(event), []);

  const onDragOver = (event: DragEvent, index: number) => {
    if (!dragging.current) return;
    event.preventDefault();
    const box = event.currentTarget.getBoundingClientRect();
    setDrop({ index: event.clientY > box.top + box.height / 2 ? index + 1 : index });
  };
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    const id = dragging.current;
    if (id && drop) {
      const from = template.blocks.findIndex((block) => block.id === id);
      move(id, drop.index > from ? drop.index - 1 : drop.index);
    }
    dragging.current = null;
    setDrop(null);
  };

  const selectedIndex = selected ? template.blocks.indexOf(selected) : -1;
  const blockTools = selected && (
    <>
      <button type="button" aria-label="Move up" title="Move up" disabled={selectedIndex === 0} onClick={() => shift(selected.id, -1)}><ArrowUp size={15} aria-hidden="true" /></button>
      <button type="button" aria-label="Move down" title="Move down" disabled={selectedIndex === template.blocks.length - 1} onClick={() => shift(selected.id, 1)}><ArrowDown size={15} aria-hidden="true" /></button>
      <button type="button" aria-label="Duplicate block" title="Duplicate" onClick={() => duplicateBlock(selected.id)}><Copy size={15} aria-hidden="true" /></button>
      <button type="button" aria-label="Delete block" title="Delete" onClick={() => removeBlock(selected.id)}><Trash2 size={15} aria-hidden="true" /></button>
    </>
  );
  const people = SAMPLE_RECIPIENTS.filter((person) => person.audience === view.audience);
  const deviceWidth = view.device === 'mobile' ? 375 : template.theme.width + 80;
  // On a small screen the whole preview is scaled down, so the email keeps its true layout width.
  const canvas = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setRoom(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const fit = room > 0 ? Math.min(1, Math.max(0.5, room / deviceWidth)) : 1;

  return (
    <div className="es-editor" data-pane={pane}>
      <header className="es-topbar es-topbar--editor">
        <Link to={EMAIL_STUDIO_PATH} className="es-btn es-btn--quiet es-back" aria-label="Templates" onClick={(event) => { if (dirty) { event.preventDefault(); setDialog('leave'); } }}>
          <ArrowLeft size={18} aria-hidden="true" /><span>Templates</span>
        </Link>
        <input className="es-name" aria-label="Template name" value={template.name} onChange={(event) => patchTemplate({ name: event.target.value })} />
        <label className="es-statuspick">
          <span className="es-sr">Status</span>
          <select className={`es-status es-status--${template.status}`} value={template.status} onChange={(event) => patchTemplate({ status: event.target.value as TemplateStatus })}>
            <option value="draft">{STATUS_LABEL.draft}</option><option value="review">{STATUS_LABEL.review}</option>
          </select>
        </label>
        <p className="es-savestate" role="status">{dirty ? 'Unsaved changes' : `Saved ${relativeTime(saved.at)}`}</p>
        <div className="es-topbar__actions">
          <button type="button" className="es-btn es-btn--quiet es-btn--icon" aria-label="Undo" title="Undo" disabled={!canUndo} onClick={undo}><Undo2 size={18} aria-hidden="true" /></button>
          <button type="button" className="es-btn es-btn--quiet es-btn--icon" aria-label="Redo" title="Redo" disabled={!canRedo} onClick={redo}><Redo2 size={18} aria-hidden="true" /></button>
          <button type="button" className="es-btn es-btn--ghost" aria-label="Duplicate" onClick={() => void duplicateTemplate()}><Copy size={16} aria-hidden="true" /><span>Duplicate</span></button>
          <button type="button" className="es-btn es-btn--ghost" aria-label="Export" onClick={() => setDialog('export')}><Download size={16} aria-hidden="true" /><span>Export</span></button>
          <button type="button" className="es-btn es-btn--primary" disabled={!dirty} onClick={() => void save()}>{template.status === 'review' ? 'Save' : 'Save draft'}</button>
        </div>
      </header>

      <div className="es-workspace">
        <aside className="es-pane es-pane--outline" aria-label="Blocks">
          <div className="es-pane__head">
            <h2>Blocks</h2>
            <button type="button" className="es-btn es-btn--primary es-btn--sm" aria-expanded={adding} onClick={() => setAdding((open) => !open)}>
              {adding ? <X size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}{adding ? 'Close' : 'Add block'}
            </button>
          </div>
          {adding && (
            <div className="es-palette">
              <p>{selected ? `Adds below “${BLOCK_INFO[selected.type].label}”.` : 'Adds at the end of the email, above the footer.'}</p>
              <div className="es-palette__grid">
                {BLOCK_TYPES.map((type) => {
                  const Icon = BLOCK_ICONS[type];
                  return <button key={type} type="button" title={BLOCK_INFO[type].hint} onClick={() => addBlock(type)}><Icon size={18} aria-hidden="true" /><span>{BLOCK_INFO[type].label}</span></button>;
                })}
              </div>
            </div>
          )}
          <ol className="es-outline" onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDrop(null); }}>
            {template.blocks.map((block, index) => {
              const Icon = BLOCK_ICONS[block.type];
              const hidden = block.audience !== undefined && block.audience !== view.audience;
              return (
                <li key={block.id} className={`es-row${block.id === selectedId ? ' is-selected' : ''}${hidden ? ' is-hidden' : ''}${drop?.index === index ? ' is-drop-before' : ''}${drop?.index === index + 1 && index === template.blocks.length - 1 ? ' is-drop-after' : ''}`}
                  draggable onDragStart={(event) => { dragging.current = block.id; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', block.id); }}
                  onDragOver={(event) => onDragOver(event, index)} onDrop={onDrop} onDragEnd={() => { dragging.current = null; setDrop(null); }}>
                  <span className="es-row__grip" aria-hidden="true"><GripVertical size={15} /></span>
                  <button type="button" className="es-row__main" aria-current={block.id === selectedId ? 'true' : undefined} onClick={() => select(block.id, 'outline')}>
                    <Icon size={17} aria-hidden="true" />
                    <span className="es-row__text"><strong>{BLOCK_INFO[block.type].label}</strong><small>{describeBlock(block) || 'Empty'}</small></span>
                    {block.audience && <span className="es-badge">{block.audience === 'student' ? 'Students' : 'Parents'}</span>}
                  </button>
                  {block.id === selectedId && <div className="es-row__tools" role="toolbar" aria-label="Block actions">{blockTools}</div>}
                </li>
              );
            })}
          </ol>
          {template.blocks.length === 0 && <p className="es-pane__empty">This email is empty. Add a block to begin.</p>}
          <p className="es-pane__hint">Drag a block to reorder it, or select it and press Alt with the up or down arrow.</p>
        </aside>

        <section className="es-stage" aria-label="Preview">
          <div className="es-viewbar">
            <Segmented label="Screen size" size="sm" iconOnly value={view.device} onChange={(device) => setView({ ...view, device })}
              options={[{ value: 'desktop', label: 'Desktop', icon: <Monitor size={16} aria-hidden="true" /> }, { value: 'mobile', label: 'Mobile', icon: <Smartphone size={16} aria-hidden="true" /> }]} />
            <Segmented label="Appearance" size="sm" iconOnly value={view.scheme} onChange={(scheme) => setView({ ...view, scheme })}
              options={[{ value: 'light', label: 'Light mode', icon: <Sun size={16} aria-hidden="true" /> }, { value: 'dark', label: 'Dark mode', icon: <Moon size={16} aria-hidden="true" /> }]} />
            <Segmented label="Audience" size="sm" value={view.audience} onChange={(audience) => setView({ ...view, audience })}
              options={[{ value: 'student', label: 'Student' }, { value: 'parent', label: 'Parent' }]} />
            <Segmented label="Merge fields" size="sm" value={view.data} onChange={(data) => setView({ ...view, data })}
              options={[{ value: 'sample', label: 'Sample data' }, { value: 'placeholders', label: 'Placeholders' }]} />
            {view.data === 'sample' && (
              <span className="es-viewbar__person">
                <select className="es-input es-select es-input--sm" aria-label="Sample recipient" value={recipient.id} onChange={(event) => { setView({ ...view, recipientId: event.target.value }); setOverrides({}); }}>
                  {people.map((person) => <option key={person.id} value={person.id}>{person.label === 'Missing details' ? 'Someone with missing details' : `${person.label}, ${person.note.toLowerCase()}`}</option>)}
                </select>
                <button type="button" className="es-btn es-btn--quiet es-btn--icon es-btn--sm" aria-label="Edit sample details" title="Edit sample details" onClick={() => setDialog('sample')}><Pencil size={15} aria-hidden="true" /></button>
              </span>
            )}
            <select className="es-input es-select es-input--sm" aria-label="Fonts" value={view.fonts} onChange={(event) => setView({ ...view, fonts: event.target.value as View['fonts'] })}>
              <option value="brand">Web fonts, as in Apple Mail</option><option value="fallback">Fallback fonts, as in Gmail and Outlook</option>
            </select>
          </div>

          <div ref={canvas} className={`es-canvas es-canvas--${view.scheme}`} onClick={(event) => { if (event.target === event.currentTarget) setSelectedId(null); }}>
            <div className="es-canvas__label">
              <Menu label="Simulated preview" className="es-chip" align="left">
                {() => (
                  <div className="es-popnote">
                    <p><strong>This is your browser’s drawing of the email</strong>, not Gmail, Apple Mail or Outlook. It shows the same HTML that gets exported, at {view.device === 'mobile' ? 'a phone’s width (375 px)' : `the email’s full width (${template.theme.width} px)`}.</p>
                    <p>Real email apps differ: Gmail and Outlook swap in fallback fonts, Outlook on Windows squares off rounded corners, and each app has its own dark mode. Send yourself tests once sending is connected.</p>
                  </div>
                )}
              </Menu>
              <span>{view.device === 'mobile' ? 'Phone, 375 px wide' : `Desktop, ${template.theme.width} px email`}{Math.round(fit * 100) < 100 ? `, shown at ${Math.round(fit * 100)}%` : ''}</span>
            </div>
            <div className="es-device" style={{ width: deviceWidth, zoom: fit }}>
              <div className="es-inbox">
                <img src={studio.assetUrl('/email/logo-mark.png')} alt="" width="36" height="36" />
                <div>
                  <p className="es-inbox__from"><strong>{template.senderName || 'No sender name'}</strong><span>{template.senderEmail}</span></p>
                  <p className="es-inbox__subject">{rendered.subject || 'No subject line yet'}</p>
                  <p className="es-inbox__pre">{rendered.preheader || 'No preview text yet'}</p>
                </div>
              </div>
              <Preview html={rendered.html} selectedId={selectedId} onSelect={select} onKeyDown={frameKeys} blockActions={blockTools} title={`${template.name} preview`} />
            </div>
          </div>
        </section>

        <aside className="es-pane es-pane--inspector" aria-label="Settings">
          <div className="es-pane__tabs">
            <Segmented label="Settings" value={tab} onChange={(next) => setTab(next)} options={[{ value: 'block', label: 'Block' }, { value: 'email', label: 'Email' }, { value: 'style', label: 'Style' }]} />
          </div>
          <div className="es-pane__scroll">
            {tab === 'block' && (selected
              ? <BlockInspector block={selected} onChange={(patch) => patchBlock(selected.id, patch)} />
              : <div className="es-pane__empty"><img src={studio.assetUrl('/email/sol/curious.png')} alt="" width="96" /><p>Select a block in the preview or the list to edit it.</p></div>)}
            {tab === 'email' && <EmailSettings template={template} onChange={patchTemplate} />}
            {tab === 'style' && <ThemeSettings theme={template.theme} onChange={patchTheme} />}
          </div>
        </aside>
      </div>

      <nav className="es-panes" aria-label="Editor sections">
        {(['outline', 'preview', 'inspector'] as const).map((name) => (
          <button key={name} type="button" aria-pressed={pane === name} onClick={() => setPane(name)}>{{ outline: 'Blocks', preview: 'Preview', inspector: 'Edit' }[name]}</button>
        ))}
      </nav>

      {dialog === 'export' && <ExportDialog template={template} audience={view.audience} recipient={recipient} values={values} onClose={() => setDialog(null)} onShowBlock={(id) => select(id, 'outline')} />}
      {dialog === 'sample' && <SampleDataDialog recipient={recipient} overrides={overrides} used={used} onChange={setOverrides} onClose={() => setDialog(null)} />}
      <Dialog open={dialog === 'leave'} onClose={() => setDialog(null)} title="Save your changes?">
        <div className="es-form">
          <p>“{template.name}” has changes that haven’t been saved.</p>
          <div className="es-form__actions">
            <button type="button" className="es-btn es-btn--quiet" onClick={() => setDialog(null)}>Keep editing</button>
            <button type="button" className="es-btn es-btn--ghost" onClick={() => void leave(true)}>Discard changes</button>
            <button type="button" className="es-btn es-btn--primary" onClick={() => void leave(false)}>Save and leave</button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

export function Editor() {
  const { id } = useParams();
  const studio = useStudio();
  const [opened, setOpened] = useState<EmailTemplate | null>(null);
  const found = studio.templates.find((template) => template.id === id);
  // Open the stored copy once. Later saves update the library, not the copy being edited.
  useEffect(() => { if (found && opened?.id !== found.id) setOpened(found); }, [found, opened]);

  if (!studio.ready) return <p className="es-empty" role="status">Opening the editor…</p>;
  if (!found && !opened) {
    const shared = studio.environment.storage === 'moodle';
    return (
      <div className="es-empty">
        <img src={studio.assetUrl('/email/sol/puzzled.png')} alt="" width="120" />
        <h1>{studio.problem ? 'The saved templates could not be opened' : shared ? 'That template isn’t here any more' : 'That template isn’t in this browser'}</h1>
        <p>{studio.problem ?? (shared
          ? 'Someone may have deleted it. Go back to the library to see what’s there now.'
          : 'It may have been deleted, or made in a different browser. Templates are saved only where they were created.')}</p>
        <Link to={EMAIL_STUDIO_PATH} className="es-btn es-btn--primary">Back to templates</Link>
      </div>
    );
  }
  return opened && opened.id === id ? <Workspace key={opened.id} initial={opened} /> : null;
}
