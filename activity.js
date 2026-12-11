(() => {
  const endpoint = '/api/activity';
  async function record() {
    if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl || !crypto.randomUUID) return;
    const fields = new URLSearchParams({ view: crypto.randomUUID() });
    try {
      let visitor = localStorage.getItem('tr82hy-browser');
      if (!visitor || !/^[0-9a-f-]{36}$/i.test(visitor)) {
        visitor = crypto.randomUUID();
        localStorage.setItem('tr82hy-browser', visitor);
      }
      fields.set('visitor', visitor);
    } catch { /* Storage is optional for counting views. */ }
    try {
      await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: fields.toString()
      });
    } catch { /* A failed count must not affect the page. */ }
  }
  if (document.prerendering) document.addEventListener('prerenderingchange', record, { once: true });
  else record();
})();
