/* ── Company Brief Showcase — app.js ─────────────────────────── */

// ── Brief Metadata Parser ─────────────────────────────────────

function parseBrief(markdown, filename) {
  const get = (pattern, str = markdown, group = 1) => {
    const m = str.match(pattern);
    return m ? m[group].trim() : null;
  };

  const ticker   = get(/\*\*Ticker:\*\*\s+(\S+)/);
  const company  = get(/\*\*Company:\*\*\s+(.+)/);
  const sector   = get(/\*\*Sector:\*\*\s+(.+)/);
  const industry = get(/\*\*Industry:\*\*\s+(.+)/);
  const date     = get(/\*\*Date:\*\*\s+(.+)/);

  const sections = extractSections(markdown);

  // Quality rating from Investment Summary section body
  const investBody = sections['Investment Summary'] || '';
  const quality = (
    get(/\*\*Overall Quality Rating:\s*(High|Medium|Low)\*\*/i, investBody) ||
    get(/Overall Quality[^:]*:\s*\*{0,2}(High|Medium|Low)\*{0,2}/i, investBody) ||
    'unknown'
  ).toLowerCase();

  // Risk chips from Risk Key Drivers section
  const topRisks = parseRiskChips(sections['Risk Key Drivers'] || '');

  return { filename, ticker, company, sector, industry, date, quality, topRisks, sections };
}

function parseRiskChips(riskSection) {
  const chips = [];
  const riskRe = /\*\*([^*\n]+?)\s*[—–-]+\s*Severity:\s*(High|Medium|Low)\*\*/gi;
  let m;
  while ((m = riskRe.exec(riskSection)) !== null && chips.length < 5) {
    // Shorten: "Competitive Risk" → "Competitive", "Labor/Union Risk" → "Labor"
    const label = m[1].replace(/\s*[\/&]\w+/g, '').replace(/\s*Risk\s*/i, '').trim() || m[1].trim();
    chips.push({ label: label.slice(0, 14), severity: m[2].toLowerCase() });
  }
  return chips;
}

function extractSections(markdown) {
  const sections = {};
  const parts = markdown.split(/\n(?=## )/);
  parts.forEach(part => {
    const headingMatch = part.match(/^##\s+(.+)/);
    if (!headingMatch) return;
    const title = headingMatch[1].trim();
    const body = part.replace(/^##\s+.+\n?/, '').trim();
    sections[title] = body;
  });
  return sections;
}

// ── Helpers ──────────────────────────────────────────────────────

function qualityClass(q) {
  if (!q) return 'unknown';
  const v = q.toLowerCase();
  if (v === 'high')   return 'high';
  if (v === 'medium') return 'medium';
  if (v === 'low')    return 'low';
  return 'unknown';
}

function ratingClass(r) {
  if (!r) return '';
  const v = r.toLowerCase();
  if (v === 'high')   return 'high';
  if (v === 'medium') return 'medium';
  if (v === 'low')    return 'low';
  return '';
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch { return dateStr; }
}

// ── Card Rendering ───────────────────────────────────────────────

function createCard(brief, index) {
  const qc = qualityClass(brief.quality);

  const riskChips = brief.topRisks.map(r =>
    `<span class="risk-chip ${r.severity}">${r.label} <strong>${r.severity.slice(0,3).toUpperCase()}</strong></span>`
  ).join('');

  const qualityLabel = brief.quality.charAt(0).toUpperCase() + brief.quality.slice(1);

  const container = document.createElement('div');
  container.className = 'card-container';
  container.setAttribute('tabindex', '0');
  container.setAttribute('role', 'button');
  container.setAttribute('aria-label', `${brief.ticker} ${brief.company} — click to explore`);
  container.style.animationDelay = `${index * 0.07}s`;

  container.innerHTML = `
    <div class="card" data-filename="${brief.filename}">
      <div class="card-face card-front ${qc}">
        <div class="cf-top">
          <span class="cf-sector-chip">${brief.sector || ''}</span>
          <span class="cf-date">${formatDate(brief.date)}</span>
        </div>

        <div class="cf-ticker-display">${brief.ticker || '—'}</div>

        <div class="cf-company-row">
          <span class="cf-company-name">${brief.company || ''}</span>
          <span class="cf-industry-sub">${brief.industry || ''}</span>
        </div>

        <div class="cf-quality-row">
          <div class="cf-quality-badge">
            <span class="cf-quality-dot"></span>
            ${qualityLabel} Quality
          </div>
          <span class="cf-quality-label">Investment Grade</span>
        </div>

        <div class="cf-risk-row">${riskChips}</div>

        <div class="cf-footer">
          <span class="cf-hint">
            Explore brief
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M5 12h14M12 5l7 7-7 7"/>
            </svg>
          </span>
        </div>
      </div>

      <div class="card-face card-back">
        <div class="spinner"></div>
        <p>Opening brief…</p>
      </div>
    </div>
  `;

  const flip = () => openBrief(brief, container);
  container.addEventListener('click', flip);
  container.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); }
  });

  return container;
}

