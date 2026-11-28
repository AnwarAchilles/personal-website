/*
 * ANWAR ACHILLES   (the folder is profile3/, the project is anwarachilles)
 * The templates live in index.html, every <exura-*> is one ExuraJS module made of a class.
 * A module has no constructor: `static async start()` brings it to life, and it routes itself.
 *
 *   <exura-pages>       Pages               loads the public side
 *     <exura-home-nav>    PagesHomeNav
 *     <exura-home>        PagesHome         /           welcome
 *     <exura-profile>     PagesProfile      /profile    bio & career
 *     <exura-skill>       PagesSkill        /skill      the items of category skill
 *     <exura-follow>      PagesFollow       /follow     the items of category follow, as links
 *     <exura-news>        PagesNews         /news       the articles of dev.to/anwarachilles, 8 a page
 *     <exura-stack>       PagesStack        /stack      how this site is built (plain HTML, nothing fetched)
 *     <exura-project>     PagesProject      /project    every new project, first; try the companion
 *     <exura-companion>   PagesCompanion    every page  the Live2D character, bottom left, only when tried
 *     <exura-promo>       PagesPromo        /           a coming-soon card, bottom left, 30 s after the load
 *     <exura-chat>        PagesChat         every page  a small AI chat, bottom right (POST /api/ai)
 *     <exura-login>       PagesLogin        /login
 *   <exura-dashboard>   Dashboard           loads the private side
 *     <exura-dashboard-nav> DashboardNav
 *     <exura-dashboard-home> DashboardHome    /dashboard
 *     <exura-bio>           DashboardBio      /dashboard/bio   (Neon · table bio)
 *     <exura-career>        DashboardCareer   /dashboard/career   (Neon · table career)
 *     <exura-item>          DashboardItem     /dashboard/item     (Neon · table item: skill, follow)
 *     <exura-icon-picker>   IconPicker        a modal of Simple Icons, for the icon of an item
 *
 *   I   · FUNCTION          helpers, ready before any class (data() keeps the public content in sessionStorage)
 *   II  · CLASS             the modules
 *   III · DOMContentLoaded  start the loaders
 */



/* I · FUNCTION
 * */

// Boxicons (boxicons.com) from the CDN: the stylesheet is fetched once per tab and kept in sessionStorage,
// a reload reads the kept copy; its font paths are made absolute, so the copy still finds the fonts on the CDN
async function boxicons() {
  const cdn = 'https://cdn.jsdelivr.net/npm/boxicons@2.1.4';
  const key = 'anwarachilles.boxicons';
  let css = null;

  try {
    css = sessionStorage.getItem(key);
  } catch (error) {}

  if (!css) {
    try {
      const response = await fetch(`${cdn}/css/boxicons.min.css`);
      if (!response.ok) return;
      css = (await response.text()).replaceAll('../fonts/', `${cdn}/fonts/`);
      sessionStorage.setItem(key, css);
    } catch (error) {
      if (!css) return;
    }
  }

  const style = document.getElementById('boxicons') ?? document.head.appendChild(element('<style id="boxicons"></style>'));
  style.textContent = css;
}

// how long this page took, from the request to the end of the load event (ms), into #loaded
function loaded() {
  addEventListener('load', () => setTimeout(() => {
    const [page] = performance.getEntriesByType('navigation');
    const time = page ? page.loadEventEnd - page.startTime : performance.now();
    document.getElementById('loaded')?.replaceChildren(Math.round(time));
  }));
}

// a script into <head> once (defer-like: in order of the await), resolved when it has run
function loadScript( src ) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const tag = document.createElement('script');
    tag.src = src;
    tag.onload = resolve;
    tag.onerror = () => reject(new Error(`${src} did not load`));
    document.head.append(tag);
  });
}

// one element from an HTML string
function element( html ) {
  const template = document.createElement('template');
  template.innerHTML = html.trim();
  return template.content.firstElementChild;
}

// move to another page (the pages are real paths)
function go( path ) {
  if (location.pathname !== path) location.assign(path);
}

// the session in sessionStorage: { token, expires } or null
function session() {
  try {
    const data = JSON.parse(sessionStorage.getItem('anwarachilles.session'));
    return data && data.expires > Date.now() / 1000 ? data : null;
  } catch (error) {
    return null;
  }
}

function sessionSave( data ) {
  sessionStorage.setItem('anwarachilles.session', JSON.stringify(data));
}

function logout() {
  sessionStorage.removeItem('anwarachilles.session');
  location.assign('/login');
}

// is this path (or one below it) the current one: area('/dashboard')
function area( path ) {
  return location.pathname === path || location.pathname.startsWith(path + '/');
}

// ExuraPHP at /api/*: answers { status, time, json }
async function request( route, { method = 'GET', body = null, token = '' } = {} ) {
  const headers = { 'Accept': 'application/json' };
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const begin = performance.now();
  const response = await fetch(`/api/${route}`, {
    method,
    headers,
    cache: 'no-store',
    body: body ? JSON.stringify(body) : null,
  });
  const json = await response.json().catch(() => ({}));

  // the content changed: the kept copies of data() are old now
  if (method !== 'GET' && !['login', 'ai'].includes(route) && response.ok) dataForget();

  return { status: response.status, time: Math.round(performance.now() - begin), json };
}

// once per tab: the kept copy in sessionStorage when there is one, else load() and keep what it answers
async function kept( key, load ) {
  try {
    const copy = JSON.parse(sessionStorage.getItem(key));
    if (copy) return copy;
  } catch (error) {}

  const value = await load();
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch (error) {}
  return value;
}

// the content for the public pages: GET /api/{route} once per tab, then kept in sessionStorage,
// so a reload reads the kept copy instead of asking the API again. Answers json.data: data('bio') -> { bio }
async function data( route ) {
  return kept(`anwarachilles.data.${route}`, async () => {
    const { status, json } = await request(route);
    if (status !== 200 || !json.data) throw new Error(json.data?.message ?? `GET /api/${route} answered ${status}`);
    return json.data;
  });
}

// the articles of dev.to/anwarachilles, one page of `per` (dev.to answers with CORS), kept like data()
async function devto( page, per = 8 ) {
  return kept(`anwarachilles.devto.${per}.${page}`, async () => {
    const response = await fetch(`https://dev.to/api/articles?username=anwarachilles&page=${page}&per_page=${per}`, {
      headers: { 'Accept': 'application/json' },
    });
    if (!response.ok) throw new Error(`dev.to answered ${response.status}`);
    return response.json();
  });
}

// forget every copy kept by data(): the next data() asks the API again
function dataForget() {
  Object.keys(sessionStorage)
    .filter(key => key.startsWith('anwarachilles.data.'))
    .forEach(key => sessionStorage.removeItem(key));
}

