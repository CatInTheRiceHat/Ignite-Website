import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import { notFoundMetadata, pageMetadata } from '../../config/pageMetadata';

interface LayoutProps {
  children: React.ReactNode;
}

const Layout = ({ children }: LayoutProps) => {
  const { pathname, hash, key } = useLocation();

  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);

  // The key changes on every press, so pressing the same menu link again goes back to its section.
  useEffect(() => {
    if (!hash) return;
    const frame = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, [pathname, hash, key]);

  useEffect(() => {
    const canonicalPath = pathname.replace(/\/+$/, '') || '/';
    const metadata = pageMetadata[canonicalPath] ?? notFoundMetadata;
    const url = `https://ignitefindyourfire.org${canonicalPath}`;
    document.title = metadata.title;
    const values = {
      'meta[name="description"]': metadata.description,
      'meta[property="og:title"]': metadata.title,
      'meta[property="og:description"]': metadata.description,
      'meta[property="og:url"]': url,
    };
    Object.entries(values).forEach(([selector, value]) => {
      const element = document.querySelector<HTMLMetaElement>(selector);
      if (element) element.content = value;
    });
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) canonical.href = url;
  }, [pathname]);

  if (['/sponsors', '/donate', '/donate/thank-you', '/second-life', '/second-life/preview', '/confirmation', '/thank-you', '/unsubscribe'].includes(pathname.replace(/\/+$/, ''))) return <main>{children}</main>;

  return (
    <div className="flex flex-col min-h-screen">
      <Navbar />
      <main className="flex-grow pt-[var(--header)]">
        {children}
      </main>
      <Footer />
    </div>
  );
};

export default Layout;