// ── Overlay ──────────────────────────────────────────────────────

const overlay   = document.getElementById('overlay');
const backdrop  = document.getElementById('overlay-backdrop');
const backBtn   = document.getElementById('overlay-back');
const tabsEl    = document.getElementById('overlay-tabs');
const contentEl = document.getElementById('overlay-content');

let activeCard = null;

function openBrief(brief, cardContainer) {
  const card = cardContainer.querySelector('.card');
  card.classList.add('flipped');
  activeCard = card;

  document.getElementById('overlay-company').textContent = brief.company || brief.ticker;
  const tickerTag = document.getElementById('overlay-ticker-tag');
  tickerTag.textContent = brief.ticker || '';
  tickerTag.style.display = brief.ticker ? '' : 'none';

  const qualityBadge = document.getElementById('overlay-quality-badge');
  const qc = qualityClass(brief.quality);
  const qualityLabel = brief.quality.charAt(0).toUpperCase() + brief.quality.slice(1);
  qualityBadge.className = `overlay-score-badge ${qc}`;
  qualityBadge.textContent = `${qualityLabel} Quality`;

  buildTabs(brief);

  setTimeout(() => {
    backdrop.classList.add('visible');
    overlay.classList.add('open');
    overlay.removeAttribute('aria-hidden');
    contentEl.scrollTop = 0;
  }, 360);
}

function closeOverlay() {
  overlay.classList.remove('open');
  backdrop.classList.remove('visible');
  overlay.setAttribute('aria-hidden', 'true');
  if (activeCard) { activeCard.classList.remove('flipped'); activeCard = null; }
}

backBtn.addEventListener('click', closeOverlay);
backdrop.addEventListener('click', closeOverlay);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeOverlay(); });

// ── Tab System ───────────────────────────────────────────────────

function buildTabs(brief) {
  tabsEl.innerHTML = '';
  contentEl.innerHTML = '';

  const TAB_ORDER = [
    'Business Model',
    'Financial Key Drivers',
    'Risk Key Drivers',
    'Competitive Position',
    'Strategic Initiatives',
    'Investment Summary',
    'Sources',
  ];

  const available = TAB_ORDER.filter(t => brief.sections[t]);

  available.forEach((tabKey, i) => {
    const btn = document.createElement('button');
    btn.className = 'tab-btn' + (i === 0 ? ' active' : '');
    btn.textContent = shortTabLabel(tabKey);
    btn.setAttribute('role', 'tab');
    btn.addEventListener('click', () => switchTab(tabKey, btn, brief));
    tabsEl.appendChild(btn);
  });

  if (available.length > 0) renderTab(available[0], brief);
}

function shortTabLabel(key) {
  const map = {
    'Business Model':        'Business',
    'Financial Key Drivers': 'Financials',
    'Risk Key Drivers':      'Risks',
    'Competitive Position':  'Competitive',
    'Strategic Initiatives': 'Strategy',
    'Investment Summary':    'Summary',
    'Sources':               'Sources',
  };
  return map[key] || key;
}

function switchTab(tabKey, btn, brief) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  contentEl.scrollTop = 0;
  renderTab(tabKey, brief);
  btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
}

function renderTab(tabKey, brief) {
  const raw = brief.sections[tabKey] || '';
  let html = '';

  if (tabKey === 'Investment Summary') {
    const qc = qualityClass(brief.quality);
    const qualityLabel = brief.quality.charAt(0).toUpperCase() + brief.quality.slice(1);
    html += `
      <div class="quality-display">
        <div class="quality-big ${qc}">${qualityLabel}</div>
        <div class="quality-meta">
          <span class="quality-label">Investment Quality</span>
          <span class="quality-tag ${qc}">${qualityLabel} Quality</span>
        </div>
      </div>
    `;
  }

  if (tabKey === 'Risk Key Drivers') {
    contentEl.innerHTML = buildRiskAccordion(raw);
    return;
  }

  html += injectRatingPills(marked.parse(raw));
  contentEl.innerHTML = html;
}

