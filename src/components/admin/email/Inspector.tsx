import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { COURSE_CATALOG } from '../../../lib/email/assets';
import { BLOCK_INFO, CALLOUT_TONES, HEADING_PRESETS, newId } from '../../../lib/email/blocks';
import { FONTS, SOCIAL_PLATFORMS } from '../../../lib/email/brand';
import {
  TEMPLATE_CATEGORIES, type Audience, type EmailBlock, type EmailTemplate, type EmailTheme, type FontKey,
  type SocialPlatform, type Surface, type TemplateAudience, type TemplateCategory,
} from '../../../lib/email/types';
import { ImageField } from './AssetPicker';
import { AlignField, ColorField, Field, NumberField, Section, SegmentedField, SelectField, TextField, Toggle, type Option } from './fields';
import { RichTextField } from './RichTextField';

type Change<B extends EmailBlock> = (patch: Partial<B>) => void;
type Props<T extends EmailBlock['type']> = { block: Extract<EmailBlock, { type: T }>; change: Change<Extract<EmailBlock, { type: T }>> };

const LINK_HINT = 'A web address, or a merge field such as {{dashboard_link}}.';

/** Reorder, remove and add rows in a list of items (checklist steps, social links). */
function ListEditor<T extends { id: string }>({ items, onChange, render, addLabel, create, itemLabel }: {
  items: T[]; onChange: (items: T[]) => void; render: (item: T, update: (patch: Partial<T>) => void) => React.ReactNode; addLabel: string; create: () => T; itemLabel: string;
}) {
  const move = (index: number, by: number) => {
    const next = [...items];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item);
    onChange(next);
  };
  return (
    <div className="es-list">
      {items.map((item, index) => (
        <div key={item.id} className="es-list__item">
          <div className="es-list__head">
            <span>{itemLabel} {index + 1}</span>
            <span className="es-list__tools">
              <button type="button" className="es-btn es-btn--quiet es-btn--icon es-btn--sm" aria-label={`Move ${itemLabel.toLowerCase()} ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={14} aria-hidden="true" /></button>
              <button type="button" className="es-btn es-btn--quiet es-btn--icon es-btn--sm" aria-label={`Move ${itemLabel.toLowerCase()} ${index + 1} down`} disabled={index === items.length - 1} onClick={() => move(index, 1)}><ArrowDown size={14} aria-hidden="true" /></button>
              <button type="button" className="es-btn es-btn--quiet es-btn--icon es-btn--sm" aria-label={`Remove ${itemLabel.toLowerCase()} ${index + 1}`} onClick={() => onChange(items.filter((other) => other.id !== item.id))}><Trash2 size={14} aria-hidden="true" /></button>
            </span>
          </div>
          {render(item, (patch) => onChange(items.map((other) => (other.id === item.id ? { ...other, ...patch } : other))))}
        </div>
      ))}
      <button type="button" className="es-btn es-btn--ghost es-btn--sm" onClick={() => onChange([...items, create()])}><Plus size={14} aria-hidden="true" />{addLabel}</button>
    </div>
  );
}

function LogoForm({ block, change }: Props<'logo'>) {
  return (
    <>
      <ImageField label="Logo" src={block.src} alt={block.alt} onChange={(image) => change({ ...image, width: image.width ?? block.width })} />
      <NumberField label="Width" value={block.width} min={40} max={400} onChange={(width) => change({ width })} />
      <AlignField value={block.align} onChange={(align) => change({ align })} />
      <TextField label="Link" value={block.href} onChange={(href) => change({ href })} placeholder="https://ignitefindyourfire.org" />
    </>
  );
}

function BannerForm({ block, change }: Props<'banner'>) {
  return (
    <>
      <ImageField label="Artwork" src={block.src} alt={block.alt} onChange={(image) => change({ ...(image.src !== undefined ? { src: image.src } : {}), ...(image.alt !== undefined ? { alt: image.alt } : {}) })} />
      <Toggle label="Run edge to edge" hint="Fills the card’s full width and follows its rounded corners." checked={block.fullBleed} onChange={(fullBleed) => change({ fullBleed })} />
      {!block.fullBleed && <NumberField label="Corner roundness" value={block.radius} max={60} onChange={(radius) => change({ radius })} />}
      <TextField label="Link (optional)" value={block.href} onChange={(href) => change({ href })} tokens hint={LINK_HINT} />
    </>
  );
}

function HeadingForm({ block, change }: Props<'heading'>) {
  const preset = (Object.keys(HEADING_PRESETS) as (keyof typeof HEADING_PRESETS)[]).find((key) => {
    const candidate = HEADING_PRESETS[key];
    return candidate.font === block.font && candidate.level === block.level;
  });
  return (
    <>
      <TextField label="Text" value={block.text} onChange={(text) => change({ text })} rows={2} tokens />
      <SegmentedField label="Style" value={preset ?? 'heading'} onChange={(key) => change(HEADING_PRESETS[key])}
        options={[{ value: 'display', label: 'Display title' }, { value: 'heading', label: 'Heading' }, { value: 'subheading', label: 'Subheading' }]} />
      <NumberField label="Size" value={block.size} min={14} max={56} onChange={(size) => change({ size })} />
      <ColorField label="Colour" value={block.color} onChange={(color) => change({ color })} />
      <AlignField value={block.align} onChange={(align) => change({ align })} />
    </>
  );
}

function TextForm({ block, change }: Props<'text'>) {
  return (
    <>
      <RichTextField label="Text" value={block.html} onChange={(html) => change({ html })} />
      <NumberField label="Size" value={block.size} min={12} max={28} onChange={(size) => change({ size })} />
      <ColorField label="Colour" value={block.color} onChange={(color) => change({ color })} />
      <AlignField value={block.align} onChange={(align) => change({ align })} />
    </>
  );
}

function ButtonForm({ block, change }: Props<'button'>) {
  return (
    <>
      <TextField label="Label" value={block.label} onChange={(label) => change({ label })} tokens />
      <TextField label="Link" value={block.href} onChange={(href) => change({ href })} tokens hint={LINK_HINT} />
      <SegmentedField label="Style" value={block.variant} onChange={(variant) => change({ variant })} options={[{ value: 'solid', label: 'Filled' }, { value: 'outline', label: 'Outline' }]} />
      <ColorField label={block.variant === 'solid' ? 'Button colour' : 'Outline and text colour'} value={block.color} onChange={(color) => change({ color })} />
      {block.variant === 'solid' && <ColorField label="Text colour" value={block.textColor} onChange={(textColor) => change({ textColor })} />}
      <NumberField label="Text size" value={block.size} min={14} max={24} onChange={(size) => change({ size })} />
      <NumberField label="Corner roundness" value={Math.min(block.radius, 40)} max={40} onChange={(radius) => change({ radius: radius >= 40 ? 999 : radius })} />
      <AlignField value={block.align} onChange={(align) => change({ align })} />
      <Toggle label="Full width" checked={block.fullWidth} onChange={(fullWidth) => change({ fullWidth })} />
      <Toggle label="Show the arrow" hint="Appears on white or orange text." checked={block.arrow} onChange={(arrow) => change({ arrow })} />
    </>
  );
}

function ImageForm({ block, change }: Props<'image'>) {
  return (
    <>
      <ImageField label="Image or GIF" src={block.src} alt={block.alt} onChange={(image) => change({ ...image, width: image.width ?? block.width })} />
      <NumberField label="Width" value={block.width} min={40} max={600} onChange={(width) => change({ width })} />
      <NumberField label="Corner roundness" value={block.radius} max={80} onChange={(radius) => change({ radius })} />
      <AlignField value={block.align} onChange={(align) => change({ align })} />
      <TextField label="Caption (optional)" value={block.caption} onChange={(caption) => change({ caption })} tokens />
      <TextField label="Link (optional)" value={block.href} onChange={(href) => change({ href })} tokens hint={LINK_HINT} />
    </>
  );
}

function ChecklistForm({ block, change }: Props<'checklist'>) {
  return (
    <>
      <SegmentedField label="Markers" value={block.marker} onChange={(marker) => change({ marker })} options={[{ value: 'number', label: 'Numbers' }, { value: 'check', label: 'Check marks' }]} />
      <ColorField label="Marker colour" value={block.accent} onChange={(accent) => change({ accent })} />
      <ListEditor items={block.items} onChange={(items) => change({ items })} itemLabel="Item" addLabel="Add an item" create={() => ({ id: newId(), title: '', text: '' })}
        render={(item, update) => (
          <>
            <TextField label="Title" value={item.title} onChange={(title) => update({ title })} tokens />
            <TextField label="Details" value={item.text} onChange={(text) => update({ text })} rows={2} tokens />
          </>
        )} />
    </>
  );
}

function CalloutForm({ block, change }: Props<'callout'>) {
  const tones = Object.entries(CALLOUT_TONES).map(([value, tone]) => ({ value: value as keyof typeof CALLOUT_TONES, label: tone.label }));
  return (
    <>
      <SegmentedField label="Kind" value={block.tone} onChange={(tone) => change({ tone, fill: CALLOUT_TONES[tone].fill, accent: CALLOUT_TONES[tone].accent })} options={tones} />
      <TextField label="Small label (optional)" value={block.label} onChange={(label) => change({ label })} tokens />
      <TextField label="Title" value={block.title} onChange={(title) => change({ title })} tokens />
      <RichTextField label="Details" value={block.html} onChange={(html) => change({ html })} />
      <ImageField label="Picture (optional)" src={block.imageSrc} alt={block.imageAlt} optional
        onChange={(image) => change({ ...(image.src !== undefined ? { imageSrc: image.src } : {}), ...(image.alt !== undefined ? { imageAlt: image.alt } : {}) })} />
      <ColorField label="Box colour" value={block.fill} onChange={(fill) => change({ fill })} />
      <ColorField label="Accent colour" value={block.accent} onChange={(accent) => change({ accent })} />
    </>
  );
}

function CourseForm({ block, change }: Props<'course'>) {
  const chosen = COURSE_CATALOG.find((course) => course.title === block.title)?.title ?? '';
  return (
    <>
      <SelectField label="Course from the catalog" value={chosen} hint="Fills in the picture, title and description from the website’s course list."
        onChange={(courseTitle) => { const course = COURSE_CATALOG.find((entry) => entry.title === courseTitle); if (course) change(course); }}
        options={[{ value: '', label: 'Custom course' }, ...COURSE_CATALOG.map((course) => ({ value: course.title, label: course.title }))]} />
      <ImageField label="Picture" src={block.imageSrc} alt={block.imageAlt} optional
        onChange={(image) => change({ ...(image.src !== undefined ? { imageSrc: image.src } : {}), ...(image.alt !== undefined ? { imageAlt: image.alt } : {}) })} />
      {block.imageSrc && (
        <SegmentedField label="Layout" value={block.layout} onChange={(layout) => change({ layout })} hint="Use the side layout to list several courses without a long scroll."
          options={[{ value: 'stacked', label: 'Picture on top' }, { value: 'side', label: 'Picture at the side' }]} />
      )}
      <TextField label="Title" value={block.title} onChange={(title) => change({ title })} tokens />
      <TextField label="Tag (optional)" value={block.meta} onChange={(meta) => change({ meta })} placeholder="Independent course, six weeks" />
      <TextField label="Description" value={block.description} onChange={(description) => change({ description })} rows={3} tokens />
      <TextField label="Link text" value={block.buttonLabel} onChange={(buttonLabel) => change({ buttonLabel })} />
      <TextField label="Link" value={block.href} onChange={(href) => change({ href })} tokens hint={LINK_HINT} />
    </>
  );
}

function DividerForm({ block, change }: Props<'divider'>) {
  return (
    <>
      <SegmentedField label="Line" value={block.line} onChange={(line) => change({ line })} options={[{ value: 'solid', label: 'Solid' }, { value: 'dashed', label: 'Dashed' }, { value: 'dotted', label: 'Dotted' }]} />
      <ColorField label="Colour" value={block.color} onChange={(color) => change({ color })} />
      <NumberField label="Thickness" value={block.thickness} min={1} max={8} onChange={(thickness) => change({ thickness })} />
      <NumberField label="Width" value={block.widthPercent} min={10} max={100} step={5} unit="%" onChange={(widthPercent) => change({ widthPercent })} />
    </>
  );
}

function SocialForm({ block, change }: Props<'social'>) {
  const platforms = Object.entries(SOCIAL_PLATFORMS).map(([value, platform]) => ({ value: value as SocialPlatform, label: platform.label }));
  return (
    <>
      <ListEditor items={block.links} onChange={(links) => change({ links })} itemLabel="Link" addLabel="Add a link" create={() => ({ id: newId(), platform: 'instagram' as SocialPlatform, url: '' })}
        render={(link, update) => (
          <>
            <SelectField label="Where it goes" value={link.platform} onChange={(platform) => update({ platform })} options={platforms} />
            <TextField label="Address" value={link.url} onChange={(url) => update({ url })} placeholder={SOCIAL_PLATFORMS[link.platform].placeholder} />
          </>
        )} />
      <SegmentedField label="Icon style" value={block.iconStyle} onChange={(iconStyle) => change({ iconStyle })} hint="Use white icons on an orange or dark background."
        options={[{ value: 'orange', label: 'Orange' }, { value: 'white', label: 'White' }]} />
      <NumberField label="Icon size" value={block.size} min={24} max={48} onChange={(size) => change({ size })} />
      <AlignField value={block.align} onChange={(align) => change({ align })} />
    </>
  );
}

function FooterForm({ block, change }: Props<'footer'>) {
  return (
    <>
      <SegmentedField label="Look" value={block.variant} onChange={(variant) => change({ variant })}
        options={[{ value: 'orange', label: 'Orange' }, { value: 'charcoal', label: 'Charcoal' }, { value: 'plain', label: 'Plain' }]} />
      <Toggle label="Show the Ignite logo" checked={block.showLogo} onChange={(showLogo) => change({ showLogo })} />
      <TextField label="Tagline" value={block.tagline} onChange={(tagline) => change({ tagline })} />
      <RichTextField label="Why they got this email" value={block.html} onChange={(html) => change({ html })} />
      <TextField label="Mailing address" value={block.address} onChange={(address) => change({ address })} rows={2} hint="Bulk email needs a postal address. Ignite’s isn’t on the website, so it is left for you to add." />
      <Toggle label="Include an unsubscribe link" hint="Uses each person’s {{unsubscribe_link}}." checked={block.showUnsubscribe} onChange={(showUnsubscribe) => change({ showUnsubscribe })} />
      {block.showUnsubscribe && <TextField label="Unsubscribe link text" value={block.unsubscribeLabel} onChange={(unsubscribeLabel) => change({ unsubscribeLabel })} />}
      <TextField label="Contact email" value={block.contactEmail} onChange={(contactEmail) => change({ contactEmail })} type="email" />
      <TextField label="Copyright line" value={block.copyright} onChange={(copyright) => change({ copyright })} hint="{{current_year}} becomes this year." />
    </>
  );
}

const AUDIENCE_OPTIONS: Option<'all' | Audience>[] = [{ value: 'all', label: 'Everyone' }, { value: 'student', label: 'Students' }, { value: 'parent', label: 'Parents' }];
const SURFACE_OPTIONS: Option<Surface>[] = [{ value: 'card', label: 'On the card' }, { value: 'page', label: 'On the page' }];

function content(block: EmailBlock, change: (patch: Partial<EmailBlock>) => void) {
  switch (block.type) {
    case 'logo': return <LogoForm block={block} change={change} />;
    case 'banner': return <BannerForm block={block} change={change} />;
    case 'heading': return <HeadingForm block={block} change={change} />;
    case 'text': return <TextForm block={block} change={change} />;
    case 'button': return <ButtonForm block={block} change={change} />;
    case 'image': return <ImageForm block={block} change={change} />;
    case 'checklist': return <ChecklistForm block={block} change={change} />;
    case 'callout': return <CalloutForm block={block} change={change} />;
    case 'course': return <CourseForm block={block} change={change} />;
    case 'divider': return <DividerForm block={block} change={change} />;
    case 'spacer': return <NumberField label="Height" value={block.height} min={4} max={120} onChange={(height) => change({ height })} />;
    case 'social': return <SocialForm block={block} change={change} />;
    case 'footer': return <FooterForm block={block} change={change} />;
  }
}

export function BlockInspector({ block, onChange }: { block: EmailBlock; onChange: (patch: Partial<EmailBlock>) => void }) {
  const bleed = block.type === 'banner' && block.fullBleed;
  return (
    <div className="es-inspector" key={block.id}>
      <header className="es-inspector__head">
        <h2>{BLOCK_INFO[block.type].label}</h2>
        <p>{BLOCK_INFO[block.type].hint}</p>
      </header>
      <Section title="Content">{content(block, onChange)}</Section>
      <Section title="Who sees it">
        <SegmentedField label="Audience" value={block.audience ?? 'all'} options={AUDIENCE_OPTIONS}
          hint="Write one version for students and another for parents by adding a block for each."
          onChange={(audience) => onChange({ audience: audience === 'all' ? undefined : audience })} />
      </Section>
      <Section title="Spacing and background" defaultOpen={false}>
        <SegmentedField label="Placement" value={block.surface} options={SURFACE_OPTIONS} onChange={(surface) => onChange({ surface })} />
        {block.type !== 'spacer' && <NumberField label="Space above" value={block.paddingTop} max={80} onChange={(paddingTop) => onChange({ paddingTop })} />}
        {block.type !== 'spacer' && <NumberField label="Space below" value={block.paddingBottom} max={80} onChange={(paddingBottom) => onChange({ paddingBottom })} />}
        {!bleed && <NumberField label="Space at the sides" value={block.paddingX} max={80} onChange={(paddingX) => onChange({ paddingX })} />}
        <ColorField label="Background" value={block.background} allowNone onChange={(background) => onChange({ background })} />
      </Section>
    </div>
  );
}

const CATEGORY_OPTIONS = TEMPLATE_CATEGORIES.map((category): Option<TemplateCategory> => ({ value: category, label: category }));
const TEMPLATE_AUDIENCES: Option<TemplateAudience>[] = [{ value: 'both', label: 'Students and parents' }, { value: 'student', label: 'Students' }, { value: 'parent', label: 'Parents' }];

export function EmailSettings({ template, onChange }: { template: EmailTemplate; onChange: (patch: Partial<EmailTemplate>) => void }) {
  return (
    <div className="es-inspector">
      <Section title="Inbox">
        <TextField label="Subject line" value={template.subject} onChange={(subject) => onChange({ subject })} tokens count hint="Around 40 characters shows in full on most phones." />
        <TextField label="Preview text" value={template.preheader} onChange={(preheader) => onChange({ preheader })} rows={2} tokens count hint="The grey line after the subject in an inbox." />
        {template.audience !== 'student' && (
          <>
            <TextField label="Subject line for parents" value={template.parentSubject} onChange={(parentSubject) => onChange({ parentSubject })} tokens placeholder="Same as above" />
            <TextField label="Preview text for parents" value={template.parentPreheader} onChange={(parentPreheader) => onChange({ parentPreheader })} tokens placeholder="Same as above" />
          </>
        )}
      </Section>
      <Section title="Sender">
        <TextField label="Sender name" value={template.senderName} onChange={(senderName) => onChange({ senderName })} />
        <TextField label="Sender email address" value={template.senderEmail} onChange={(senderEmail) => onChange({ senderEmail })} type="email" hint="The address has to be verified in Amazon SES before it can send." />
        <TextField label="Reply-to address (optional)" value={template.replyTo} onChange={(replyTo) => onChange({ replyTo })} type="email" placeholder="Replies go to the sender" />
      </Section>
      <Section title="Template">
        <SelectField label="Category" value={template.category} options={CATEGORY_OPTIONS} onChange={(category) => onChange({ category })} />
        <SelectField label="Written for" value={template.audience} options={TEMPLATE_AUDIENCES} onChange={(audience) => onChange({ audience })} />
        <TextField label="Notes" value={template.description} onChange={(description) => onChange({ description })} rows={3} hint="Shown in the template library." />
      </Section>
    </div>
  );
}

const FONT_OPTIONS = (Object.keys(FONTS) as FontKey[]).map((key): Option<FontKey> => ({ value: key, label: FONTS[key].label }));

export function ThemeSettings({ theme, onChange }: { theme: EmailTheme; onChange: (patch: Partial<EmailTheme>) => void }) {
  return (
    <div className="es-inspector">
      <Section title="Colours">
        <ColorField label="Page background" value={theme.pageBackground} onChange={(pageBackground) => onChange({ pageBackground })} />
        <ColorField label="Card background" value={theme.cardBackground} onChange={(cardBackground) => onChange({ cardBackground })} />
        <ColorField label="Card outline" value={theme.cardBorder} onChange={(cardBorder) => onChange({ cardBorder })} />
        <ColorField label="Accent" value={theme.accent} onChange={(accent) => onChange({ accent })} />
        <ColorField label="Links" value={theme.link} onChange={(link) => onChange({ link })} />
        <ColorField label="Checklist and box titles" value={theme.heading} onChange={(heading) => onChange({ heading })} />
        <ColorField label="Checklist and box text" value={theme.text} onChange={(text) => onChange({ text })} />
      </Section>
      <Section title="Typography">
        <SelectField label="Display titles" value={theme.displayFont} options={FONT_OPTIONS} onChange={(displayFont) => onChange({ displayFont })} />
        <SelectField label="Headings" value={theme.headingFont} options={FONT_OPTIONS} onChange={(headingFont) => onChange({ headingFont })} />
        <SelectField label="Body text" value={theme.bodyFont} options={FONT_OPTIONS} onChange={(bodyFont) => onChange({ bodyFont })} hint="Gmail and Outlook don’t load web fonts. They show a similar system font instead." />
        <NumberField label="Base text size" value={theme.baseSize} min={14} max={20} onChange={(baseSize) => onChange({ baseSize })} />
      </Section>
      <Section title="Shape">
        <NumberField label="Content width" value={theme.width} min={480} max={680} step={10} onChange={(width) => onChange({ width })} />
        <NumberField label="Card roundness" value={theme.radius} max={40} onChange={(radius) => onChange({ radius })} />
      </Section>
      <Field label="Dark mode"><p className="es-field__hint">Dark colours are worked out from these automatically. Check them with the Dark preview.</p></Field>
    </div>
  );
}
