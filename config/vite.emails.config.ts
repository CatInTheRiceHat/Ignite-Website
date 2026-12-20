import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Email Studio as one script and one stylesheet for the Moodle plugin local_ignite_emails.
// Run: npm run build:moodle-emails
export default defineConfig({
  plugins: [react()],
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: 'moodle/local/ignite_emails/app', emptyOutDir: true, copyPublicDir: false,
    lib: { entry: 'src/moodle/emailStudio.tsx', name: 'IgniteEmailStudio', formats: ['iife'], fileName: () => 'studio.js', cssFileName: 'studio' },
  },
});
