/* portfolio-v3 — scroll behaviour, all vanilla, no build step */

/* ── pure helpers (unit-tested in test.mjs) ─────────────────── */

// GitHub-style intensity bucket: 0 for none, 1..4 scaled against the busiest day.
export function contribLevel(count, max) {
  if (!count) return 0;
  if (max <= 0) return 0;
  return Math.min(4, Math.ceil((count / max) * 4));
}

export function formatStat(value, prefix = '', suffix = '') {
  return `${prefix}${value}${suffix}`;
}

// Minutes a time zone sits ahead of UTC, read back out of Intl rather than
// parsing a localised date string (which browsers disagree about).
export function zoneOffsetMinutes(timeZone, date = new Date()) {
  const p = new Intl.DateTimeFormat('en-US', {
    timeZone, hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(date).reduce((a, x) => (a[x.type] = x.value, a), {});
  const asUTC = Date.UTC(+p.year, p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  return Math.round((asUTC - Math.floor(date.getTime() / 1000) * 1000) / 60000);
}

// inclusive month count between two 'YYYY-MM' stamps: 2024-03..2024-11 is 9
export function monthsBetween(from, to) {
  const [fy, fm] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm) + 1;
}

export function formatDuration(months) {
  const y = Math.floor(months / 12);
  const m = months % 12;
  if (!y) return `${m} mo`;
  return m ? `${y} yr ${m} mo` : `${y} yr`;
}

export function formatOffset(minutes) {
  if (minutes === 0) return 'same clock as me';
  const ahead = minutes > 0;
  const m = Math.abs(minutes);
  const h = Math.floor(m / 60);
  const rest = m % 60;
  const span = [h ? `${h}h` : '', rest ? `${rest}m` : ''].filter(Boolean).join(' ');
  return `${span} ${ahead ? 'ahead of' : 'behind'} me`;
}

/* ── everything below only runs in a browser ────────────────── */
if (typeof document !== 'undefined') {

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Simple Icons CDN. A few brands are near-black, so they get a white variant
     for dark mode; Unity's brand colour is white and needs a real one. */
  const whiteInDark = new Set([
    'flask', 'pandas', 'langchain', 'github', 'prisma', 'threedotjs', 'plotly', 'jupyter',
  ]);
  const iconTint = { unity: '/222222/white' };
  const iconURL = (slug) =>
    `https://cdn.simpleicons.org/${slug}${iconTint[slug] ?? (whiteInDark.has(slug) ? '/_/white' : '')}`;

  /* scroll reveal */
  const revealIO = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('in');
      revealIO.unobserve(e.target);
    }
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });
  $$('.reveal:not(.tl-item)').forEach((el) => revealIO.observe(el));

  /* timeline entries are reversible: they rise into view on the way down and
     drop back out if you scroll up past them, but stay put once they are above
     the viewport (otherwise they would vanish as you keep reading downward). */
  const scrubIO = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) e.target.classList.add('in');
      else if (e.boundingClientRect.top > 0) e.target.classList.remove('in');
    }
  }, { rootMargin: '0px 0px -16% 0px', threshold: 0.06 });
  $$('.tl-item').forEach((el) => scrubIO.observe(el));

  /* dock active section */
  const dockLinks = $$('[data-dock]');
  const sections = dockLinks
    .map((a) => $(a.getAttribute('href')))
    .filter(Boolean);
  const dockIO = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      dockLinks.forEach((a) =>
        a.classList.toggle('active', a.getAttribute('href') === `#${e.target.id}`));
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach((s) => dockIO.observe(s));

  /* theme toggle — remembers the choice, otherwise follows the OS */
  const themeBtn = $('#themeBtn');
  const stored = (() => { try { return localStorage.getItem('theme'); } catch { return null; } })();
  if (stored) document.documentElement.dataset.theme = stored;
  themeBtn?.addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme
      ? document.documentElement.dataset.theme === 'dark'
      : matchMedia('(prefers-color-scheme: dark)').matches;
    const next = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch { /* private mode */ }
  });

  /* live clock: my time, the visitor's time, and the gap between them */
  const HOME = 'Europe/London';
  const clocks = [$('#clock'), $('#footClock')].filter(Boolean);
  const hhmm = (tz, d) => new Intl.DateTimeFormat('en-GB', {
    timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(d);

  const visitorTz = (() => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || HOME; }
    catch { return HOME; }
  })();

  const tick = () => {
    const now = new Date();
    const here = hhmm(HOME, now);
    clocks.forEach((el) => { el.textContent = here; });

    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: HOME, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', hour12: false,
    }).formatToParts(now).reduce((a, x) => (a[x.type] = x.value, a), {});
    const hour = +parts.hour % 24;
    const weekend = parts.weekday === 'Saturday' || parts.weekday === 'Sunday';

    const vizClock = $('#vizClock');
    if (vizClock) vizClock.textContent = here;

    const label = weekend ? 'weekend, back Monday'
      : hour >= 9 && hour < 18 ? 'at the desk right now'
      : hour >= 18 && hour < 23 ? 'evening, replies tonight'
      : 'asleep, replies in the morning';
    const vizStatus = $('#vizStatus');
    if (vizStatus) vizStatus.textContent = label;

    const yours = $('#yourTime');
    if (yours) yours.textContent = hhmm(visitorTz, now);
    const diff = zoneOffsetMinutes(visitorTz, now) - zoneOffsetMinutes(HOME, now);
    const word = $('#tzWord');
    if (word) word.textContent = formatOffset(diff);
  };
  tick();
  setInterval(tick, 20000);

  /* count-up stats */
  const countIO = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target;
      countIO.unobserve(el);
      const target = () => Number(el.dataset.count);
      const pre = el.dataset.prefix || '';
      const suf = el.dataset.suffix || '';
      if (reduced) { el.textContent = formatStat(target(), pre, suf); continue; }
      const start = performance.now();
      const dur = 1100;
      const step = (now) => {
        const p = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = formatStat(p < 1 ? Math.round(target() * eased) : target(), pre, suf);
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  }, { threshold: 0.4 });
  $$('[data-count]').forEach((el) => countIO.observe(el));

  /* cursor spotlight on cards */
  $$('.spot').forEach((card) => {
    card.addEventListener('pointermove', (ev) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${ev.clientX - r.left}px`);
      card.style.setProperty('--my', `${ev.clientY - r.top}px`);
    });
  });

  /* marquee needs a second copy of its content to loop seamlessly */
  $$('.marquee-track').forEach((track) => {
    track.append(...[...track.children].map((n) => n.cloneNode(true)));
  });

  /* real GitHub contributions — public proxy, degrades to an empty grid */
  const grid = $('#contribGrid');
  const countEl = $('#contribCount');
  if (grid) {
    const paint = (days, total) => {
      const max = days.reduce((m, d) => Math.max(m, d.count), 0);
      grid.replaceChildren(...days.map((d) => {
        const i = document.createElement('i');
        i.dataset.l = contribLevel(d.count, max);
        i.title = `${d.count} on ${d.date}`;
        return i;
      }));
      if (countEl) {
        countEl.textContent = total == null
          ? 'contribution activity'
          : `${total.toLocaleString()} contributions in the last year`;
      }
    };
    const blank = () => paint(
      Array.from({ length: 371 }, () => ({ count: 0, date: '' })), null);

    fetch(`https://github-contributions-api.jogruber.de/v4/mohansree14?y=last`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((data) => {
        const days = (data.contributions || []).slice(-371);
        if (!days.length) return blank();
        const total = Object.values(data.total || {}).reduce((a, b) => a + b, 0);
        paint(days, total || null);
      })
      .catch(blank);
  }

  /* tech chips: brand icons from the Simple Icons CDN.
     A few brands are near-black, so they get a white variant for dark mode.
     Anything the CDN doesn't carry (AWS, OpenAI, Azure) drops back to a dot. */
  $$('[data-icon]').forEach((el) => {
    const img = new Image(14, 14);
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.onerror = () => img.remove();
    img.src = iconURL(el.dataset.icon);
    el.prepend(img);
  });

  /* each timeline rail fills as its own list scrolls past */
  const rails = $$('[data-fill]').map((fill) => ({
    fill, list: fill.closest('.tl-wrap')?.querySelector('.tl'),
  })).filter((r) => r.list);
  if (rails.length) {
    let queued = false;
    const draw = () => {
      queued = false;
      for (const { fill, list } of rails) {
        const r = list.getBoundingClientRect();
        const progress = (innerHeight * 0.58 - r.top) / r.height;
        fill.style.height = `${Math.max(0, Math.min(1, progress)) * 100}%`;
      }
    };
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(draw);
    };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    draw();
  }

  /* toolkit: filter by area, tiles pop back in staggered each time */
  const toolGrid = $('#toolGrid');
  if (toolGrid) {
    const tools = $$('.tool', toolGrid);
    const countEl = $('#toolCount');

    const run = (visible) => {
      visible.forEach((t, i) => {
        t.classList.remove('run');
        t.style.setProperty('--i', i);
      });
      void toolGrid.offsetWidth;            // force a reflow so the animation restarts
      visible.forEach((t) => t.classList.add('run'));
    };

    $$('.fbtn').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('.fbtn').forEach((b) => b.classList.toggle('is-on', b === btn));
        const want = btn.dataset.filter;
        const visible = tools.filter((t) => want === 'all' || t.dataset.g === want);
        tools.forEach((t) => { t.hidden = !visible.includes(t); });
        if (countEl) countEl.textContent = visible.length;
        run(visible);
      });
    });

    // first pass runs when the grid scrolls into view
    const toolIO = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        toolIO.unobserve(e.target);
        run(tools);
      }
    }, { threshold: 0.1 });
    toolIO.observe(toolGrid);
  }

  /* "by the numbers" card: two single-measure bar charts behind a tab switch.
     Experience is one series (months) so it needs no legend; the open-source
     bars are stacked by status, which does — statuses are labelled, never
     colour-alone, and segments carry a 2px surface gap. */
  let redrawViz = null;   // set once the chart block runs
  const plot = $('#vizPlot');
  if (plot) {
    const ROLES = [
      { name: 'Workforce T&D', from: '2026-06', to: '2026-09', note: 'Jun 2026 — present · London' },
      { name: 'Guardian AI', from: '2025-10', to: '2026-01', note: 'Oct 2025 — Jan 2026 · Remote' },
      { name: 'Soft4Hire', from: '2024-03', to: '2024-11', note: 'Mar 2024 — Nov 2024 · Chennai' },
      { name: 'DLK Technology', from: '2023-06', to: '2023-08', note: 'Jun 2023 — Aug 2023 · Chennai' },
      { name: 'Acmegrade', from: '2023-03', to: '2023-05', note: 'Mar 2023 — May 2023 · Bangalore' },
    ].map((r) => ({ ...r, months: monthsBetween(r.from, r.to) }));

    // kornia and torchmetrics wear the framework they extend; the rest wear
    // their own org's mark, or GitHub's where there isn't one
    const REPO_ICON = {
      'kornia': 'pytorch',
      'huggingface/peft': 'huggingface',
      'huggingface/lighteval': 'huggingface',
      'torchmetrics': 'lightning',
      'langchain': 'langchain',
      'agent-inbox': 'langchain',
    };

    const text = (el, sel) => el.querySelector(sel)?.textContent.trim() || '';
    const readLedger = () => $$('#osList .os').map((el) => ({
      repo: text(el, '.os-repo'),
      num: text(el, '.os-num'),
      status: el.dataset.s,
      label: text(el, '.os-chip'),
      date: text(el, '.os-date'),
      title: text(el, '.os-body h3'),
      url: el.querySelector('.os-meta a')?.href || '#',
    }));

    const big = $('#vizBig');
    const sub = $('#vizSub');
    const legend = $('#vizLegend');

    // the ribbon's time axis: every block is placed by date, not by size
    const AXIS_FROM = '2023-01';
    const AXIS_TO = '2026-09';
    const SPAN = monthsBetween(AXIS_FROM, AXIS_TO);
    const at = (stamp) => ((monthsBetween(AXIS_FROM, stamp) - 1) / SPAN) * 100;

    const STUDY = [
      { name: 'B.Tech AI &amp; Data Science', from: '2023-01', to: '2024-06',
        note: 'Anna University · 2021 — 2024 (start off-axis)' },
      { name: 'MSc Artificial Intelligence', from: '2025-09', to: '2026-02',
        note: 'University of Surrey · Distinction dissertation' },
    ];

    const block = (item, cls) =>
      `<button class="blk ${cls}" style="left:${at(item.from)}%;width:${(monthsBetween(item.from, item.to) / SPAN) * 100}%"
         data-tip="${item.name} · ${item.note}" aria-label="${item.name}"></button>`;

    const draw = (view) => {
      if (view === 'exp') {
        const total = ROLES.reduce((s, r) => s + r.months, 0);
        big.textContent = formatDuration(total);
        sub.textContent = 'paid engineering time, spread across March 2023 to today';
        legend.hidden = true;
        plot.innerHTML = `<div class="ribbon">
          <div class="rlane"><span class="rkey">Roles</span><span class="rtrack">
            ${ROLES.map((r) => block(r, 'role')).join('')}
            <i class="rnow" style="left:${at(AXIS_TO)}%"></i>
          </span></div>
          <div class="rlane"><span class="rkey">Study</span><span class="rtrack">
            ${STUDY.map((s) => block(s, 'study')).join('')}
          </span></div>
          <div class="rlane raxis"><span class="rkey"></span><span class="rtrack">
            ${['2023', '2024', '2025', '2026'].map((y) =>
              `<b style="left:${at(`${y}-01`)}%">${y}</b>`).join('')}
          </span></div>
          <p class="rnote"><i class="dot"></i>Now at Workforce Training &amp; Development, since June 2026</p>
          <div class="rfacts">
            <span><b>${ROLES.length}</b> roles</span>
            <span><b>2</b> countries</span>
            <span><b>2</b> degrees</span>
            <span><b>12</b> projects shipped</span>
          </div>
        </div>`;
      } else {
        // one mark per pull request, read straight off the ledger below so the
        // two never drift apart
        const PRS = readLedger();
        const groups = new Map();
        PRS.forEach((pr) => {
          if (!groups.has(pr.repo)) groups.set(pr.repo, []);
          groups.get(pr.repo).push(pr);
        });
        const tally = { merged: 0, open: 0, closed: 0 };
        PRS.forEach((pr) => { tally[pr.status] += 1; });

        big.textContent = PRS.length;
        sub.textContent = `pull requests to ${groups.size} repositories since July 2026`;
        legend.hidden = false;
        $$('span', legend).forEach((s) => {
          const key = s.querySelector('.sw')?.classList[1];
          if (key) s.lastChild.textContent = ` ${key[0].toUpperCase()}${key.slice(1)} ${tally[key]}`;
        });

        const ranked = [...groups].sort((a, b) => b[1].length - a[1].length);
        plot.innerHTML = `<div class="cells">
          ${ranked.map(([repo, prs]) => `<div class="crow">
            <span class="clabel" title="${repo}">
              <img class="cicon" src="${iconURL(REPO_ICON[repo] || 'github')}" alt="" loading="lazy"
                   onerror="this.remove()">${repo.split('/').pop()}</span>
            <span class="cbank">${prs.map((pr) =>
              `<a class="cell ${pr.status}" href="${pr.url}" target="_blank" rel="noopener"
                  data-tip="${repo} ${pr.num} · ${pr.label} · ${pr.date}"><span>${pr.title}</span></a>`).join('')}</span>
            <span class="cnum">${prs.length}</span>
          </div>`).join('')}
        </div>
        <p class="rnote cellnote">One square per pull request &mdash; hover for detail, click to open it on GitHub.</p>`;
      }
      // let the browser paint the empty state, then grow the marks
      requestAnimationFrame(() => {
        $$('.blk', plot).forEach((el, i) => {
          el.style.setProperty('--d', `${i * 90}ms`);
          el.classList.add('grow');
        });
        $$('.cell', plot).forEach((el, i) => {
          el.style.setProperty('--d', `${i * 28}ms`);
          el.classList.add('pop');
        });
      });
    };

    $$('.vtab').forEach((tab) => {
      tab.addEventListener('click', () => {
        $$('.vtab').forEach((t) => t.classList.toggle('is-on', t === tab));
        draw(tab.dataset.viz);
      });
    });

    redrawViz = draw;

    const vizIO = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        vizIO.unobserve(e.target);
        draw('exp');
      }
    }, { threshold: 0.2 });
    vizIO.observe(plot);
  }

  /* ── the ledger keeps itself current ──────────────────────────
     Every entry below is authored by hand for the prose, but statuses go stale
     and new pull requests appear daily. On load we ask the public GitHub search
     API for every PR you have opened against a repo you do not own, then:
       · refresh the status chip on entries that have moved (open → merged)
       · append anything not written up yet, with title and link only
       · recount the tally
     Unauthenticated and cached by the browser; if it fails or is rate-limited
     the page simply keeps what was authored.                                */
  const GH_USER = 'mohansree14';

  const bucketOf = (item) => {
    if (item.pull_request?.merged_at) return ['merged', 'Merged'];
    if (item.state === 'open') return ['open', item.draft ? 'Draft' : 'In review'];
    return ['closed', 'Closed'];
  };

  const refreshLedger = async () => {
    const list = $('#osList');
    if (!list) return;

    const search = async (kind) => {
      const url = 'https://api.github.com/search/issues'
        + `?q=${encodeURIComponent(`author:${GH_USER} type:${kind} -user:${GH_USER}`)}`
        + '&per_page=100&sort=created&order=desc';
      const res = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } });
      if (!res.ok) throw new Error(`github ${res.status}`);
      return res.json();
    };

    const [prs, issues] = await Promise.all([search('pr'), search('issue')]);
    const items = prs.items || [];
    if (!items.length) return;

    const authored = new Map($$('.os', list).map((el) => [el.dataset.pr, el]));
    const fresh = [];

    for (const item of items) {
      const [owner, repo] = item.repository_url.split('/').slice(-2);
      const key = `${owner}/${repo}#${item.number}`;
      const [bucket, label] = bucketOf(item);
      const el = authored.get(key);

      if (el) {
        // only overwrite the hand-written label when the state actually moved,
        // so "Approved" / "Pooled" / "Policy-closed" survive
        if (el.dataset.s !== bucket) {
          el.dataset.s = bucket;
          const chip = el.querySelector('.os-chip');
          if (chip) { chip.className = `os-chip ${bucket}`; chip.textContent = label; }
        }
      } else {
        fresh.push({ owner, repo, item, bucket, label });
      }
    }

    const fmt = (iso) => new Date(iso).toLocaleDateString('en-GB',
      { day: '2-digit', month: 'short', year: 'numeric' });

    for (const { owner, repo, item, bucket, label } of fresh.reverse()) {
      const li = document.createElement('li');
      li.className = 'os reveal in is-new';
      li.dataset.s = bucket;
      li.dataset.pr = `${owner}/${repo}#${item.number}`;
      li.innerHTML = `<div class="os-rail">
          <span class="os-repo">${repo}</span>
          <span class="os-num">#${item.number}</span>
          <span class="os-chip ${bucket}">${label}</span>
          <span class="os-date">${fmt(item.created_at)}</span>
        </div>
        <div class="os-body">
          <h3>${item.title.replace(/[<>]/g, '')}</h3>
          <p class="os-pending">Not written up yet &mdash; open the pull request for the diff.</p>
          <div class="os-meta"><span>${owner}/${repo}</span>
            <a class="link" href="${item.html_url}" target="_blank" rel="noopener">View PR &#8599;</a></div>
        </div>`;
      list.prepend(li);
    }

    // recount everything from what is now on the page
    const rows = $$('.os', list);
    const tally = { merged: 0, open: 0, closed: 0 };
    const repos = new Set();
    rows.forEach((el) => {
      tally[el.dataset.s] = (tally[el.dataset.s] || 0) + 1;
      repos.add((el.dataset.pr || '').split('#')[0]);
    });
    const tallyCells = $$('.os-tally b');
    [rows.length, repos.size, tally.merged, issues.total_count ?? 3].forEach((v, i) => {
      const cell = tallyCells[i];
      if (!cell) return;
      cell.dataset.count = v;      // retargets a count-up still in flight
      cell.textContent = v;
    });
    return rows.length;
  };

  /* open-source ledger: filter by status, collapsed to the newest few */
  const osList = $('#osList');
  if (osList) {
    const FOLD = 6;
    let rows = $$('.os', osList);
    const osCount = $('#osCount');
    const more = $('#osMore');
    let status = 'all';
    let expanded = false;

    const apply = () => {
      const matching = rows.filter((r) => status === 'all' || r.dataset.s === status);
      const shown = expanded ? matching : matching.slice(0, FOLD);
      rows.forEach((r) => { r.hidden = !shown.includes(r); });
      if (osCount) osCount.textContent = matching.length;
      if (more) {
        more.hidden = matching.length <= FOLD;
        more.textContent = expanded ? 'Show fewer' : `Show all ${matching.length}`;
      }
    };

    $$('[data-os]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('[data-os]').forEach((b) => b.classList.toggle('is-on', b === btn));
        status = btn.dataset.os;
        expanded = false;
        apply();
      });
    });
    more?.addEventListener('click', () => {
      expanded = !expanded;
      apply();
      if (!expanded) osList.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    });
    apply();

    // then let GitHub have the last word on what is actually there
    refreshLedger()
      .then((n) => {
        if (!n) return;
        rows = $$('.os', osList);
        apply();
        if ($('.vtab[data-viz="os"]')?.classList.contains('is-on')) redrawViz?.('os');
      })
      .catch(() => { /* offline or rate-limited: keep what was authored */ });
  }

  /* ── booking ──────────────────────────────────────────────────
     Put your cal.com username here and the three cards open a real booking
     popup instead of prefilling the form. Leave it empty and nothing loads —
     no third-party script, no request. Event slugs live in data-cal on each
     card and must match the ones in your cal.com dashboard.            */
  const CAL_USER = '';

  const subject = $('#subjectField');
  const bookings = $$('.book');

  if (CAL_USER) {
    // official cal.com embed loader, fetched only when a username is set
    (function (C, A, L) {
      const p = (a, ar) => { a.q.push(ar); };
      const d = C.document;
      C.Cal = C.Cal || function () {
        const cal = C.Cal;
        const ar = arguments;
        if (!cal.loaded) {
          cal.ns = {};
          cal.q = cal.q || [];
          d.head.appendChild(d.createElement('script')).src = A;
          cal.loaded = true;
        }
        if (ar[0] === L) {
          const api = function () { p(api, arguments); };
          const namespace = ar[1];
          api.q = api.q || [];
          if (typeof namespace === 'string') {
            cal.ns[namespace] = cal.ns[namespace] || api;
            p(cal.ns[namespace], ar);
            p(cal, ['initNamespace', namespace]);
          } else p(cal, ar);
          return;
        }
        p(cal, ar);
      };
    })(window, 'https://app.cal.com/embed/embed.js', 'init');

    Cal('init', { origin: 'https://cal.com' });
    Cal('ui', { hideEventTypeDetails: false, layout: 'month_view' });
    bookings.forEach((btn) => {
      if (btn.dataset.cal) btn.dataset.calLink = `${CAL_USER}/${btn.dataset.cal}`;
    });
    $('#calHint')?.removeAttribute('hidden');
  }

  /* with no calendar configured the cards just prefill the contact form */
  bookings.forEach((btn) => {
    btn.setAttribute('aria-pressed', 'false');
    btn.addEventListener('click', () => {
      bookings.forEach((b) => b.setAttribute('aria-pressed', 'false'));
      btn.setAttribute('aria-pressed', 'true');
      if (CAL_USER) return;   // the embed handles the click itself
      if (subject) subject.value = btn.dataset.subject || '';
      $('#contactForm')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    });
  });

  /* hero lanyard: a verlet rope with the ID card tied to the last point.
     Grab it, fling it, let it swing itself back to rest. */
  const stage = $('#lanyard');
  const card = $('#idcard');
  const strap = $('#strapPath');
  if (stage && card && strap && !reduced) {
    const LINKS = 7;      // rope points, the first is pinned to the ceiling
    const GRAVITY = 0.9;
    const DRAG = 0.985;
    const PASSES = 14;    // constraint relaxation per frame

    let pts = [];
    let seg = 34;
    let anchor = { x: 0, y: 0 };
    let box = { w: 0, h: 0 };
    let held = null;      // {dx, dy} grab offset while dragging
    let idle = 0;
    let running = false;

    const measure = () => {
      const r = stage.getBoundingClientRect();
      box = { w: r.width, h: r.height };
      anchor = { x: r.width * 0.79, y: 0 };
      seg = Math.min(38, Math.max(24, r.height / 22));
      strap.parentElement.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`);
    };

    const hang = () => {
      pts = Array.from({ length: LINKS }, (_, i) => {
        const y = anchor.y + i * seg;
        // a small sideways offset on the tail gives it a gentle swing on load
        const x = anchor.x + (i === LINKS - 1 ? 16 : 0);
        return { x, y, px: x, py: y };
      });
    };

    const relax = () => {
      for (let pass = 0; pass < PASSES; pass++) {
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i];
          const b = pts[i + 1];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.001;
          const shift = ((dist - seg) / dist) * 0.5;
          const mx = dx * shift;
          const my = dy * shift;
          if (i > 0) { a.x += mx; a.y += my; }
          b.x -= mx; b.y -= my;
        }
        pts[0].x = anchor.x;
        pts[0].y = anchor.y;
        if (held) {
          const tail = pts[pts.length - 1];
          tail.x = held.x;
          tail.y = held.y;
        }
      }
    };

    const paint = () => {
      let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) / 2;
        const my = (pts[i].y + pts[i + 1].y) / 2;
        d += `Q${pts[i].x.toFixed(1)},${pts[i].y.toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)}`;
      }
      const tail = pts[pts.length - 1];
      const prev = pts[pts.length - 2];
      d += `L${tail.x.toFixed(1)},${tail.y.toFixed(1)}`;
      strap.setAttribute('d', d);

      const angle = Math.atan2(-(tail.x - prev.x), tail.y - prev.y) * 180 / Math.PI;
      card.style.transform =
        `translate(${(tail.x - card.offsetWidth / 2).toFixed(1)}px,${tail.y.toFixed(1)}px) rotate(${angle.toFixed(2)}deg)`;
    };

    const step = () => {
      let motion = 0;
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i];
        const vx = (p.x - p.px) * DRAG;
        const vy = (p.y - p.py) * DRAG;
        p.px = p.x;
        p.py = p.y;
        p.x += vx;
        p.y += vy + GRAVITY;
        motion += Math.abs(vx) + Math.abs(vy);
        // keep it on stage
        p.x = Math.max(card.offsetWidth / 2, Math.min(box.w - card.offsetWidth / 2, p.x));
        p.y = Math.max(0, Math.min(box.h - 40, p.y));
      }
      relax();
      paint();

      idle = held || motion > 0.6 ? 0 : idle + 1;
      if (idle > 90) { running = false; return; }
      requestAnimationFrame(step);
    };

    const wake = () => {
      idle = 0;
      if (running) return;
      running = true;
      requestAnimationFrame(step);
    };

    // pointer coordinates are viewport-relative; the rope lives in stage space
    const local = (ev) => {
      const r = stage.getBoundingClientRect();
      return { x: ev.clientX - r.left, y: ev.clientY - r.top };
    };

    card.addEventListener('pointerdown', (ev) => {
      card.setPointerCapture(ev.pointerId);
      const tail = pts[pts.length - 1];
      const p = local(ev);
      held = { x: tail.x, y: tail.y, dx: p.x - tail.x, dy: p.y - tail.y };
      stage.classList.add('grabbed');
      wake();
    });
    card.addEventListener('pointermove', (ev) => {
      if (!held) return;
      const p = local(ev);
      held.x = Math.max(0, Math.min(box.w, p.x - held.dx));
      held.y = Math.max(0, Math.min(box.h - 30, p.y - held.dy));
      wake();
    });
    const release = () => { held = null; stage.classList.remove('grabbed'); wake(); };
    card.addEventListener('pointerup', release);
    card.addEventListener('pointercancel', release);

    addEventListener('resize', () => { measure(); hang(); wake(); });

    measure();
    hang();
    paint();
    stage.classList.add('ready');
    wake();
  }

  /* The number is assembled at click time, so it is never in the HTML for a
     scraper to lift. Not real protection against a determined one — it just
     keeps the mobile out of the bulk harvests that feed recruiter spam. */
  const callBtn = $('#callBtn');
  callBtn?.addEventListener('click', () => {
    const shown = ['+44', '7887', '142359'].join(' ');
    const link = document.createElement('a');
    link.href = `tel:${shown.replace(/\s/g, '')}`;
    link.textContent = shown;
    link.className = callBtn.className;
    callBtn.replaceWith(link);
    link.focus();
  });

  /* contact form → mailto (no backend to keep running) */
  $('#contactForm')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const body = `${f.get('message')}\n\n— ${f.get('name')} (${f.get('email')})`;
    location.href = `mailto:mohansreevijayakumare@gmail.com`
      + `?subject=${encodeURIComponent(f.get('subject'))}`
      + `&body=${encodeURIComponent(body)}`;
  });
}
