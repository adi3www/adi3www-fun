// Use the existing calculators. Examples have no state, storage or network access.
const scenarios = {
  dca: { fields: { avg: '200k', inv: '500', now: '100k', amt: '300' } },
  loss: { tab: '[data-mode="loss"]', fields: { loss: '75' } },
  subnet: { tab: '[data-tab="calc"]', fields: { 'calc-in': '192.0.2.21/26' } },
  plan: { tab: '[data-tab="vlsm"]', fields: {
    'vlsm-net': '192.0.2.0/24', 'vlsm-req': 'lab 60\nwifi 30\ncctv 12', 'vlsm-model': 'std'
  } }
};

document.querySelectorAll('[data-example]').forEach(button => {
  const { fields, tab } = scenarios[button.dataset.example];
  const entries = Object.entries(fields).map(([id, value]) => [document.getElementById(id), value]);
  const note = button.nextElementSibling;
  const reset = () => { note.hidden = true; };
  document.getElementById('clear-all').addEventListener('click', reset);
  window.addEventListener('pagehide', reset);
  for (const [input] of entries) input.addEventListener('input', reset);
  button.hidden = false;
  button.addEventListener('click', () => {
    // Don't replace a partially filled form or a custom reservation model.
    if (entries.some(([field]) => field.tagName === 'SELECT' ? field.value !== 'std' : field.value !== '')) {
      note.hidden = false;
      return;
    }
    if (tab) document.querySelector(tab).click();
    for (const [field, value] of entries) field.value = value;
    const first = entries[0][0];
    first.dispatchEvent(new Event('input', { bubbles: true }));
    first.focus({ preventScroll: true });
    first.closest('label').scrollIntoView({ block: 'center' });
  });
});
