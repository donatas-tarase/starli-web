// The interactive previews use the same English sample store in both languages.
const lithuanian = new URLSearchParams(location.search).get('lang') === 'lt';
if (lithuanian) {
  document.documentElement.lang = 'lt';
  for (const text of document.querySelectorAll('[data-lt]')) text.textContent = text.dataset.lt;
  for (const home of document.querySelectorAll('a[href="/"]')) home.href = '/lt/';
}
const language = document.querySelector('[data-language]');
function updateSection() {
  const section = document.getElementById(location.hash.slice(1));
  if (section instanceof HTMLDetailsElement) section.open = true;
  if (language) language.href = location.pathname + (lithuanian ? '' : '?lang=lt') + location.hash;
}
updateSection();
window.addEventListener('hashchange', updateSection);
