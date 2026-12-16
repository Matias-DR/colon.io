import { nativeSelect } from './ui/primitives.jsx';

const languages = {
  en: { name: 'English', label: 'Language' },
  es: { name: 'Español', label: 'Idioma' },
};

export function coastLanguage(preference) {
  if (Object.hasOwn(languages, preference)) return preference;
  const [browser] = navigator.language.split('-');
  return Object.hasOwn(languages, browser) ? browser : 'en';
}

export function languagePicker(lang, attrs) {
  const options = Object.entries(languages).map(([code, { name }]) =>
    `<option value="${code}" lang="${code}"${code === lang ? ' selected' : ''}>${name}</option>`
  ).join('');
  const select = nativeSelect(options, {
    class: 'ac-lang', name: 'language', 'aria-label': languages[lang].label, ...attrs,
  });
  return `<div class="ac-language"><span aria-hidden="true">${lang.toUpperCase()}</span>${select}</div>`;
}
