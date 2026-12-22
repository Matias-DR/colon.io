export const languages = {
  en: { name: 'English', label: 'Language' },
  es: { name: 'Español', label: 'Idioma' },
};

export function coastLanguage(preference) {
  if (Object.hasOwn(languages, preference)) return preference;
  const [browser] = navigator.language.split('-');
  return Object.hasOwn(languages, browser) ? browser : 'en';
}
