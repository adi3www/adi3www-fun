(function () {
  var $ = function (id) {
    return document.getElementById(id);
  };
  var tr = window.I18N.t;
  var mode = 'mc';

  // Parse market cap input with optional k, m, or b suffix
  function num(id) {
    var s = String($(id).value).replace(/[$,\s]/g, '').toLowerCase();
    var m = s.match(/^([0-9]*\.?[0-9]+(?:e-?[0-9]+)?)([kmb])?$/);
    if (!m) {
      return NaN;
    }
    return parseFloat(m[1]) * ({ k: 1e3, m: 1e6, b: 1e9 }[m[2]] || 1);
  }

  function numPct(id) {
    var v = parseFloat(String($(id).value).replace(/[%,\s]/g, ''));
    return isFinite(v) ? v : NaN;
  }

  function fp(n) {
    var units = [
      [1e9, 'b'],
      [1e6, 'm'],
      [1e3, 'k']
    ];
    for (var i = 0; i < units.length; i++) {
      if (n >= units[i][0]) {
        return '$' + (n / units[i][0]).toFixed(2).replace(/\.?0+$/, '') + units[i][1];
      }
    }
    return '$' + n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  function pct(n) {
    return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';
  }

  function row(label, val, cls) {
    return '<div class="row"><span>' + label + '</span><span class="' + (cls || '') + '">' + val + '</span></div>';
  }

  function calc() {
    var out = $('out');
    var loss;
    var avg = null;
    var now;

    if (mode === 'mc') {
      if (!$('avg').value.trim() || !$('now').value.trim()) {
        out.innerHTML = '<p class="hint">' + tr('fill in both fields to see what you need.') + '</p>';
        return;
      }
      avg = num('avg');
      now = num('now');
      if (!(avg > 0 && now > 0)) {
        out.innerHTML = '<p class="err">' + tr('both fields need numbers above 0.') + '</p>';
        return;
      }
      if (now >= avg) {
        out.innerHTML =
          '<p class="big big-lg"><small>' + tr('you are not down') + '</small><strong class="good">+' +
          pct((now / avg - 1) * 100) +
          '</strong></p>' +
          row(tr('avg buy'), fp(avg) + ' mc') +
          row(tr('current mc'), fp(now) + ' mc');
        return;
      }
      loss = (1 - now / avg) * 100;
    } else {
      if (!$('loss').value.trim()) {
        out.innerHTML = '<p class="hint">' + tr('type your loss to see what you need.') + '</p>';
        return;
      }
      loss = Math.abs(numPct('loss'));
      if (!(loss > 0 && loss < 100)) {
        out.innerHTML = '<p class="err">' + tr('loss must be above 0% and below 100%.') + '</p>';
        return;
      }
    }

    var need = (loss / (100 - loss)) * 100;
    var html =
      '<p class="big big-lg"><small>' + tr('to get back to break even it needs') + '</small><strong class="good">+' +
      pct(need) +
      '</strong></p>';
    html += row(tr('your loss'), '-' + pct(loss), 'bad');
    html += row(tr('multiple needed'), (100 / (100 - loss)).toLocaleString('en-US', { maximumFractionDigits: 2 }) + 'x');
    if (avg) {
      html += row(tr('break-even mc'), fp(avg) + ' mc');
    }
    out.innerHTML = html;
  }

  var fields = document.querySelectorAll('main input');
  Array.prototype.forEach.call(fields, function (el) {
    el.addEventListener('input', calc);
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-mode]'), function (btn) {
    btn.addEventListener('click', function () {
      mode = btn.getAttribute('data-mode');
      Array.prototype.forEach.call(document.querySelectorAll('[data-mode]'), function (x) {
        x.classList.toggle('on', x === btn);
        x.setAttribute('aria-pressed', x === btn ? 'true' : 'false');
      });
      $('p-mc').hidden = mode !== 'mc';
      $('p-loss').hidden = mode !== 'loss';
      $('hint').hidden = mode !== 'mc';
      calc();
    });
  });

  document.addEventListener('langchange', calc);

  // Include hidden inputs and clear rendered results before history snapshots.
  function clearAll() {
    fields.forEach(function (field) { field.value = ''; });
    calc();
  }
  $('clear-all').addEventListener('click', function () {
    clearAll();
    $(mode === 'loss' ? 'loss' : 'avg').focus();
  });
  window.addEventListener('pagehide', clearAll);
  window.addEventListener('pageshow', function (event) {
    if (event.persisted) clearAll();
  });

  clearAll();
})();