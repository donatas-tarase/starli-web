// The interactive previews use the same English sample store in both languages.
const language = document.querySelector('[data-language]');
const alternate = language?.getAttribute('href');
// Preserve bookmarks to the original query-string translation, including anchors.
if (document.documentElement.lang === 'en' && alternate && new URLSearchParams(location.search).get('lang') === 'lt') {
  const target = new URL(alternate, location.origin);
  target.search = location.search;
  target.searchParams.delete('lang');
  target.hash = location.hash;
  location.replace(target.href);
}
function updateSection() {
  const section = document.getElementById(location.hash.slice(1));
  if (section instanceof HTMLDetailsElement) section.open = true;
  if (alternate) language.href = alternate + location.hash;
}
updateSection();
window.addEventListener('hashchange', updateSection);
