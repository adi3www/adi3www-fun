// Keep the single landing page. Follow the visitor's last language choice
// when opening a section, without redirecting a direct URL.
window.addEventListener('pageshow', function () {
  var prefix = '';
  try {
    if (localStorage.getItem('adi3www-lang') === 'id') prefix = '/id';
  } catch (_) {}
  document.querySelectorAll('a[href^="/"]').forEach(function (a) {
    var path = a.pathname.replace(/^\/id\//, '/');
    if (['/about/', '/journal/', '/tools/'].includes(path)) a.setAttribute('href', prefix + path);
  });
});
