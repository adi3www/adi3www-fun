// Keep the single landing page. Follow the visitor's last language choice
// when opening a section, without redirecting a direct URL.
window.addEventListener('pageshow', function () {
  var prefix = '';
  try {
    if (localStorage.getItem('adi3www-lang') === 'id') prefix = '/id';
  } catch (_) {}
  document.querySelectorAll('[data-id]').forEach(function (node) {
    if (!node.dataset.en) node.dataset.en = node.textContent;
    node.textContent = prefix ? node.dataset.id : node.dataset.en;
    node.lang = prefix ? 'id' : 'en';
  });
  document.querySelectorAll('a[href^="/"]').forEach(function (a) {
    var path = a.pathname.replace(/^\/id\//, '/');
    if (['/about/', '/journal/', '/tools/', '/tools/ip/', '/tools/dca/', '/tools/be/', '/privacy/'].includes(path)) a.setAttribute('href', prefix + path);
  });
});