// text safe inside a raw {{{…}}} render: HTML escaped, and no {{ }} left for ExuraJS
function escape( text ) {
  return Exura.escape(text ?? '').replaceAll('{', '&#123;').replaceAll('}', '&#125;');
}

// 2025-09 -> Sep 2025; '' -> Current
function month( value ) {
  if (!value) return 'Current';
  const [year, number] = value.split('-');
  return new Date(year, number - 1).toLocaleString('en', { month: 'short' }) + ' ' + year;
}

// how long from a month to a month (YYYY-MM, '' = now): 1 yr 8 mos
function span( start, end ) {
  const [from, to] = [start, end || new Date().toISOString().slice(0, 7)].map(value => value.split('-').map(Number));
  const months = Math.max(1, (to[0] - from[0]) * 12 + to[1] - from[1]);
  const [years, rest] = [Math.floor(months / 12), months % 12];
  return [years && `${years} yr${years > 1 ? 's' : ''}`, rest && `${rest} mo${rest > 1 ? 's' : ''}`].filter(Boolean).join(' ');
}

// full years since a date (YYYY-MM-DD)
function age( birth ) {
  const [year, number, day] = birth.split('-').map(Number);
  const today = new Date();
  return today.getFullYear() - year - (today.getMonth() + 1 < number || (today.getMonth() + 1 === number && today.getDate() < day) ? 1 : 0);
}

// a floating note, top right (#toasts): it fades by itself, a busy one (…) stays until it is replaced.
// toast(text, tone, current) reuses current when given, so "Saving…" becomes "Item added."; '' removes it
function toast( text, tone = '', current = null ) {
  if (!text) return current?.remove(), null;

  const node = current?.isConnected ? current : document.getElementById('toasts').appendChild(element('<div class="toast" role="status"></div>'));
  const busy = tone === '' && text.endsWith('…');
  node.className = `toast ${busy ? 'busy' : tone}`;
  node.textContent = text;

  clearTimeout(node.timer);
  if (!busy) node.timer = setTimeout(() => node.remove(), tone === 'danger' ? 6000 : 3000);
  return node;
}

// an icon: an image when it is a URL or a path, else its name as text
function icon( value ) {
  if (!value) return '';
  return /^(https?:\/\/|\/|data:image\/)/.test(value)
    ? `<img class="icon" src="${escape(value)}" alt="">`
    : `<code class="icon">${escape(value)}</code>`;
}

// HH:MM:SS left until a unix time (seconds)
function countdown( until ) {
  const left = Math.max(0, until - Math.floor(Date.now() / 1000));
  return [left / 3600, (left % 3600) / 60, left % 60]
    .map(value => String(Math.floor(value)).padStart(2, '0'))
    .join(':');
}



/* II · CLASS
 * Exura.module(Class) gives the class its dom, state, effect, render and router.
 * ExuraJS takes the tag from the class name: `static name` keeps the class name
 * readable (PagesHome) while the tag stays short (<exura-home>).
 * */


/* PAGES · the public side */

// <exura-pages>: the loader, nothing to render
class Pages {

  static async start() {
    if (area('/dashboard')) return this.dom.remove();

    PagesHomeNav.start();
    PagesHome.start();
    PagesProfile.start();
    PagesSkill.start();
    PagesFollow.start();
    PagesNews.start();
    PagesStack.start();
    PagesProject.start();
    PagesCompanion.start();
    PagesPromo.start();
    PagesChat.start();
    PagesLogin.start();
  }
}
Exura.module(Pages);


// <exura-home-nav>: the links follow the path and the session
class PagesHomeNav {

  static name = 'home-nav';

  static async start() {
    this.state.set('home', location.pathname === '/' ? 'active' : '');
    this.state.set('profile', area('/profile') ? 'active' : '');
    this.state.set('skill', area('/skill') ? 'active' : '');
    this.state.set('follow', area('/follow') ? 'active' : '');
    this.state.set('news', area('/news') ? 'active' : '');
    this.state.set('soon', area('/project') ? 'active' : '');
    this.state.set('login', area('/login') ? 'active' : '');
    this.state.set('account', session() ? '/dashboard' : '/login');
    this.state.set('accountLabel', session() ? 'Dashboard' : 'Login');
    this.render();

    // fixed on top: the page starts below it, and it blurs once the page scrolls
    this.nav = document.querySelector('exura-home-nav nav');
    this.fit();
    this.scroll();
    addEventListener('resize', () => this.fit());
    addEventListener('scroll', () => this.scroll(), { passive: true });
  }

  static fit() {
    document.querySelector('exura-pages').style.setProperty('--nav-height', `${this.nav.offsetHeight}px`);
  }

  static scroll() {
    this.nav.classList.toggle('scrolled', scrollY > 8);
  }
}
Exura.module(PagesHomeNav);


// <exura-home> · /   welcome: the greeting comes from the bio
class PagesHome {

  static name = 'home';

  static async start() {
    this.dom.html('');

    this.router('/', async () => {
      this.state.set('profession', '');
      this.state.set('greeting', 'Hi there…');
      this.effect(() => this.render());

      try {
        const { bio } = await data('bio');
        if (!bio) return this.state.set('greeting', 'Hi there, welcome.');

        this.state.set('profession', bio.profession.toUpperCase());
        this.state.set('greeting', `Hi there, I am ${bio.alias || bio.name}, a developer from Indonesia, focused on building websites.`);
      } catch (error) {
        this.state.set('greeting', 'Hi there, welcome.');
      }
    });
  }
}
Exura.module(PagesHome);


// <exura-profile> · /profile   bio & career
class PagesProfile {

  static name = 'profile';

  static async start() {
    this.dom.html('');

    this.router('/profile', async () => {
      this.state.set('alias', 'Profile');
      this.state.set('profession', '');
      this.state.set('facts', '<li class="whisper">Loading…</li>');
      this.state.set('years', '');
      this.state.set('career', '<p class="whisper">Loading…</p>');
      this.effect(() => this.render());

      try {
        const [{ bio }, { career }] = await Promise.all([data('bio'), data('career')]);
        this.bio(bio);
        this.career(career ?? []);
      } catch (error) {
        this.state.set('facts', '<li class="whisper">The profile does not answer.</li>');
        this.state.set('career', '');
      }
    });
  }

