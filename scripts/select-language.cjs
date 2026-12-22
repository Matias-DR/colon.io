const assert = require('node:assert/strict');

async function chooseLanguage(page, lang) {
  const trigger = page.getByRole('combobox', { name: /^(Language|Idioma)$/ });
  assert.equal(await trigger.getAttribute('data-slot'), 'select-trigger');
  await trigger.click();
  await page.getByRole('option', { name: lang === 'es' ? 'Español' : 'English', exact: true }).click();
  await page.getByRole('listbox').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('html').getAttribute('lang'), lang);
}

module.exports = { chooseLanguage };
