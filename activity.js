(() => {
  const endpoint = ['www.tr82hy.com','tr82hy.com'].includes(location.hostname) ? '/api/activity' : 'https://tr82hy-artist-site.vercel.app/api/activity';
  // Only the public Umami website ID belongs in this file.
  function trackMusic(view) {
    if (!['www.tr82hy.com','tr82hy.com'].includes(location.hostname) ||
        navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true ||
        window.__tr82hyMusicStarted) return;
    window.__tr82hyMusicStarted = true;
    const hosts = {
      'instagram.com':'instagram','tiktok.com':'tiktok','youtube.com':'youtube','youtu.be':'youtube',
      'facebook.com':'facebook','fb.com':'facebook','google.com':'google','bing.com':'bing',
      'duckduckgo.com':'duckduckgo','linktr.ee':'linktree','spotify.com':'spotify',
      'music.apple.com':'applemusic','soundcloud.com':'soundcloud','tidal.com':'tidal',
      'reddit.com':'reddit','threads.com':'threads','threads.net':'threads','twitter.com':'x',
      'x.com':'x','t.co':'x','discord.com':'discord','snapchat.com':'snapchat','pinterest.com':'pinterest',
      'yahoo.com':'yahoo','bandcamp.com':'bandcamp','tr82hy.com':'internal','chatgpt.com':'chatgpt'
    };
    const matchHost = (name,domain) => name === domain || name.endsWith('.'+domain);
    let referrer = '', origin = 'direct';
    try {
      const ref = new URL(document.referrer);
      if (/^https?:$/.test(ref.protocol)) {
        referrer = ref.origin;
        const base = Object.keys(hosts).find(domain => matchHost(ref.hostname,domain));
        origin = base ? hosts[base] : /^(.+\.)?google\.[a-z.]{2,8}$/.test(ref.hostname) ? 'google' : 'other';
      }
    } catch {}
    const incoming = new URLSearchParams(location.search), allowed = new URLSearchParams();
    function tag(name, choices) {
      const lower = (incoming.get(name)||'').toLowerCase();
      if (!choices.includes(lower)) return '';
      allowed.set(name,lower);
      return lower;
    }
    const source = tag('utm_source',Object.values(hosts).concat('email')) || origin;
    const campaign = tag('utm_campaign',['thurty','cheffrott']);
    const content = tag('utm_content',['hook','performance','studio']);
    tag('utm_medium',['social','organic','paid','email','video','bio','story','referral']);
    const pageUrl = location.pathname + (allowed.toString() ? '?' + allowed : '');
    const send = fields => {
      const body = new URLSearchParams({source,campaign,content,...fields});
      fetch('/api/music-insights',{method:'POST',credentials:'omit',referrerPolicy:'origin',
        headers:{'Content-Type':'text/plain'},body:body.toString(),keepalive:true}).catch(()=>{});
    };
    if (view) send({view});
    const pending = [];
    let tracker;
    window.tr82hyFilter = (type,payload) => {
      if (type !== 'event' || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return false;
      return {...payload,url:pageUrl,referrer};
    };
    function emit(name) {
      if (!tracker) { if (pending.length < 50) pending.push(name);return; }
      try { Promise.resolve(name ? tracker.track(name) : tracker.track()).catch(()=>{}); } catch {}
    }
    function clicked(event) {
      if (!event.isTrusted || event.defaultPrevented || (event.type === 'auxclick' ? event.button !== 1 : event.button !== 0)) return;
      if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl || window.doNotTrack === '1') return;
      const anchor = event.target && event.target.closest && event.target.closest('a[href]');
      if (!anchor) return;
      let url;
      try { url = new URL(anchor.href); } catch { return; }
      if (url.protocol !== 'https:') return;
      let name;
      if (url.hostname === 'music.apple.com') {
        const match = url.pathname.match(/^\/[a-z]{2}\/album\/[^/]+\/(\d+)\/?$/i);
        if (match) name = 'album_'+match[1]+'_apple_music';
        else if (url.pathname === '/us/music-video/thurty/6843126422') name = 'thurty_video_apple_music';
      } else if (url.hostname === 'tidal.com' && url.pathname === '/browse/video/585182047') name = 'thurty_video_tidal';
      else if (url.hostname === 'open.spotify.com' && url.pathname === '/album/1AJiah6T5PYyoqg3B8HVq7') name = 'album_6840202867_spotify';
      else if (url.hostname === 'soundcloud.com' && url.pathname === '/sean-nelson-678504601/sets/cheffrott') name = 'album_6840202867_soundcloud';
      if (name) { send({event:name});emit(name); }
    }
    document.addEventListener('click',clicked);
    document.addEventListener('auxclick',clicked);
    const script = document.createElement('script');
    script.src = 'https://cloud.umami.is/script.js';
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    Object.assign(script.dataset,{websiteId:'15abad55-6d6e-4664-80bd-7a200f06ae18',domains:'www.tr82hy.com,tr82hy.com',
      autoTrack:'false',doNotTrack:'true',excludeHash:'true',beforeSend:'tr82hyFilter',fetchCredentials:'omit'});
    script.addEventListener('load',()=>{
      if (!window.umami || typeof window.umami.track !== 'function') return;
      tracker = window.umami;emit();
      for (const name of pending.splice(0)) emit(name);
    });
    document.head.appendChild(script);
  }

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
    if (navigator.doNotTrack !== '1' && window.doNotTrack !== '1' && !navigator.globalPrivacyControl && crypto.randomUUID) {
      const view = crypto.randomUUID();
      const fields = new URLSearchParams({view});
      try { trackMusic(view); } catch { /* Keep the original totals available. */ }
      try {
        let visitor = localStorage.getItem('tr82hy-browser');
        if (!visitor || !/^[0-9a-f-]{36}$/i.test(visitor)) {
          visitor = crypto.randomUUID();
          localStorage.setItem('tr82hy-browser', visitor);
        }
        fields.set('visitor', visitor);
      } catch { /* Storage is optional for counting views. */ }
      options = {method: 'POST', referrerPolicy:'origin', headers: {'Content-Type': 'text/plain'}, body: fields.toString()};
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