  static bio( bio ) {
    if (!bio) return this.state.set('facts', '<li class="whisper">No bio yet.</li>');

    const facts = [
      ['Full name', bio.name],
      ['Alias', bio.alias],
      ['Profession', bio.profession],
      ['Domicile', bio.domicile],
      ['Age', bio.birth && `${age(bio.birth)} years`],
    ];
    this.state.set('alias', bio.alias || bio.name);
    this.state.set('profession', bio.profession);
    this.state.set('facts', facts.filter(([, value]) => value).map(([label, value]) => `
      <li flex="j:between a:middle"><span class="label">${label}</span><span size="ps:3" text="right">${escape(value)}</span></li>
    `).join(''));
  }

  static career( career ) {
    if (!career.length) return this.state.set('career', '<p class="whisper">No career yet.</p>');

    const first = career.at(-1).start;
    this.state.set('years', `since ${first.slice(0, 4)}`);
    this.state.set('career', career.map(({ title, company, start, end, duties, skills }) => `
      <div size="py:2">
        <article class="glass" size="p:3">
          <span class="label">${month(start)} – ${month(end)} · ${span(start, end)}</span>
          <h3>${escape(title)}</h3>
          <p class="company">${escape(company)}</p>
          ${duties.length ? `<ul class="duties">${duties.map(duty => `<li>${escape(duty)}</li>`).join('')}</ul>` : ''}
          ${skills.length ? `<div class="stack" flex="wrap a:middle" size="pt:2">${skills.map(skill => `<span title="${escape(skill.name)}">${icon(skill.icon) || escape(skill.name)}</span>`).join('')}</div>` : ''}
        </article>
      </div>
    `).join(''));
  }
}
Exura.module(PagesProfile);


// <exura-skill> · /skill   the items of category skill, and how many roles used each
class PagesSkill {

  static name = 'skill';

  static async start() {
    this.dom.html('');

    this.router('/skill', async () => {
      this.state.set('summary', 'Loading…');
      this.state.set('skills', '');
      this.effect(() => this.render());

      try {
        const [{ item }, { career }] = await Promise.all([data('item?category=skill'), data('career')]);
        this.list(item ?? [], career ?? []);
      } catch (error) {
        this.state.set('summary', 'The skills do not answer.');
      }
    });
  }

  static list( items, career ) {
    if (!items.length) return this.state.set('summary', 'No skill yet.');

    const used = {};
    career.forEach(({ skills }) => skills.forEach(({ id }) => used[id] = (used[id] ?? 0) + 1));

    this.state.set('summary', `${items.length} tools I have worked with.`);
    this.state.set('skills', items.map(({ id, name, link, icon: image }) => {
      const tag = link ? `a href="${escape(link)}" target="_blank" rel="noopener"` : 'div';
      return `
        <div size="w:1/2" md:size="w:1/4" xl:size="w:1/6">
          <div size="p:1 h:full">
            <${tag} class="glass skill-card" flex="a:middle" size="p:2">
              ${icon(image)}
              <span size="ps:2">${escape(name)}<small class="whisper">${used[id] ? `${used[id]} role${used[id] > 1 ? 's' : ''}` : ''}</small></span>
            </${tag.split(' ')[0]}>
          </div>
        </div>
      `;
    }).join(''));
  }
}
Exura.module(PagesSkill);


// <exura-follow> · /follow   the items of category follow: a card each, the whole card opens the link
class PagesFollow {

  static name = 'follow';

  static async start() {
    this.dom.html('');

    this.router('/follow', async () => {
      this.state.set('summary', 'Loading…');
      this.state.set('follows', '');
      this.effect(() => this.render());

      try {
        const { item } = await data('item?category=follow');
        this.list(item ?? []);
      } catch (error) {
        this.state.set('summary', 'The links do not answer.');
      }
    });
  }

  // https://www.github.com/anwar-achilles/ -> github.com/anwar-achilles
  static host( link ) {
    try {
      const url = new URL(link);
      return (url.hostname.replace(/^www\./, '') + url.pathname).replace(/\/$/, '');
    } catch (error) {
      return link;
    }
  }

  static list( items ) {
    if (!items.length) return this.state.set('summary', 'No link yet.');

    this.state.set('summary', 'Say hi, or follow along with what I build.');
    this.state.set('follows', items.map(({ name, link, icon: image }) => {
      const tag = link ? `a href="${escape(link)}" target="_blank" rel="noopener me"` : 'div';
      return `
        <div size="w:full" md:size="w:1/2" xl:size="w:1/3">
          <div size="p:1 h:full">
            <${tag} class="glass follow-card" flex="a:middle" size="p:3">
              ${icon(image)}
              <span class="follow-text" size="ps:3">
                <strong>${escape(name)}</strong>
                <small>${link ? escape(this.host(link)) : 'no link yet'}</small>
              </span>
              ${link ? '<span class="follow-go"><i class="bx bx-link-external"></i></span>' : ''}
            </${tag.split(' ')[0]}>
          </div>
        </div>
      `;
    }).join(''));
  }
}
Exura.module(PagesFollow);


// <exura-news> · /news   the articles of dev.to, 8 a page; ?page=2 keeps the page on a reload
class PagesNews {

  static name = 'news';
  static per = 8;

  static async start() {
    this.dom.html('');

    this.router('/news', () => {
      const page = Math.max(1, parseInt(new URLSearchParams(location.search).get('page')) || 1);
      this.state.set('summary', 'Writing from dev.to/anwarachilles.');
      this.state.set('articles', '');
      this.state.set('page', page);
      this.state.set('prev', 'disabled');
      this.state.set('next', 'disabled');
      this.effect(() => this.render());
      this.open(page);
    });
  }

  // show one page: Prev waits on page 1, Next waits when the page is not full
  static async open( page ) {
    this.state.set('page', page);
    this.state.set('prev', 'disabled');
    this.state.set('next', 'disabled');
    this.state.set('articles', '<p class="whisper" size="p:2">Loading…</p>');
    history.replaceState(null, '', page > 1 ? `/news?page=${page}` : '/news');

    try {
      const articles = await devto(page, this.per);
      if (!articles.length) {
        this.state.set('articles', `<p class="whisper" size="p:2">${page > 1 ? 'No more articles.' : 'No article yet.'}</p>`);
      } else {
        this.state.set('articles', articles.map(article => this.card(article)).join(''));
      }
      this.state.set('prev', page > 1 ? '' : 'disabled');
      this.state.set('next', articles.length === this.per ? '' : 'disabled');
    } catch (error) {
      this.state.set('articles', '<p class="whisper" size="p:2">dev.to does not answer, try again later.</p>');
      this.state.set('prev', page > 1 ? '' : 'disabled');
    }
  }

