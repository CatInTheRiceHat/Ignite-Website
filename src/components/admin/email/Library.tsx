import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Ellipsis, Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { SES_PLAN, formatSender } from '../../../lib/email/delivery';
import { SAMPLE_RECIPIENTS } from '../../../lib/email/recipients';
import { renderEmail } from '../../../lib/email/render';
import { TEMPLATE_CATEGORIES, type Audience, type EmailTemplate, type TemplateCategory, type TemplateStatus } from '../../../lib/email/types';
import { Dialog, Menu, MenuItem } from './fields';
import { Thumbnail } from './Preview';
import { AUDIENCE_LABEL, EMAIL_STUDIO_PATH, STATUS_LABEL, explain, firstAudience, relativeTime, useStudio } from './studioContext';

type Sort = 'recent' | 'name';

function TemplateCard({ template, onRename, onDelete }: { template: EmailTemplate; onRename: () => void; onDelete: () => void }) {
  const studio = useStudio();
  const navigate = useNavigate();
  const href = `${EMAIL_STUDIO_PATH}/${template.id}`;
  const html = useMemo(() => {
    const audience = firstAudience(template);
    const person = SAMPLE_RECIPIENTS.find((recipient) => recipient.audience === audience)!;
    return renderEmail(template, { audience, tokens: 'merge', values: person.values, colorScheme: 'light', assetBase: studio.artworkBase, resolveAsset: studio.resolveAsset }).html;
  }, [template, studio.resolveAsset, studio.artworkBase]);
  const duplicate = async () => {
    try {
      const copy = await studio.duplicate(template);
      studio.notify(`Duplicated as “${copy.name}”.`);
    } catch (error) { studio.notify(explain(error), 'error'); }
  };
  const setStatus = async (status: TemplateStatus) => {
    try {
      await studio.save({ ...template, status });
      studio.notify(status === 'review' ? 'Marked ready for review.' : 'Moved back to draft.');
    } catch (error) { studio.notify(explain(error), 'error'); }
  };
  return (
    <li className="es-card">
      <Link to={href} className="es-card__open" aria-label={`Edit ${template.name}`}>
        <Thumbnail html={html} title={`${template.name} preview`} />
      </Link>
      <div className="es-card__body">
        <div className="es-card__top">
          <h3><Link to={href}>{template.name}</Link></h3>
          <Menu icon={<Ellipsis size={18} aria-hidden="true" />} title={`Actions for ${template.name}`} className="es-btn es-btn--quiet es-btn--icon es-btn--sm">
            {(close) => (
              <>
                <MenuItem onSelect={() => navigate(href)}>Edit</MenuItem>
                <MenuItem onSelect={() => { close(); void duplicate(); }}>Duplicate</MenuItem>
                <MenuItem onSelect={() => { close(); onRename(); }}>Rename</MenuItem>
                <MenuItem onSelect={() => { close(); void setStatus(template.status === 'draft' ? 'review' : 'draft'); }}>
                  {template.status === 'draft' ? 'Mark ready for review' : 'Move back to draft'}
                </MenuItem>
                <MenuItem danger onSelect={() => { close(); onDelete(); }}>Delete</MenuItem>
              </>
            )}
          </Menu>
        </div>
        <p className="es-card__meta">
          <span className={`es-status es-status--${template.status}`}>{STATUS_LABEL[template.status]}</span>
          <span className="es-tag">{template.category}</span>
        </p>
        <p className="es-card__foot"><span>{AUDIENCE_LABEL[template.audience]}</span><span title={new Date(template.updatedAt).toLocaleString()}>Edited {relativeTime(template.updatedAt)}</span></p>
      </div>
    </li>
  );
}

