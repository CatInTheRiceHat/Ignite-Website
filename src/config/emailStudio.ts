// Email Studio is a staff tool for designing and previewing Ignite's emails. It has no sign-in
// yet, so it is only reachable in local development unless a build sets VITE_EMAIL_STUDIO=true.
export const EMAIL_STUDIO_ENABLED = import.meta.env.DEV || import.meta.env.VITE_EMAIL_STUDIO === 'true';
export const ADMIN_PATH = '/admin';
export const EMAIL_STUDIO_PATH = `${ADMIN_PATH}/emails`;
export const isAdminPath = (pathname: string) => pathname === ADMIN_PATH || pathname.startsWith(`${ADMIN_PATH}/`);
