(function () {
  var $ = function (id) {
    return document.getElementById(id);
  };
  var tr = window.I18N.t;

  // Parse market cap and USD input with optional k, m, or b suffix
  function num(id) {
    var s = String($(id).value).replace(/[$,\s]/g, '').toLowerCase();
    var m = s.match(/^([0-9]*\.?[0-9]+(?:e-?[0-9]+)?)([kmb])?$/);
    if (!m) {
      return NaN;
    }
    return parseFloat(m[1]) * ({ k: 1e3, m: 1e6, b: 1e9 }[m[2]] || 1);
  }

  // Format compact market cap string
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

  function fu(n) {
    return '$' + n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  function pc(n) {
    return (n >= 0 ? '+' : '') + n.toFixed(2) + '%';
  }

  function row(label, val, cls) {
    return '<div class="row"><span>' + label + '</span><span class="' + (cls || '') + '">' + val + '</span></div>';
  }

  function calc() {
    var avg = num('avg');
    var inv = num('inv');
    var now = num('now');
    var amt = num('amt');

    var empty = ['avg', 'inv', 'now', 'amt'].some(function (id) {
      return !$(id).value.trim();
    });

    if (empty) {
      $('out').innerHTML = '<p class="hint">' + tr('fill in the four fields to see your new avg.') + '</p>';
      return;
    }

    if (!(avg > 0 && inv > 0 && now > 0 && amt >= 0)) {
      $('out').innerHTML = '<p class="err">' + tr('avg buy, invested and current mc need numbers above 0. new buy can be 0 or more.') + '</p>';
      return;
    }

    var units = inv / avg + amt / now;
    var newAvg = (inv + amt) / units;
    var chg = (newAvg / avg - 1) * 100;
    var down = chg <= 0;

    var html =
      '<p class="big"><small>' + tr('your avg buy') + '</small>' +
      '<strong>' + fp(avg) + ' mc → ' + fp(newAvg) + ' mc</strong>' +
      '<em class="' + (down ? 'good' : 'bad') + '">(' + Math.abs(chg).toFixed(2) + '% ' + tr(down ? 'lower' : 'higher') + ')</em></p>';

    html += row(tr('total invested'), fu(inv + amt));
    // At constant supply, a purchase at the current price changes exposure,
    // while the existing dollar P/L is unchanged before fees and slippage.
    var pnl = inv * (now / avg - 1);
    html += row(tr('value at current mc'), fu(units * now));
    html += row(tr('profit or loss before fees'), (pnl < 0 ? '-' : '') + fu(Math.abs(pnl)), pnl < 0 ? 'bad' : 'good');
    if (newAvg > now) html += row(tr('gain to break even'), pc((newAvg / now - 1) * 100));
    html += row(tr('current mc vs your old avg'), pc((now / avg - 1) * 100), now <= avg ? 'bad' : 'good');
    html += row(tr('current mc vs your new avg'), pc((now / newAvg - 1) * 100), now <= newAvg ? 'bad' : 'good');
    $('out').innerHTML = html;
  }

  var fields = document.querySelectorAll('main input');
  Array.prototype.forEach.call(fields, function (el) {
    el.addEventListener('input', calc);
  });

  document.addEventListener('langchange', calc);

  // Include hidden inputs and clear rendered results before history snapshots.
  function clearAll() {
    fields.forEach(function (field) { field.value = ''; });
    calc();
  }
  $('clear-all').addEventListener('click', function () {
    clearAll();
    $('avg').focus();
  });
  window.addEventListener('pagehide', clearAll);
  window.addEventListener('pageshow', function (event) {
    if (event.persisted) clearAll();
  });

  clearAll();
})();