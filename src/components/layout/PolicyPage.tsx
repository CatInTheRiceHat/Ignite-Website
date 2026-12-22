import type { ReactNode } from 'react';

export const PolicyLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} className="rounded font-bold text-[var(--primary-orange)] underline underline-offset-4">{children}</a>
);

export const ContactEmail = () => (
  <PolicyLink href="mailto:contact@ignitefindyourfire.org">contact@ignitefindyourfire.org</PolicyLink>
);

const PolicyPage = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="bg-[var(--bg-cream)]">
    <section className="bg-[var(--primary-orange)] py-20 text-white text-center">
      <div className="container mx-auto px-4">
        <h1 className="text-4xl md:text-6xl font-rammetto text-white">{title}</h1>
      </div>
    </section>
    <div className="max-w-3xl mx-auto px-4 py-16 md:py-20 space-y-5 text-lg leading-relaxed text-[var(--text-light)] [overflow-wrap:anywhere] [&_h2]:pt-8 [&_h2]:text-2xl md:[&_h2]:text-3xl [&_h2]:text-[var(--text-charcoal)] [&_h2:first-child]:pt-0 [&_ul]:list-disc [&_ul]:space-y-3 [&_ul]:pl-6 [&_strong]:text-[var(--text-charcoal)]">
      {children}
    </div>
  </div>
);

export default PolicyPage;
