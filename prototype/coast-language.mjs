export const languages = {
  en: { name: 'English', label: 'Language' },
  es: { name: 'Español', label: 'Idioma' },
};

export function coastLanguage(preference) {
  if (Object.hasOwn(languages, preference)) return preference;
  const locales = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const locale of locales) {
    const language = locale.toLowerCase().split('-')[0];
    if (Object.hasOwn(languages, language)) return language;
  }
  return 'en';
}