function buildRiskAccordion(raw) {
  // Match: **Risk Name — Severity: High** followed by body text
  const riskRe = /\*\*([^*\n]+?)\s*[—–-]+\s*Severity:\s*(High|Medium|Low)\*\*\n?([\s\S]*?)(?=\n\*\*[^*\n]+?Severity:|$)/gi;
  const items = [];
  let m;

  while ((m = riskRe.exec(raw)) !== null) {
    const name     = m[1].trim();
    const severity = m[2];
    const body     = m[3].trim();
    const cls      = ratingClass(severity);
    items.push(`
      <div class="accordion-item">
        <button class="accordion-header" aria-expanded="false">
          <span class="accordion-label">${name}</span>
          <span class="accordion-right">
            <span class="pill pill-${cls}">${severity}</span>
            <svg class="accordion-chevron" width="16" height="16" viewBox="0 0 24 24"
              fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M6 9l6 6 6-6"/>
            </svg>
          </span>
        </button>
        <div class="accordion-body" hidden>${marked.parse(body)}</div>
      </div>`);
  }

  if (items.length === 0) {
    return injectRatingPills(marked.parse(raw));
  }

  return `<div class="accordion">${items.join('')}</div>`;
}

function injectRatingPills(html) {
  return html.replace(
    /<h3>([^<]+)\[(High|Medium|Low)\]([^<]*)<\/h3>/gi,
    (_, before, rating, after) => {
      const cls = ratingClass(rating);
      return `<h3>${before.trim()}${after.trim()} <span class="pill pill-${cls}">${rating}</span></h3>`;
    }
  ).replace(
    /<h3>([^<]+)[-—–]+\s*<strong>(High|Medium|Low)<\/strong>([^<]*)<\/h3>/gi,
    (_, before, rating, after) => {
      const cls = ratingClass(rating);
      return `<h3>${before.trim()}${after.trim()} <span class="pill pill-${cls}">${rating}</span></h3>`;
    }
  );
}

// ── Header Stats ─────────────────────────────────────────────────

function renderHeaderStats(briefs) {
  const counts = { high: 0, medium: 0, low: 0 };
  briefs.forEach(b => {
    const qc = qualityClass(b.quality);
    if (counts[qc] !== undefined) counts[qc]++;
  });
  const el = document.getElementById('header-stats');
  if (!el) return;
  const defs = [
    { key: 'high',   label: 'High Quality' },
    { key: 'medium', label: 'Medium Quality' },
    { key: 'low',    label: 'Low Quality' },
  ];
  el.innerHTML = defs
    .filter(d => counts[d.key] > 0)
    .map(d => `
      <div class="stat-badge ${d.key}">
        <span class="stat-dot"></span>
        ${counts[d.key]} ${d.label}
      </div>
    `).join('');
}

// ── Bootstrap ────────────────────────────────────────────────────

async function loadBriefsFromServer() {
  const res = await fetch('/api/briefs');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const list = await res.json();
  const results = await Promise.all(
    list.map(async ({ filename, path }) => {
      const r = await fetch(path);
      if (!r.ok) throw new Error(`Failed to fetch ${path}`);
      const content = await r.text();
      return { filename, content };
    })
  );
  return results;
}

async function init() {
  const grid = document.getElementById('cards-grid');

  let rawBriefs = [];

  // Try live server first, fall back to embedded BRIEFS
  try {
    rawBriefs = await loadBriefsFromServer();
  } catch {
    rawBriefs = typeof BRIEFS !== 'undefined' ? BRIEFS : [];
  }

  if (rawBriefs.length === 0) {
    grid.innerHTML = `<div class="error-state">
      <p>No company briefs found.</p>
      <p style="margin-top:8px;color:var(--text-dim);font-size:.85rem">Run <code>/brief TICKER</code> to generate a brief.</p>
    </div>`;
    return;
  }

  const briefs = rawBriefs.map(({ filename, content }) => parseBrief(content, filename));
  // Sort: High first, then Medium, then Low
  const order = { high: 0, medium: 1, low: 2, unknown: 3 };
  briefs.sort((a, b) => (order[qualityClass(a.quality)] || 3) - (order[qualityClass(b.quality)] || 3));

  grid.innerHTML = '';
  briefs.forEach((brief, i) => grid.appendChild(createCard(brief, i)));
  renderHeaderStats(briefs);
}

contentEl.addEventListener('click', e => {
  const header = e.target.closest('.accordion-header');
  if (!header) return;
  const expanded = header.getAttribute('aria-expanded') === 'true';
  header.setAttribute('aria-expanded', String(!expanded));
  header.nextElementSibling.hidden = expanded;
});

marked.setOptions({ breaks: true, gfm: true });
document.addEventListener('DOMContentLoaded', init);
