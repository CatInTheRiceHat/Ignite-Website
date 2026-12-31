// Makes email-sized copies of existing Ignite artwork in public/email.
// Email clients need JPG, PNG or GIF (no WebP or SVG) and small files, so the website's
// originals are only resized and re-encoded here. Nothing is redrawn.
// Run: node scripts/build-email-assets.mjs
import { mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FaDiscord, FaEnvelope, FaFacebookF, FaGlobe, FaInstagram, FaLinkedinIn, FaTiktok, FaXTwitter, FaYoutube } from 'react-icons/fa6';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = (file) => path.join(root, 'public', file);
const target = (file) => path.join(root, 'public/email', file);
const ORANGE = '#F07B2A';

// [source in public/, output in public/email/, width in pixels (twice the size shown in the email)]
const photos = [
  ['backgrounds/Winter.jpg', 'scenes/winter.jpg'],
  ['backgrounds/Fall.jpg', 'scenes/fall.jpg'],
  ['backgrounds/Spring.jpg', 'scenes/spring.jpg'],
  ['backgrounds/Summer.jpg', 'scenes/summer.jpg'],
  ['backgrounds/Thank You.jpg', 'scenes/lanterns.jpg'],
  ['backgrounds/Together.jpg', 'scenes/together.jpg'],
  ['backgrounds/Hero.jpg', 'scenes/campfire.jpg'],
  ['backgrounds/Hero 2.jpg', 'scenes/daisies.jpg'],
  ['backgrounds/Hero 3.jpg', 'scenes/stargazing.jpg'],
  ['backgrounds/Hero 4.jpg', 'scenes/stadium.jpg'],
  ['backgrounds/Program.jpg', 'scenes/classroom.jpg'],
  ['backgrounds/Matters.jpg', 'scenes/apple-tree.jpg'],
  ['backgrounds/Practical Learning.jpg', 'scenes/village.jpg'],
  ['backgrounds/Hiring.jpg', 'scenes/studio.jpg'],
  ['backgrounds/Story.png', 'scenes/summit.jpg'],
  ['backgrounds/Launch.jpg', 'scenes/launch.jpg'],
  ['campfire/Candlelings.jpg', 'campfire/candlelings.jpg'],
  ['campfire/Forgelings.jpg', 'campfire/forgelings.jpg'],
  ['campfire/Lanternlings.jpg', 'campfire/lanternlings.jpg'],
  ['badges/December 2026.jpg', 'badges/december-2026.jpg', 720],
  ['badges/January 2027.jpg', 'badges/january-2027.jpg', 720],
  ['courses/Content Creation & Digital Storytelling.jpg', 'courses/content-creation.jpg'],
  ['courses/Communication.jpg', 'courses/communication.jpg'],
  ['courses/Game Development (Scratch).jpg', 'courses/game-development.jpg'],
  ['courses/Productivity, Time Management & Organization.jpg', 'courses/productivity.jpg'],
  ['courses/Digital Design.jpeg', 'courses/digital-design.jpg'],
  ['courses/Science Research.jpeg', 'courses/science-research.jpg'],
  ['courses/Project and Nonprofit Building.jpeg', 'courses/social-impact.jpg'],
  ['courses/Resilience & Stress Management.jpg', 'courses/resilience.jpg'],
  ['courses/AI Literacy.jpeg', 'courses/ai-literacy.jpg'],
  ['courses/3D Design & CAD Fundamentals.jpg', 'courses/3d-design.jpg'],
  ['courses/Onshape.jpg', 'courses/onshape.jpg'],
  ['courses/Cybersecurity, Online Safety & Media Literacy.jpg', 'courses/cybersecurity.jpg'],
  ['courses/Career Exploration & Pathway Planning.jpg', 'courses/career-exploration.jpg'],
  ['courses/Financial Literacy & Economics.jpg', 'courses/financial-literacy.jpg'],
  ['courses/Entrepreneurship & Business Building.jpg', 'courses/entrepreneurship.jpg'],
  ['courses/Leadership, Teamwork & Conflict Resolution.jpg', 'courses/leadership.jpg'],
  ['courses/Civic Literacy & Community Action.jpg', 'courses/civic-literacy.jpg'],
  ['courses/Relationships, Boundaries & Social Skills.jpg', 'courses/relationships.jpg'],
  ['courses/Emergency Preparedness & Safety.jpg', 'courses/emergency-preparedness.jpg'],
  ['courses/Introductory Physics and Astronomy.jpg', 'courses/physics-astronomy.jpg'],
  ['courses/Intro to Computer Science (Python).jpg', 'courses/computer-science.jpg'],
  ['courses/Algebra.jpg', 'courses/algebra.jpg'],
  ['courses/Stock Market.jpg', 'courses/stock-market.jpg'],
];