export function Library() {
  const studio = useStudio();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<TemplateCategory | 'all'>('all');
  const [status, setStatus] = useState<TemplateStatus | 'all'>('all');
  const [audience, setAudience] = useState<Audience | 'all'>('all');
  const [sort, setSort] = useState<Sort>('recent');
  const [renaming, setRenaming] = useState<EmailTemplate | null>(null);
  const [name, setName] = useState('');
  const [deleting, setDeleting] = useState<EmailTemplate | null>(null);

  const shown = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return studio.templates
      .filter((template) => category === 'all' || template.category === category)
      .filter((template) => status === 'all' || template.status === status)
      .filter((template) => audience === 'all' || template.audience === 'both' || template.audience === audience)
      .filter((template) => {
        const text = `${template.name} ${template.description} ${template.subject} ${template.category}`.toLowerCase();
        return words.every((word) => text.includes(word));
      })
      .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : b.updatedAt.localeCompare(a.updatedAt)));
  }, [studio.templates, query, category, status, audience, sort]);

  const counts = useMemo(() => {
    const result = new Map<string, number>();
    for (const template of studio.templates) result.set(template.category, (result.get(template.category) ?? 0) + 1);
    return result;
  }, [studio.templates]);

  const filtered = query.trim() !== '' || category !== 'all' || status !== 'all' || audience !== 'all';
  const clear = () => { setQuery(''); setCategory('all'); setStatus('all'); setAudience('all'); };
  const shared = studio.environment.storage === 'moodle';
  const exit = studio.environment.exit;
  // A save can fail when templates are kept on a server, so every action reports what went wrong.
  const attempt = async (work: () => Promise<void>) => {
    try { await work(); } catch (error) { studio.notify(explain(error), 'error'); }
  };
  const create = () => attempt(async () => {
    const template = await studio.createBlank();
    navigate(`${EMAIL_STUDIO_PATH}/${template.id}`);
  });
  const restore = () => attempt(async () => {
    const added = await studio.restoreStarters();
    studio.notify(added ? `Put back ${added} starter template${added === 1 ? '' : 's'}.` : 'All the starter templates are already here.');
  });
  const rename = (event: FormEvent) => {
    event.preventDefault();
    if (!renaming || !name.trim()) return Promise.resolve();
    return attempt(async () => {
      await studio.save({ ...renaming, name: name.trim() });
      setRenaming(null);
      studio.notify('Renamed.');
    });
  };
  const remove = () => attempt(async () => {
    if (!deleting) return;
    await studio.remove(deleting.id);
    studio.notify(`Deleted “${deleting.name}”.`);
    setDeleting(null);
  });

  return (
    <div className="es-library">
      <header className="es-topbar">
        {exit && <a className="es-btn es-btn--quiet es-back" href={exit.href} aria-label={exit.label}><ArrowLeft size={18} aria-hidden="true" /><span>{exit.label}</span></a>}
        <div className="es-brand">
          <img src={studio.assetUrl('/email/logo-mark.png')} alt="" width="34" height="34" />
          <div>
            <h1>Email Studio</h1>
            <p>Design and preview Ignite’s emails</p>
          </div>
        </div>
        <div className="es-topbar__actions">
          <Menu label="Sending is off" className="es-chip es-chip--off" align="right">
            {() => (
              <div className="es-popnote">
                <p><strong>Nothing can be sent from here yet.</strong> Email Studio builds, previews and exports emails. It has no connection to {SES_PLAN.provider} and asks for no AWS credentials.</p>
                <dl>
                  <dt>Planned service</dt><dd>{SES_PLAN.provider}, {SES_PLAN.regionName} ({SES_PLAN.region})</dd>
                  <dt>Planned sender</dt><dd>{formatSender(SES_PLAN.sender.name, SES_PLAN.sender.email)}</dd>
                </dl>
              </div>
            )}
          </Menu>
          <button type="button" className="es-btn es-btn--primary" onClick={() => void create()}><Plus size={18} aria-hidden="true" />New email</button>
        </div>
      </header>

      <main className="es-library__main">
        {studio.problem && (
          <div className="es-problem" role="alert">
            <p><strong>The saved templates could not be opened.</strong> {studio.problem}</p>
            <button type="button" className="es-btn es-btn--ghost es-btn--sm" onClick={() => window.location.reload()}>Reload</button>
          </div>
        )}
        <div className="es-filters">
          <label className="es-search">
            <Search size={17} aria-hidden="true" />
            <span className="es-sr">Search templates</span>
            <input type="search" placeholder="Search templates" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
          <label className="es-filter"><span>Status</span>
            <select className="es-input es-select" value={status} onChange={(event) => setStatus(event.target.value as TemplateStatus | 'all')}>
              <option value="all">Any status</option><option value="draft">Draft</option><option value="review">Ready for review</option>
            </select>
          </label>
          <label className="es-filter"><span>Audience</span>
            <select className="es-input es-select" value={audience} onChange={(event) => setAudience(event.target.value as Audience | 'all')}>
              <option value="all">Anyone</option><option value="student">Students</option><option value="parent">Parents</option>
            </select>
          </label>
          <label className="es-filter"><span>Sort by</span>
            <select className="es-input es-select" value={sort} onChange={(event) => setSort(event.target.value as Sort)}>
              <option value="recent">Last edited</option><option value="name">Name</option>
            </select>
          </label>
        </div>
        <div className="es-cats" role="group" aria-label="Category">
          <button type="button" className="es-cat" aria-pressed={category === 'all'} onClick={() => setCategory('all')}>All<span>{studio.templates.length}</span></button>
          {TEMPLATE_CATEGORIES.filter((entry) => counts.get(entry) || category === entry).map((entry) => (
            <button key={entry} type="button" className="es-cat" aria-pressed={category === entry} onClick={() => setCategory(entry)}>{entry}<span>{counts.get(entry) ?? 0}</span></button>
          ))}
        </div>

        {!studio.ready ? <p className="es-empty" role="status">Opening your templates…</p> : shown.length ? (
          <ul className="es-grid" aria-label="Templates">
            {shown.map((template) => (
              <TemplateCard key={template.id} template={template} onRename={() => { setRenaming(template); setName(template.name); }} onDelete={() => setDeleting(template)} />
            ))}
          </ul>
        ) : (
          <div className="es-empty">
            <img src={studio.assetUrl('/email/sol/puzzled.png')} alt="" width="120" />
            {filtered ? (
              <>
                <h2>No templates match</h2>
                <p>Try a different search, or clear the filters to see all {studio.templates.length}.</p>
                <button type="button" className="es-btn es-btn--ghost" onClick={clear}>Clear filters</button>
              </>
            ) : (
              <>
                <h2>No templates yet</h2>
                <p>Start a new email, or bring back the starter templates.</p>
                <button type="button" className="es-btn es-btn--primary" onClick={() => void restore()}>Restore starter templates</button>
              </>
            )}
          </div>
        )}

        <footer className="es-library__foot">
          <p>{shared
            ? 'Templates and uploaded pictures are saved in Moodle. Everyone who can open Email Studio sees the same library.'
            : 'Templates and uploaded pictures are saved in this browser only. They aren’t shared with teammates or backed up yet.'}</p>
          <button type="button" className="es-btn es-btn--quiet es-btn--sm" onClick={() => void restore()}><RotateCcw size={14} aria-hidden="true" />Restore starter templates</button>
        </footer>
      </main>

      <Dialog open={renaming !== null} onClose={() => setRenaming(null)} title="Rename template">
        <form className="es-form" onSubmit={(event) => void rename(event)}>
          <label className="es-field__label" htmlFor="es-rename">Name</label>
          <input id="es-rename" className="es-input" autoFocus value={name} onChange={(event) => setName(event.target.value)} />
          <div className="es-form__actions">
            <button type="button" className="es-btn es-btn--quiet" onClick={() => setRenaming(null)}>Cancel</button>
            <button type="submit" className="es-btn es-btn--primary" disabled={!name.trim()}><Pencil size={16} aria-hidden="true" />Rename</button>
          </div>
        </form>
      </Dialog>

      <Dialog open={deleting !== null} onClose={() => setDeleting(null)} title="Delete this template?">
        <div className="es-form">
          <p>“{deleting?.name}” will be removed {shared ? 'for everyone who uses Email Studio' : 'from this browser'}. {deleting?.starterId && deleting.starterId === deleting.id ? 'It is a starter template, so you can bring back the original later with Restore starter templates.' : 'This can’t be undone.'}</p>
          <div className="es-form__actions">
            <button type="button" className="es-btn es-btn--quiet" onClick={() => setDeleting(null)}>Cancel</button>
            <button type="button" className="es-btn es-btn--danger" onClick={() => void remove()}><Trash2 size={16} aria-hidden="true" />Delete</button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
