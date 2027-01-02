(function () {
  var $ = function (id) {
    return document.getElementById(id);
  };
  var mode = 'mc';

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

  function numPct(id) {
    var m = $(id).value.trim().match(/^([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*%?$/);
    return m ? Number(m[1]) : NaN;
  }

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

  function pct(n) {
    return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';
  }

  function row(label, val, cls) {
    return '<div class="row"><span>' + label + '</span><span class="' + (cls || '') + '">' + val + '</span></div>';
  }

  function calc() {
    var out = $('out');
    var rangeError = '<p class="err">these values are outside the supported calculation range.</p>';
    var loss;
    var avg = null;
    var now;

    if (mode === 'mc') {
      if (!$('avg').value.trim() || !$('now').value.trim()) {
        out.innerHTML = '<p class="hint">' + 'fill in both fields to see what you need.' + '</p>';
        return;
      }
      avg = num('avg');
      now = num('now');
      if (!(avg > 0 && now > 0)) {
        out.innerHTML = '<p class="err">use numbers above 0, like 1.5k or 1,500.</p>';
        return;
      }
      var change = (now / avg - 1) * 100;
      if (!Number.isFinite(change)) {
        out.innerHTML = rangeError;
        return;
      }
      if (now >= avg) {
        out.innerHTML =
          '<p class="big big-lg"><small>' + 'you are not down' + '</small><strong class="good">+' +
          pct(change) +
          '</strong></p>' +
          row('avg buy', fp(avg) + ' mc') +
          row('current mc', fp(now) + ' mc');
        return;
      }
      loss = -change;
    } else {
      if (!$('loss').value.trim()) {
        out.innerHTML = '<p class="hint">' + 'type your loss to see what you need.' + '</p>';
        return;
      }
      loss = Math.abs(numPct('loss'));
      if (!(loss > 0 && loss < 100)) {
        out.innerHTML = '<p class="err">enter a loss above 0% and below 100%, like 75% or 37.5%.</p>';
        return;
      }
    }

    // Use the original caps so a rounded loss cannot distort the recovery ratio.
    var multiple = avg ? avg / now : 100 / (100 - loss);
    var need = avg ? (multiple - 1) * 100 : (loss / (100 - loss)) * 100;
    if (loss >= 100 || !Number.isFinite(multiple) || !Number.isFinite(need)) {
      out.innerHTML = rangeError;
      return;
    }
    var html =
      '<p class="big big-lg"><small>' + 'to get back to break even it needs' + '</small><strong class="good">+' +
      pct(need) +
      '</strong></p>';
    // Rounding to -100% would imply recovery is impossible.
    var lossText = loss >= 99.995 ? '&lt;-99.99%' : '-' + pct(loss);
    html += row('your loss', lossText, 'bad');
    html += row('multiple needed', multiple.toLocaleString('en-US', { maximumFractionDigits: 2 }) + 'x');
    if (avg) {
      html += row('break-even mc', fp(avg) + ' mc');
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