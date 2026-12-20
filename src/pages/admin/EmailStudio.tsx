import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Editor } from '../../components/admin/email/Editor';
import { Library } from '../../components/admin/email/Library';
import { StudioProvider, type StudioSetup } from '../../components/admin/email/StudioProvider';
import { EMAIL_STUDIO_PATH } from '../../config/emailStudio';
import '../../components/admin/email/studio.css';

/**
 * The admin section for Ignite's emails: a template library and an editor. It never sends anything.
 * On the website it keeps work in the browser. Inside Moodle it is handed Moodle's storage instead.
 */
export default function EmailStudio(setup: StudioSetup) {
  useEffect(() => {
    const title = document.title;
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex, nofollow';
    document.head.append(robots);
    document.title = 'Email Studio | Ignite Education';
    document.body.dataset.emailStudio = '';
    return () => {
      document.title = title;
      robots.remove();
      delete document.body.dataset.emailStudio;
    };
  }, []);

  return (
    <StudioProvider {...setup}>
      <div className="es-root">
        <Routes>
          <Route path={EMAIL_STUDIO_PATH} element={<Library />} />
          <Route path={`${EMAIL_STUDIO_PATH}/:id`} element={<Editor />} />
          <Route path="*" element={<Navigate to={EMAIL_STUDIO_PATH} replace />} />
        </Routes>
      </div>
    </StudioProvider>
  );
}
