import dayjs from 'dayjs';
import 'dayjs/locale/vi';
import 'dayjs/locale/en';
import { SystemTooltip } from "../components/velica/SystemTooltip";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Segmented } from 'antd';
import catalog from './ui.txt?raw';
import { ApiError, DemoServiceError } from '../api/apiError';
import { getErrorTemplate } from './errorMessages';

export type Language = 'vi' | 'en';
type MessageValues = Record<string, string | number>;
const languageStorageKey = 'velica.language';

function getInitialLanguage(): Language {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(languageStorageKey) === 'en' ? 'en' : 'vi';
  } catch {
    return 'vi';
  }
}

const english = new Map(catalog.replace(/^\uFEFF/, '').trim().split(/\r?\n/).map((line) => {
  const split = line.indexOf('|');
  return [line.slice(0, split), line.slice(split + 1)] as const;
}));

export function translate(language: Language, text: string, values?: MessageValues) {
  const message = language === 'en' ? english.get(text) ?? text : text;
  return values ? message.replace(/\{(\w+)\}/g, (match, key: string) => (
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : match
  )) : message;
}

export const I18nContext = createContext({
  language: 'vi' as Language,
  setLanguage: (_language: Language) => {},
  locale: 'vi-VN',
  t: (text: string, values?: MessageValues) => translate('vi', text, values),
});

const unexpectedError = 'Đã xảy ra lỗi. Vui lòng thử lại.';

export function translateError(language: Language, cause: unknown, fallback = unexpectedError): string {
  if (cause instanceof ApiError) {
    const template = getErrorTemplate(cause.code, language);
    if (template) {
      let missing = false;
      const message = template.replace(/\{(\w+)\}/g, (_, key: string) => {
        if (Object.prototype.hasOwnProperty.call(cause.params, key)) return String(cause.params[key]);
        missing = true;
        return '';
      });
      if (!missing) return message;
    }
  } else if (cause instanceof Error && english.has(cause.message)) {
    return translate(language, cause.message);
  } else if (cause instanceof DemoServiceError) {
    if (english.has(cause.message)) return translate(language, cause.message);
    if (language === 'vi') return cause.message;
  }
  return translate(language, fallback);
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, updateLanguage] = useState<Language>(getInitialLanguage);
  const setLanguage = useCallback((next: Language) => {
    updateLanguage(next);
    try {
      window.localStorage.setItem(languageStorageKey, next);
    } catch {
      // Keep the selection in memory if browser storage is unavailable.
    }
  }, []);
  const t = useCallback((text: string, values?: MessageValues) => translate(language, text, values), [language]);
  const locale = language === 'en' ? 'en-US' : 'vi-VN';
  useEffect(() => {
    document.documentElement.lang = language;
    dayjs.locale(language);
  }, [language]);
  const value = useMemo(() => ({ language, setLanguage, locale, t }), [language, setLanguage, locale, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  const tError = useCallback((cause: unknown, fallback?: string) => (
    translateError(context.language, cause, fallback)
  ), [context.language]);
  return { ...context, tError };
}

export function useLocalizedError() {
  const { t, tError } = useI18n();
  const [error, setError] = useState<{ cause: unknown; fallback: string } | string>('');
  const set = useCallback((cause: unknown, fallback?: string) => {
    setError(fallback !== undefined || typeof cause !== 'string' ? { cause, fallback: fallback ?? unexpectedError } : cause);
  }, []);
  return [typeof error === 'string' ? t(error) : tError(error.cause, error.fallback), set] as const;
}

export function LanguageSwitcher() {
  const { language, setLanguage } = useI18n();
  return <Segmented<Language> aria-label={language === 'en' ? 'Language' : 'Ngôn ngữ'} size="small"
    value={language} onChange={setLanguage} options={[
      { value: 'vi', label: <SystemTooltip title="Tiếng Việt"><span lang="vi">VI</span></SystemTooltip> },
      { value: 'en', label: <SystemTooltip title="English"><span lang="en">EN</span></SystemTooltip> },
    ]} />;
}
