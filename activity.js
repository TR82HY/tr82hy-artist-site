(() => {
  const endpoint = 'https://tr82hy-artist-site.vercel.app/api/activity';
  const numbers = new Intl.NumberFormat();
  function display(id, value) {
    const field = document.getElementById('activity-' + id);
    if (Number.isSafeInteger(value) && value >= 0) {
      field.textContent = numbers.format(value);
      field.removeAttribute('aria-label');
    } else {
      field.textContent = '—';
      field.setAttribute('aria-label', 'Count unavailable');
    }
  }
  async function loadTraffic() {
    let options;
    if (navigator.doNotTrack !== '1' && !navigator.globalPrivacyControl && crypto.randomUUID) {
      const fields = new URLSearchParams({view: crypto.randomUUID()});
      try {
        let visitor = localStorage.getItem('tr82hy-browser');
        if (!visitor || !/^[0-9a-f-]{36}$/i.test(visitor)) {
          visitor = crypto.randomUUID();
          localStorage.setItem('tr82hy-browser', visitor);
        }
        fields.set('visitor', visitor);
      } catch { /* Storage is optional for counting views. */ }
      options = {method: 'POST', headers: {'Content-Type': 'text/plain'}, body: fields.toString()};
    }
    let counts = {};
    try {
      let response = await fetch(endpoint, options);
      if (!response.ok && options) response = await fetch(endpoint);
      if (response.ok) counts = await response.json();
    } catch { /* Unavailable counters retain their placeholder. */ }
    for (const key of ['views', 'visitors', 'countries']) display(key, counts[key]);
  }
  async function loadMasters() {
    let count;
    try {
      const response = await fetch('https://tr82hy-artist-site.vercel.app/api/completed-masters', {credentials: 'omit'});
      if (response.ok) count = (await response.json()).completed;
    } catch { /* Traffic totals remain independent of the mastering service. */ }
    display('masters', count);
  }
  function start() {
    loadTraffic();
    loadMasters();
  }
  if (document.prerendering) document.addEventListener('prerenderingchange', start, {once: true});
  else start();
})();