// Wide artwork cut down to the email banner size, 1120 x 320 (shown at 560 x 160).
// [source in public/, output in public/email/, top edge of the band to keep, as a share of the picture's height.
// A picture that is flatter than a banner already keeps its full height, and has the side to keep there instead.]
const banners = [
  ['backgrounds/Launch.jpg', 'Launch.jpg', 0.18],
  ['backgrounds/Donation.jpg', 'Donation.jpg', 0.195],
  ['backgrounds/Practical Learning.jpg', 'Village.jpg', 0.4],
  ['backgrounds/Thank You.jpg', 'Lanterns.jpg', 0.4],
  ['backgrounds/Referrals.jpg', 'Referrals.jpg', 'right'],
  ['backgrounds/Referral Link.jpg', 'Referral Link.jpg', 'right'],
  ['backgrounds/Gift Card.jpg', 'Gift Card.jpg', 'left'],
];

const cutouts = [
  ['mascots/Full Logo.png', 'logo-full.png', 640],
  ['mascots/Logo.png', 'logo-mark.png', 240],
  ['campfire/Candlelings Medal.png', 'campfire/candlelings-medal.png', 320],
  ['campfire/Forgelings Medal.png', 'campfire/forgelings-medal.png', 320],
  ['campfire/Lanternlings Medal.png', 'campfire/lanternlings-medal.png', 320],
  ...['Mascot', 'Celebrate', 'Confirmation Email', 'Graduation', 'Trophy', 'Laptop', 'Lightbulb', 'Curious', 'Zoom', 'Puzzled',
    'Microphone', 'Research', 'Artist', 'Mentors', 'Mentor', 'Grades', 'Project', 'Productivity', 'Finance', 'AI', 'Miscellaneous', 'Partnerships']
    .map((name) => [`mascots/${name}.png`, `sol/${name.toLowerCase().replace(/\s+/g, '-')}.png`, 480]),
];

const socialIcons = { website: FaGlobe, email: FaEnvelope, instagram: FaInstagram, tiktok: FaTiktok, youtube: FaYoutube, linkedin: FaLinkedinIn, facebook: FaFacebookF, x: FaXTwitter, discord: FaDiscord };

async function write(image, file) {
  await mkdir(path.dirname(target(file)), { recursive: true });
  await image.toFile(target(file));
  return (await stat(target(file))).size;
}

let total = 0;
for (const [from, to, width = 1200] of photos) {
  total += await write(sharp(source(from)).resize({ width, withoutEnlargement: true }).flatten({ background: '#FFF8F0' }).jpeg({ quality: 80, mozjpeg: true }), to);
}
for (const [from, to, keep] of banners) {
  const { width, height } = await sharp(source(from)).metadata();
  const band = Math.round(width * 320 / 1120);
  const image = typeof keep === 'string'
    ? sharp(source(from)).resize(1120, 320, { fit: 'cover', position: keep })
    : sharp(source(from)).extract({ left: 0, top: Math.min(height - band, Math.round(height * keep)), width, height: band }).resize(1120, 320);
  total += await write(image.jpeg({ quality: 82, mozjpeg: true }), to);
}
for (const [from, to, width] of cutouts) {
  total += await write(sharp(source(from)).trim().resize({ width, withoutEnlargement: true }).png({ compressionLevel: 9, palette: true, quality: 90 }), to);
}

// Round social buttons, 64px (shown at 32px): a white glyph on orange, and an orange glyph on white for orange footers.
for (const [name, Icon] of Object.entries(socialIcons)) {
  for (const [style, disc, glyph] of [['orange', ORANGE, '#FFFFFF'], ['white', '#FFFFFF', ORANGE]]) {
    const icon = renderToStaticMarkup(createElement(Icon, { size: 32, color: glyph })).replace('<svg ', '<svg x="16" y="16" ');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="${disc}"/>${icon}</svg>`;
    total += await write(sharp(Buffer.from(svg)).png({ compressionLevel: 9 }), `social/${name}-${style}.png`);
  }
}

// The website's redirect arrow (Lucide ArrowRight), 40px (shown at 20px) for buttons.
for (const [style, color] of [['white', '#FFFFFF'], ['orange', ORANGE]]) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`;
  total += await write(sharp(Buffer.from(svg)).png({ compressionLevel: 9 }), `arrow-${style}.png`);
}

console.info(`Wrote ${photos.length + banners.length + cutouts.length + Object.keys(socialIcons).length * 2 + 2} email images (${(total / 1024 / 1024).toFixed(1)} MB) to public/email.`);
