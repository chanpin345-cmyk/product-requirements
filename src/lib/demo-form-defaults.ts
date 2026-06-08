export const DEMO_FORM_AUTO_FILL_KEY = 'rwa_demo_form_autofill_enabled';

export function isDemoFormAutoFillEnabled() {
  if (typeof window === 'undefined') return true;
  const flag = window.localStorage.getItem(DEMO_FORM_AUTO_FILL_KEY);
  return flag !== 'false';
}

export function getDefaultAdminLoginForm() {
  return {
    email: 'admin@rwa-platform.com',
    password: 'Admin123!@#',
  };
}
