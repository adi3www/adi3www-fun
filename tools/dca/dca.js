(function () {
  var $ = function (id) {
    return document.getElementById(id);
  };

  // Validate the whole amount before removing US thousands separators.
  function num(id) {
    var s = $(id).value.trim().toLowerCase();
    var m = s.match(/^\$?\s*((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)(e[+-]?\d+)?\s*([kmb])?$/);
    if (!m) return NaN;
    var value = Number(m[1].replace(/,/g, '') + (m[2] || ''));
    // Reject underflow instead of treating a nonzero amount as zero.
    if (value === 0 && /[1-9]/.test(m[1])) return NaN;
    value *= { k: 1e3, m: 1e6, b: 1e9 }[m[3]] || 1;
    return Number.isFinite(value) ? value : NaN;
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
        return '$' + (n / units[i][0]).toFixed(2).replace(/\.00$|(\.\d)0$/, '$1') + units[i][1];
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
      $('out').innerHTML = '<p class="hint">' + 'fill in the four fields to see your new avg.' + '</p>';
      return;
    }

    if (!(avg > 0 && inv > 0 && now > 0 && amt >= 0)) {
      $('out').innerHTML = '<p class="err">use numbers above 0, like 1.5k or 1,500. new buy can also be 0.</p>';
      return;
    }

    var total = inv + amt;
    var held = inv / avg;
    var added = amt / now;
    var units = held + added;
    var newAvg = total / units;
    var avgChange = (newAvg / avg - 1) * 100;
    var value = units * now;
    // At constant supply, buying at the current price leaves dollar P/L unchanged.
    var change = now / avg - 1;
    var pnl = inv * change;
    var vsOld = change * 100;
    var vsNew = (now / newAvg - 1) * 100;
    var gain = (newAvg / now - 1) * 100;
    if (held === 0 || (amt > 0 && added === 0) || newAvg === 0 || value === 0 ||
        ![total, units, newAvg, avgChange, value, pnl, vsOld, vsNew, gain].every(Number.isFinite)) {
      $('out').innerHTML = '<p class="err">these values are outside the supported calculation range.</p>';
      return;
    }
    var down = avgChange <= 0;

    var html =
      '<p class="big"><small>' + 'your avg buy' + '</small>' +
      '<strong>' + fp(avg) + ' mc → ' + fp(newAvg) + ' mc</strong>' +
      '<em class="' + (down ? 'good' : 'bad') + '">(' + Math.abs(avgChange).toFixed(2) + '% ' + (down ? 'lower' : 'higher') + ')</em></p>';

    html += row('total invested', fu(total));
    html += row('value at current mc', fu(value));
    html += row('profit or loss before fees', (pnl < 0 ? '-' : '') + fu(Math.abs(pnl)), pnl < 0 ? 'bad' : 'good');
    if (newAvg > now) html += row('gain to break even', pc(gain));
    html += row('current mc vs your old avg', pc(vsOld), now <= avg ? 'bad' : 'good');
    html += row('current mc vs your new avg', pc(vsNew), now <= newAvg ? 'bad' : 'good');
    $('out').innerHTML = html;
  }

  var fields = document.querySelectorAll('main input');
  Array.prototype.forEach.call(fields, function (el) {
    el.addEventListener('input', calc);
  });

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