  static go( step ) {
    this.open(Math.max(1, this.state.get('page') + step));
    document.getElementById('news')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  static card({ title, description, url, cover_image, social_image, readable_publish_date, reading_time_minutes, tag_list, public_reactions_count, comments_count }) {
    const cover = cover_image || social_image;
    const tags = (Array.isArray(tag_list) ? tag_list : String(tag_list ?? '').split(',')).filter(Boolean).slice(0, 3);
    return `
      <div size="w:full" md:size="w:1/2" xl:size="w:1/3">
        <div size="p:1 h:full">
          <a class="glass news-card" href="${escape(url)}" target="_blank" rel="noopener" flex="d:column">
            <div class="news-cover">${cover ? `<img src="${escape(cover)}" alt="" loading="lazy">` : `<span>${escape(title.slice(0, 1))}</span>`}</div>
            <div class="news-body" flex="d:column" size="p:3">
              <span class="label">${escape(readable_publish_date ?? '')}${reading_time_minutes ? ` · ${Number(reading_time_minutes)} min read` : ''}</span>
              <h3>${escape(title)}</h3>
              <p>${escape(description ?? '')}</p>
              <div class="news-foot" flex="j:between a:middle">
                <span class="news-tags">${tags.map(tag => `<span>#${escape(tag.trim())}</span>`).join('')}</span>
                <span class="news-stats"><i class="bx bx-heart"></i> ${Number(public_reactions_count ?? 0)}<i class="bx bx-comment"></i> ${Number(comments_count ?? 0)}</span>
              </div>
            </div>
          </a>
        </div>
      </div>
    `;
  }
}
Exura.module(PagesNews);


// <exura-stack> · /stack   how this site is built: the page is written in the HTML, nothing to fetch,
// so it renders once and never again
class PagesStack {

  static name = 'stack';

  static async start() {
    this.dom.html('');

    // the logos as whole tags, in the store of the module ('stack' = its ID): the HTML holds only {{{KEY}}},
    // so the browser never asks for an image before the page renders. A store never triggers an effect
    Exura.store('stack', {
      DEVNEET_LOGO: '<img class="stack-logo" src="https://raw.githubusercontent.com/devneet-id/.github/refs/heads/main/design/anwarachilles/main/v2-logo-1.svg" alt="DEVNEET">',
      RUNE_LOGO: '<img src="https://raw.githubusercontent.com/devneet-id/.github/refs/heads/main/design/mreazenith/rune/v2-logo.svg" width="17px" alt="">',
      EXURA_LOGO: '<img src="https://raw.githubusercontent.com/devneet-id/.github/refs/heads/main/design/mreazenith/exura/v1-logo.svg" width="17px" alt="">',
      VERCEL_LOGO: '<img src="https://vercel.com/favicon.ico" width="17px" alt="">',
      NEON_LOGO: '<img src="https://neon.com/favicon.ico" width="13px" alt="">',
    });

    this.router('/stack', () => {
      this.render();

      // the page was empty when the browser looked for #stack-…: go there now
      if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    });
  }
}
Exura.module(PagesStack);


// <exura-project> · /project   every new project lands here first; the companion can be tried:
// the switch is a flag in sessionStorage, and the page reloads so PagesCompanion wakes up (or not) from the start
class PagesProject {

  static name = 'project';

  static async start() {
    this.dom.html('');

    Exura.store('project', {
      COVER: '<img src="/assets/coming-soon.png" alt="Project Companion" loading="lazy">',
      // the picture of Reliquary is on its way: a blank cover until then
      COVER_RELIQUARY: '<div class="soon-blank"><i class="bx bx-git-repo-forked"></i></div>',
      // Exura and Rune: their logos on a blank cover until their pictures come
      COVER_EXURA: '<div class="soon-blank"><img src="https://raw.githubusercontent.com/devneet-id/.github/refs/heads/main/design/mreazenith/exura/v1-logo.svg" alt="Exura"></div>',
      COVER_RUNE: '<div class="soon-blank"><img src="https://raw.githubusercontent.com/devneet-id/.github/refs/heads/main/design/mreazenith/rune/v2-logo.svg" alt="Rune"></div>',
      // a project still without a picture
      COVER_BLANK: '<div class="soon-blank"><i class="bx bx-cube"></i></div>',
    });

    this.router('/project', () => {
      const on = PagesCompanion.on();
      this.state.set('status', on ? 'Prototype · running in this tab' : 'Prototype');
      this.state.set('tryState', on ? 'on' : '');
      this.state.set('tryButton', on ? 'none' : 'light');
      this.state.set('tryClass', on ? 'ghost' : '');
      this.state.set('tryIcon', on ? 'bx-power-off' : 'bx-play');
      this.state.set('tryLabel', on ? 'Turn the companion off' : 'Try the companion');
      this.state.set('tryNote', on ? 'She stays at the bottom left until the tab closes.' : 'Experimental · loads about 3 MB once, then stays in this tab.');
      this.render();
    });
  }

  // flip the experiment and reload: on also closes the coming-soon card for good
  static toggle() {
    try {
      if (PagesCompanion.on()) {
        sessionStorage.removeItem(PagesCompanion.key);
      } else {
        sessionStorage.setItem(PagesCompanion.key, 'on');
        sessionStorage.setItem(PagesPromo.key, 'closed');
      }
    } catch (error) {}
    location.reload();
  }
}
Exura.module(PagesProject);


// <exura-companion> · every public page   the Live2D character (Project Companion, formerly Ayano).
// Nothing is loaded unless the experiment is on (PagesProject.toggle). Then the four scripts arrive
// (the three runtimes side by side, the plugin after them), the model fits a small box at the bottom left,
// glances around by herself (not at the cursor), and the ticker sleeps while the tab is hidden
class PagesCompanion {

  static name = 'companion';
  static key = 'anwarachilles.experimental.companion';

  static on() {
    try {
      return sessionStorage.getItem(this.key) === 'on';
    } catch (error) {
      return false;
    }
  }

  static async start() {
    if (!this.on() || area('/dashboard')) return this.dom.remove();

    Exura.store('companion', {
      SYSTEM: '/assets/live2d-system',
      MODEL: '/assets/ayano-5.0/ayano.model3.json',
      ZOOM: 1.45,  // the model height over the box height: above 1 crops her at the waist
    });

    try {
      const system = Exura.store('companion').get('SYSTEM');
      await Promise.all([
        loadScript(`${system}/pixi.min.js`),
        loadScript(`${system}/live2dcubismcore.min.js`),
        loadScript(`${system}/live2d.min.js`),
      ]);
      await loadScript(`${system}/index.min.js`);
      await this.setModel();
    } catch (error) {
      console.warn('Companion:', error);
      this.notice = toast('The companion could not wake up.', 'danger', this.notice);
      this.dom.remove();
    }
  }

  static async setModel() {
    const box = document.getElementById('companion');
    const pixi = new PIXI.Application({
      view: document.getElementById('companion-model'),
      resizeTo: box,
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(devicePixelRatio || 1, 2),
    });
    const model = await PIXI.live2d.Live2DModel.from(Exura.store('companion').get('MODEL'), { autoInteract: false });
    pixi.stage.addChild(model);

    Exura.store('companion').set('pixi', pixi);
    Exura.store('companion').set('model', model);
    this.place();

    // the box changes with the screen: resize the renderer, fit the model again
    new ResizeObserver(() => {
      pixi.resize();
      this.place();
    }).observe(box);

    // she does not follow the cursor (autoInteract: false): she looks around by herself
    this.glance();

    // no drawing while nobody looks
    document.addEventListener('visibilitychange', () => (document.hidden ? pixi.ticker.stop() : pixi.ticker.start()));

    box.classList.add('show');
  }

  // look somewhere at random every few seconds, now and then back to the front.
  // The focus controller of the plugin (-1…1 each way) turns the head and the eyes smoothly by itself
  static glance() {
    const model = Exura.store('companion').get('model');
    if (model && !document.hidden) {
      const front = Math.random() < 0.3;
      const x = front ? 0 : (Math.random() * 2 - 1) * 0.85;
      const y = front ? 0 : Math.random() * 0.8 - 0.3;  // a little more up than down
      model.internalModel.focusController.focus(x, y);
    }
    setTimeout(() => this.glance(), 1800 + Math.random() * 3200);
  }

  // fit the model to the box: centered, its head near the top, ZOOM times the box height
  static place() {
    const pixi = Exura.store('companion').get('pixi');
    const model = Exura.store('companion').get('model');
    if (!pixi || !model) return;

    model.scale.set(1);
    const scale = (pixi.screen.height * Exura.store('companion').get('ZOOM')) / model.height;
    model.scale.set(scale);
    model.anchor.set(0.5, 0);
    model.x = pixi.screen.width / 2;
    model.y = pixi.screen.height * 0.04;
  }
}
Exura.module(PagesCompanion);


// <exura-promo> · /   a coming-soon card at the bottom left, never rendered (static markup).
// Only on the home: half a minute after the load it rises from the bottom; ✕ keeps it closed for the tab
class PagesPromo {

  static name = 'promo';
  static key = 'anwarachilles.promo.companion';
  static delay = 30000;

  static async start() {
    let closed = false;
    try {
      closed = sessionStorage.getItem(this.key) === 'closed';
    } catch (error) {}

    if (closed || location.pathname !== '/' || PagesCompanion.on()) return this.dom.remove();

    this.card = document.getElementById('promo');
    addEventListener('load', () => setTimeout(() => {
      this.card.hidden = false;
      requestAnimationFrame(() => requestAnimationFrame(() => this.card.classList.add('show')));
    }, this.delay));
  }

  static close() {
    try {
      sessionStorage.setItem(this.key, 'closed');
    } catch (error) {}

    this.card.classList.remove('show');
    setTimeout(() => this.dom.remove(), 500);
  }
}
Exura.module(PagesPromo);


// <exura-chat> · every public page   a small AI chat at the bottom right, answered by POST /api/ai.
// Its markup stays as written (never rendered), so typing keeps the focus; the turns live in sessionStorage
class PagesChat {

  static name = 'chat';
  static key = 'anwarachilles.chat';

  static async start() {
    this.panel = document.getElementById('chat-panel');
    this.fab = document.getElementById('chat-fab');
    this.log = document.getElementById('chat-log');
    this.hints = document.getElementById('chat-hints');
    this.input = document.getElementById('chat-input');
    this.busy = false;

    try {
      this.turns = JSON.parse(sessionStorage.getItem(this.key)) ?? [];
    } catch (error) {
      this.turns = [];
    }

    this.draw();
    addEventListener('keydown', event => event.key === 'Escape' && !this.panel.hidden && this.toggle(false));
  }

  static toggle( open = this.panel.hidden ) {
    this.panel.hidden = !open;
    this.fab.setAttribute('aria-expanded', String(open));
    this.fab.classList.toggle('open', open);
    if (open) {
      this.log.scrollTop = this.log.scrollHeight;
      this.input.focus();
    }
  }

  static keep() {
    try {
      sessionStorage.setItem(this.key, JSON.stringify(this.turns.slice(-20)));
    } catch (error) {}
  }

  // one bubble: the text escaped, new lines kept
  static bubble( role, text ) {
    return `<div class="chat-turn ${role}"><p>${escape(text).replaceAll('\n', '<br>')}</p></div>`;
  }

  static draw() {
    const hello = this.bubble('assistant', "Hi! I am the assistant of this site. Ask me anything about Anwar: his work, his skills, or how to reach him.");
    this.log.innerHTML = hello + this.turns.map(({ role, text }) => this.bubble(role, text)).join('')
      + (this.busy ? '<div class="chat-turn assistant typing"><p><i></i><i></i><i></i></p></div>' : '');
    this.hints.hidden = this.turns.length > 0;
    this.log.scrollTop = this.log.scrollHeight;
  }

  static send( event ) {
    event.preventDefault();
    const text = this.input.value.trim();
    if (!text) return;
    this.input.value = '';
    this.ask(text);
  }

  static async ask( text ) {
    text = String(text).trim().slice(0, 500);
    if (!text || this.busy) return;

    const history = this.turns.slice(-6);
    this.turns.push({ role: 'user', text });
    this.busy = true;
    this.draw();

    let reply = '';
    try {
      const { status, json } = await request('ai', { method: 'POST', body: { message: text, history } });
      reply = status === 200 ? json.data?.reply ?? '' : '';
      if (!reply) throw new Error(json.data?.message ?? 'The assistant does not answer, try again.');
      this.turns.push({ role: 'assistant', text: reply });
      this.keep();
    } catch (error) {
      this.turns.pop();  // the question was not answered: give it back to the input
      this.input.value = text;
      this.notice = toast(error.message || 'The assistant does not answer, try again.', 'danger', this.notice);
    }

    this.busy = false;
    this.draw();
    this.input.focus();
  }
}
Exura.module(PagesChat);


// <exura-login> · /login   (guests only)
class PagesLogin {

  static name = 'login';

  static async start() {
    this.dom.html('');

    this.router('/login', () => {
      if (session()) return go('/dashboard');

      this.state.set('notice', '');
      this.state.set('tone', '');
      this.effect(() => this.render(), ['notice', 'tone']);
    });
  }

  static async submit( event ) {
    event.preventDefault();
    const password = event.target.password.value;

    this.state.set('tone', '');
    this.state.set('notice', 'Checking…');

    try {
      const { status, json } = await request('login', { method: 'POST', body: { password } });
      if (status !== 200) {
        this.state.set('tone', 'danger');
        this.state.set('notice', json.data?.message ?? 'Login failed.');
        return;
      }

      sessionSave({ token: json.data.token, expires: json.data.expires });
      this.state.set('tone', 'success');
      this.state.set('notice', json.data.message);
      go('/dashboard');
    } catch (error) {
      this.state.set('tone', 'danger');
      this.state.set('notice', 'The API does not answer, serve it: php cast serve');
    }
  }
}
Exura.module(PagesLogin);


/* DASHBOARD · the private side */

// <exura-dashboard>: the loader and the guard, nothing to render
class Dashboard {

  static async start() {
    if (!area('/dashboard')) return this.dom.remove();
    if (!session()) return go('/login');

    // the session ends by itself
    setInterval(() => session() || logout(), 1000);

    DashboardNav.start();
    DashboardHome.start();
    DashboardBio.start();
    DashboardCareer.start();
    DashboardItem.start();
    IconPicker.start();
  }
}
Exura.module(Dashboard);


// <exura-dashboard-nav>: the links follow the path, the current one is .active
class DashboardNav {

  static name = 'dashboard-nav';

  static async start() {
    this.state.set('home', location.pathname.replace(/\/+$/, '') === '/dashboard' ? 'active' : '');
    this.state.set('bio', area('/dashboard/bio') ? 'active' : '');
    this.state.set('career', area('/dashboard/career') ? 'active' : '');
    this.state.set('item', area('/dashboard/item') ? 'active' : '');
    this.render();
  }
}
Exura.module(DashboardNav);


// <exura-dashboard-home> · /dashboard   the session, the API, the schema of Neon
class DashboardHome {

  static name = 'dashboard-home';

  static async start() {
    this.dom.html('');

    const show = () => {
      const { expires } = session();

      this.state.set('countdown', countdown(expires));
      this.state.set('tables', '<li class="whisper">Not checked yet: press Check schema.</li>');

      // the whole module renders only when the tables change;
      // the countdown changes every second, so only its own text is patched
      this.effect(() => this.render(), ['tables']);
      this.effect(() => {
        const clock = this.dom.find('.countdown');
        if (clock) clock.target.textContent = this.state.get('countdown');
      }, ['countdown']);

      setInterval(() => this.state.set('countdown', countdown(expires)), 1000);
    };

    this.router('/dashboard', show);
  }

  // the tables of Neon: GET /api/schema reads them, POST /api/schema creates the missing ones
  static async schema( method = 'GET' ) {
    this.toast = toast(method === 'POST' ? 'Generating the schema…' : 'Checking the schema…', '', this.toast);
    try {
      const { status, json } = await request('schema', { method, token: session()?.token });
      if (status === 401) return logout();

      const tables = json.data?.schema ?? [];
      this.state.set('tables', tables.map(({ table, exists, rows, outdated }) => `
        <li flex="j:between"><code>${escape(table)}</code><span size="ps:3">${!exists ? '✗ missing' : outdated ? '↑ waits for an upgrade' : `✓ ${rows} ${rows === 1 ? 'row' : 'rows'}`}</span></li>
      `).join(''));
      const ready = tables.length && tables.every(table => table.exists && !table.outdated);
      this.toast = status === 200
        ? toast(json.data?.message ?? (ready ? 'The schema is complete.' : 'Some tables wait: press Generate schema.'), ready ? 'success' : 'danger', this.toast)
        : toast(json.data?.message ?? 'The database does not answer.', 'danger', this.toast);
    } catch (error) {
      this.toast = toast('The API does not answer, serve it: php cast serve', 'danger', this.toast);
    }
  }

  static generate() {
    this.schema('POST');
  }
}
Exura.module(DashboardHome);



// <exura-bio> · /dashboard/bio   one row of the table bio (Neon): create, read, update, delete
class DashboardBio {

  static name = 'bio';

  static async start() {
    this.dom.html('');

    this.router('/dashboard/bio', () => {
      this.notice('', '');
      this.fill(null);
      this.effect(() => this.render());
      this.load();
    });
  }

  // read: GET /api/bio
  static async load() {
    this.notice('', 'Loading…');
    try {
      const { status, json } = await request('bio', { token: session()?.token });
      this.fill(json.data?.bio ?? null);
      this.notice(status === 200 ? '' : 'danger', status === 200 ? '' : json.data?.message ?? 'Failed.');
    } catch (error) {
      this.notice('danger', 'The API does not answer, serve it: php cast serve');
    }
  }

  // create (POST) or update (PUT): the form decides by what exists
  static async save( event ) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.target));

    // keep what was typed, a render must not wipe it
    for (const [key, value] of Object.entries(body)) this.state.set(key, value);
    this.notice('', 'Saving…');

    const answer = await this.send(this.bio ? 'PUT' : 'POST', body);
    if (answer) this.fill(answer.bio);
  }

  // delete: DELETE /api/bio
  static async remove() {
    if (!confirm('Delete the bio?')) return;
    this.notice('', 'Deleting…');

    const answer = await this.send('DELETE');
    if (answer) this.fill(null);
  }

  // one write to /api/bio with the token: the data of the answer, or null
  static async send( method, body = null ) {
    try {
      const { status, json } = await request('bio', { method, body, token: session()?.token });
      if (status === 401) return logout();
      if (status >= 300) return this.notice('danger', json.data?.message ?? 'Failed.'), null;

      this.notice('success', json.data.message);
      return json.data;
    } catch (error) {
      this.notice('danger', 'The API does not answer, serve it: php cast serve');
      return null;
    }
  }

  // a bio (or null) into the state
  static fill( bio ) {
    this.bio = bio;
    for (const key of ['name', 'alias', 'profession', 'domicile', 'birth']) {
      this.state.set(key, bio?.[key] ?? '');
    }
    this.state.set('state', bio ? 'Saved' : 'Empty');
    this.state.set('updated', bio?.updated ? ` · ${new Date(bio.updated).toLocaleString()}` : '');
    this.state.set('action', bio ? 'Update' : 'Create');
    this.state.set('deletable', bio ? '' : 'd:none');
  }

  // every notice is a floating toast, one per module
  static notice( tone, text ) {
    this.toast = toast(text, tone, this.toast);
  }
}
Exura.module(DashboardBio);



// <exura-career> · /dashboard/career   the rows of the table career (Neon): create, read, update, delete
class DashboardCareer {

  static name = 'career';

  static async start() {
    this.dom.html('');

    this.router('/dashboard/career', () => {
      this.career = [];
      this.skills = [];
      this.notice('', '');
      this.fill(null);
      this.list();
      this.effect(() => this.render());
      this.load();
    });
  }

  // read: GET /api/career, and the skills to pick from: GET /api/item?category=skill
  static async load() {
    this.notice('', 'Loading…');
    try {
      const [{ status, json }, skills] = await Promise.all([
        request('career', { token: session()?.token }),
        request('item?category=skill', { token: session()?.token }),
      ]);
      this.career = json.data?.career ?? [];
      this.skills = skills.json.data?.item ?? [];
      this.pick(this.picked ?? []);
      this.list();
      this.notice(status === 200 ? '' : 'danger', status === 200 ? '' : json.data?.message ?? 'Failed.');
    } catch (error) {
      this.notice('danger', 'The API does not answer, serve it: php cast serve');
    }
  }

  // create (POST) or update (PUT): the form decides by the entry in edit
  static async save( event ) {
    event.preventDefault();
    const form = new FormData(event.target);
    const body = { ...Object.fromEntries(form), skills: form.getAll('skills').map(Number) };

    // keep what was typed and picked, a render must not wipe it
    for (const [key, value] of Object.entries(body)) if (key !== 'skills') this.state.set(key, value);
    this.pick(body.skills);
    this.notice('', 'Saving…');

    const answer = await this.send(this.editing ? 'PUT' : 'POST', { ...body, id: this.editing?.id });
    if (answer) this.fill(null);
  }

  // edit: the entry goes into the form
  static edit( id ) {
    this.fill(this.career.find(entry => entry.id === id) ?? null);
    this.notice('', '');
    this.dom.find('form')?.scrollIntoView({ behavior: 'smooth' });
  }

  static cancel() {
    this.fill(null);
    this.notice('', '');
  }

  // delete: DELETE /api/career { id }
  static async remove( id ) {
    const entry = this.career.find(entry => entry.id === id);
    if (!entry || !confirm(`Delete "${entry.title} · ${entry.company}"?`)) return;
    this.notice('', 'Deleting…');

    const answer = await this.send('DELETE', { id });
    if (answer && this.editing?.id === id) this.fill(null);
  }

  // one write to /api/career with the token: the data of the answer, or null
  static async send( method, body ) {
    try {
      const { status, json } = await request('career', { method, body, token: session()?.token });
      if (status === 401) return logout();
      if (status >= 300) return this.notice('danger', json.data?.message ?? 'Failed.'), null;

      this.career = json.data.career;
      this.list();
      this.notice('success', json.data.message);
      return json.data;
    } catch (error) {
      this.notice('danger', 'The API does not answer, serve it: php cast serve');
      return null;
    }
  }

  // an entry (or null for a new one) into the form
  static fill( entry ) {
    this.editing = entry;
    for (const key of ['title', 'company', 'start', 'end']) {
      this.state.set(key, entry?.[key] ?? '');
    }
    this.pick((entry?.skills ?? []).map(skill => skill.id));
    this.state.set('duties', (entry?.duties ?? []).join('\n'));
    this.state.set('mode', entry ? `Edit · ${entry.title}` : 'New career');
    this.state.set('action', entry ? 'Update' : 'Add');
    this.state.set('cancelable', entry ? '' : 'd:none');
    if (this.career) this.list();
  }

  // the skills to pick: one checkbox per item of category skill, the picked ones checked
  static pick( ids ) {
    this.picked = ids;
    this.state.set('picks', this.skills.map(skill => `
      <label class="pick" flex="inline a:middle">
        <input type="checkbox" name="skills" value="${Number(skill.id)}"${ids.includes(skill.id) ? ' checked' : ''}>
        ${icon(skill.icon)}<span>${escape(skill.name)}</span>
      </label>
    `).join('') || '<span class="whisper">No skill yet: add one in Item, category Skill.</span>');
  }

  // the list as cards, as the profile page of the old site shows them; the one in edit marked
  static list() {
    this.state.set('count', `${this.career.length} ${this.career.length === 1 ? 'entry' : 'entries'}`);
    this.state.set('list', this.career.map(entry => `
      <div size="py:2">
        <article class="glass${this.editing?.id === entry.id ? ' editing' : ''}" size="p:3">
          <div flex="j:between a:start wrap">
            <div size="pe:3">
              <small>${escape(month(entry.start))} - ${escape(month(entry.end))}</small>
              <h3>${escape(entry.title)}</h3>
              <p class="skills">${entry.skills.map(skill => `<span>${escape(skill.name)}</span>`).join('')}</p>
              <p class="company">${escape(entry.company)}</p>
            </div>
            <div flex="a:middle">
              <div size="p:1"><button button="none" class="ghost" onclick="DashboardCareer.edit(${Number(entry.id)})">Edit</button></div>
              <div size="p:1"><button button="none" class="ghost danger" onclick="DashboardCareer.remove(${Number(entry.id)})">Delete</button></div>
            </div>
          </div>
          <ul class="duties">${entry.duties.map(duty => `<li>${escape(duty)}</li>`).join('')}</ul>
        </article>
      </div>
    `).join('') || '<p class="whisper">No career yet.</p>');
  }



  // every notice is a floating toast, one per module
  static notice( tone, text ) {
    this.toast = toast(text, tone, this.toast);
  }
}
Exura.module(DashboardCareer);



// <exura-item> · /dashboard/item   the rows of the table item (Neon): skill and follow, by category
class DashboardItem {

  static name = 'item';
  static categories = { skill: 'Skill', follow: 'Follow' };

  static async start() {
    this.dom.html('');

    this.router('/dashboard/item', () => {
      this.items = [];
      this.notice('', '');
      this.fill(null);
      this.list();
      this.effect(() => this.render());
      this.load();
    });
  }

  // read: GET /api/item
  static async load() {
    this.notice('', 'Loading…');
    try {
      const { status, json } = await request('item', { token: session()?.token });
      this.items = json.data?.item ?? [];
      this.list();
      this.notice(status === 200 ? '' : 'danger', status === 200 ? '' : json.data?.message ?? 'Failed.');
    } catch (error) {
      this.notice('danger', 'The API does not answer, serve it: php cast serve');
    }
  }

  // create (POST) or update (PUT): the form decides by the item in edit
  static async save( event ) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.target));

    // keep what was typed, a render must not wipe it
    this.keep(body);
    this.notice('', 'Saving…');

    const answer = await this.send(this.editing ? 'PUT' : 'POST', { ...body, id: this.editing?.id });
    if (answer) this.fill(null, body.category);
  }

  // edit: the item goes into the form
  static edit( id ) {
    this.fill(this.items.find(item => item.id === id) ?? null);
    this.notice('', '');
    this.dom.find('form')?.scrollIntoView({ behavior: 'smooth' });
  }

  static cancel() {
    this.fill(null, this.state.get('skill') ? 'skill' : 'follow');
    this.notice('', '');
  }

  // delete: DELETE /api/item { id }
  static async remove( id ) {
    const item = this.items.find(item => item.id === id);
    if (!item || !confirm(`Delete "${this.categories[item.category] ?? item.category} · ${item.name}"?`)) return;
    this.notice('', 'Deleting…');

    const answer = await this.send('DELETE', { id });
    if (answer && this.editing?.id === id) this.fill(null);
  }

  // one write to /api/item with the token: the data of the answer, or null
  static async send( method, body ) {
    try {
      const { status, json } = await request('item', { method, body, token: session()?.token });
      if (status === 401) return logout();
      if (status >= 300) return this.notice('danger', json.data?.message ?? 'Failed.'), null;

      this.items = json.data.item;
      this.list();
      this.notice('success', json.data.message);
      return json.data;
    } catch (error) {
      this.notice('danger', 'The API does not answer, serve it: php cast serve');
      return null;
    }
  }

  // the values of the form into the state; the select keeps its choice by "selected"
  static keep( values ) {
    for (const key of ['name', 'link', 'icon']) this.state.set(key, values[key] ?? '');
    for (const category of Object.keys(this.categories)) {
      this.state.set(category, values.category === category ? 'selected' : '');
    }
  }

  // a picked icon (IconPicker) into the form; what was typed stays, an empty name takes the title
  static icon( url, title = '' ) {
    const values = Object.fromEntries(new FormData(this.dom.find('form').target));
    this.keep({ ...values, icon: url, name: values.name || title });
  }

  // an item (or null for a new one, in a category) into the form
  static fill( item, category = 'skill' ) {
    this.editing = item;
    this.keep(item ?? { category });
    this.state.set('mode', item ? `Edit · ${item.name}` : 'New item');
    this.state.set('action', item ? 'Update' : 'Add');
    this.state.set('cancelable', item ? '' : 'd:none');
    if (this.items) this.list();
  }

  // the list as a table: one row per item, by category, the one in edit marked
  static list() {
    const count = this.items.length;
    this.state.set('count', `${count} ${count === 1 ? 'item' : 'items'}`);

    const items = Object.keys(this.categories).flatMap(category => this.items.filter(item => item.category === category));
    this.state.set('list', !items.length ? '<p class="whisper">No item yet.</p>' : `
      <div class="table-responsive glass">
        <table table="ring:y">
          <thead><tr><th>#</th><th>Category</th><th>Icon</th><th>Name</th><th>Link</th><th></th></tr></thead>
          <tbody>${items.map((item, index) => `
            <tr class="${this.editing?.id === item.id ? 'editing' : ''}">
              <td class="muted">${index + 1}</td>
              <td><span class="tag ${escape(item.category)}">${escape(this.categories[item.category] ?? item.category)}</span></td>
              <td>${icon(item.icon) || '<span class="muted">-</span>'}</td>
              <td><b>${escape(item.name)}</b></td>
              <td class="link">${item.link ? `<a href="${escape(item.link)}" target="_blank" rel="noopener">${escape(item.link)}</a>` : '<span class="muted">-</span>'}</td>
              <td class="actions">
                <button button="none" class="ghost" onclick="DashboardItem.edit(${Number(item.id)})">Edit</button>
                <button button="none" class="ghost danger" onclick="DashboardItem.remove(${Number(item.id)})">Delete</button>
              </td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    `);
  }


  // every notice is a floating toast, one per module
  static notice( tone, text ) {
    this.toast = toast(text, tone, this.toast);
  }
}
Exura.module(DashboardItem);



// <exura-icon-picker>: the icons of Simple Icons, searched by title, slug or alias.
// the list comes once from the npm package (jsDelivr), the pictures from cdn.simpleicons.org;
// a pick writes https://cdn.simpleicons.org/{slug} into the icon of the item
class IconPicker {

  static name = 'icon-picker';
  static source = 'https://cdn.jsdelivr.net/npm/simple-icons@16/data/simple-icons.json';
  static cdn = 'https://cdn.simpleicons.org';
  static shown = 96;

  static async start() {
    this.icons = null;
    this.state.set('status', '');
    this.state.set('results', '');
    this.effect(() => this.render());
  }

  static async open() {
    const search = document.getElementById('icon-search');
    document.getElementById('icon-picker').showModal();
    search.focus();
    search.select();

    if (!this.icons) await this.load();
    this.search(search.value);
  }

  static close() {
    document.getElementById('icon-picker').close();
  }

  // the list of Simple Icons, once: [{ title, slug, words }]
  static async load() {
    this.state.set('status', 'Loading Simple Icons…');
    try {
      const response = await fetch(this.source);
      const icons = await response.json();
      this.icons = icons.map(({ title, slug, aliases }) => ({
        title,
        slug,
        words: [title, slug, ...(aliases?.aka ?? [])].join(' ').toLowerCase(),
      }));
    } catch (error) {
      this.state.set('status', 'Simple Icons does not answer: type the icon by hand.');
    }
  }

  // the icons that hold the words, the ones that start with them first
  static search( query ) {
    if (!this.icons) return;
    const words = query.trim().toLowerCase();
    const found = words
      ? this.icons.filter(icon => icon.words.includes(words))
          .sort((a, b) => b.title.toLowerCase().startsWith(words) - a.title.toLowerCase().startsWith(words))
      : this.icons;

    this.state.set('status', `${found.length} icons${found.length > this.shown ? ` · the first ${this.shown}, type to narrow` : ''}`);
    this.state.set('results', found.slice(0, this.shown).map(icon => `
      <button type="button" class="picker-icon" title="${escape(icon.title)}" onclick="IconPicker.choose('${escape(icon.slug)}')">
        <img src="${this.cdn}/${escape(icon.slug)}" alt="" loading="lazy">
        <span>${escape(icon.title)}</span>
      </button>
    `).join(''));
  }

  static choose( slug ) {
    const icon = this.icons.find(icon => icon.slug === slug);
    DashboardItem.icon(`${this.cdn}/${slug}`, icon?.title ?? '');
    this.close();
  }
}
Exura.module(IconPicker);



/* III · DOMContentLoaded
 * every function and module above is ready: start the loaders
 * */
document.addEventListener('DOMContentLoaded', () => {
  // ExuraCSS dark mode: one attribute, colors balance themselves
  Exura.dom('body').attr('dark', '');

  // the icons: from sessionStorage, or once from the CDN
  boxicons();

  // the footer tells how long the page took
  loaded();

  Pages.start();
  Dashboard.start();

  // public/index.html is static: the year comes from the browser
  document.getElementById('year')?.replaceChildren(new Date().getFullYear());

  document.body.classList.add('awake');
});
