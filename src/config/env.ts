export type ApiMode = 'mock' | 'http';

export interface AppConfig {
  readonly apiMode: ApiMode;
  readonly apiBaseUrl: string;
  readonly wsUrl: string;
  readonly enableDemoUi: boolean;
  readonly schoolEmailDomain: string;
  readonly defaultFaculty: string;
}

const rawMode = import.meta.env.VITE_API_MODE;
const rawBaseUrl = import.meta.env.VITE_API_BASE_URL;
const rawWsUrl = import.meta.env.VITE_WS_URL;
const rawDomain = import.meta.env.VITE_SCHOOL_EMAIL_DOMAIN;
const rawFaculty = import.meta.env.VITE_DEFAULT_FACULTY;

export const APP_CONFIG: AppConfig = {
  apiMode: rawMode === 'http' ? 'http' : 'mock',
  apiBaseUrl: (typeof rawBaseUrl === 'string' && rawBaseUrl.trim() ? rawBaseUrl.trim() : '/api').replace(/\/+$/, ''),
  wsUrl: typeof rawWsUrl === 'string' ? rawWsUrl.trim() : '',
  enableDemoUi: import.meta.env.VITE_ENABLE_DEMO_UI !== 'false',
  schoolEmailDomain: typeof rawDomain === 'string' && rawDomain.trim() ? rawDomain.trim() : 'velica.edu.vn',
  defaultFaculty: typeof rawFaculty === 'string' ? rawFaculty.trim() : '',
};
