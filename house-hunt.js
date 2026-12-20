/* ==========================================================================
   House Hunt AI Property Dashboard
   Vanilla JS (Zero Build Step, GitHub Pages Static JSON + localStorage)
   Scoped to #tool-house-hunt and .hh-* to coexist cleanly inside MyHub
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY_OVERRIDES = 'house_hunt_status_overrides_v1';
  const DATA_URL = 'data/houses.json';
  const CONFIG_URL = 'house_agent/config.json';

  const gbpFormatter = new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    maximumFractionDigits: 0
  });

  const FALLBACK_IMAGE_SVG =
    'data:image/svg+xml;charset=UTF-8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 260">' +
        '<defs>' +
          '<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="#0b1120"/>' +
            '<stop offset="100%" stop-color="#1e293b"/>' +
          '</linearGradient>' +
        '</defs>' +
        '<rect width="480" height="260" fill="url(#bg)"/>' +
        '<g fill="none" stroke="#334155" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" transform="translate(192,76)">' +
          '<path d="M8 46L48 14l40 32"/>' +
          '<path d="M18 39v44h60V39"/>' +
          '<path d="M40 83V60h16v23"/>' +
        '</g>' +
        '<text x="240" y="192" text-anchor="middle" fill="#64748b" font-family="sans-serif" font-size="13" font-weight="600" letter-spacing="0.06em">NO PHOTO IN FEED</text>' +
      '</svg>'
    );

  let state = {
    initialized: false,
    loading: false,
    error: null,
    meta: {
      last_run: null,
      last_run_mode: null,
      total_tracked: 0,
      new_high_scoring_today: 0
    },
    properties: [],
    overrides: loadOverrides(),
    config: null,
    configOpen: false,
    filters: {
      newOnly: false,
      status: 'all',
      minScore: 1,
      sortBy: 'score_desc',
      query: ''
    }
  };

  function loadOverrides() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_OVERRIDES);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_err) {
      return {};
    }
  }

  function saveOverrides() {
    try {
      localStorage.setItem(STORAGE_KEY_OVERRIDES, JSON.stringify(state.overrides));
    } catch (_err) {
      // Ignore storage quota / privacy mode failures
    }
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeUrl(rawUrl) {
    const str = String(rawUrl || '').trim();
    if (/^https?:\/\//i.test(str)) return str;
    return '#';
  }

  function formatGBP(amount) {
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) return 'Price TBC';
    return gbpFormatter.format(num);
  }

  function formatScanTimestamp(iso) {
    if (!iso) return 'Not scanned yet';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'UTC'
    }) + ' UTC';
  }

  function formatShortDate(iso) {
    if (!iso) return 'Unknown date';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      timeZone: 'UTC'
    });
  }

  function getEffectiveStatus(prop) {
    const override = state.overrides[prop.id];
    if (override === 'Shortlisted' || override === 'Dismissed' || override === 'New') {
      return override;
    }
    if (prop.status === 'Shortlisted' || prop.status === 'Dismissed') {
      return prop.status;
    }
    return 'New';
  }

  function getScoreBand(score) {
    const s = Number(score) || 0;
    if (s >= 8) return { cls: 'hh-score-high', label: 'Strong Match' };
    if (s >= 5) return { cls: 'hh-score-mid', label: 'Worth a Look' };
    return { cls: 'hh-score-low', label: 'Low Fit' };
  }

  function isNewTodayUtc(prop) {
    if (typeof prop.is_new_today === 'boolean' && state.meta.last_run) {
      const todayUtc = new Date().toISOString().slice(0, 10);
      const lastRunDate = String(state.meta.last_run).slice(0, 10);
      // Use live UTC date comparison when first_seen is present so stale flags clear after midnight
      if (prop.first_seen) {
        return String(prop.first_seen).slice(0, 10) === todayUtc;
      }
      return prop.is_new_today && lastRunDate === todayUtc;
    }
    if (prop.first_seen) {
      const todayUtc = new Date().toISOString().slice(0, 10);
      return String(prop.first_seen).slice(0, 10) === todayUtc;
    }
    return Boolean(prop.is_new_today);
  }

  function getFilteredAndSorted() {
    const f = state.filters;
    const query = f.query.trim().toLowerCase();

    const filtered = state.properties.filter(prop => {
      const effStatus = getEffectiveStatus(prop);
      const score = Number(prop.score) || 0;

      if (f.newOnly && !isNewTodayUtc(prop)) return false;
      if (f.status !== 'all' && effStatus !== f.status) return false;
      if (score < f.minScore) return false;

      if (query) {
        const haystack = [
          prop.title,
          prop.address,
          prop.postcode,
          prop.property_type,
          prop.portal,
          prop.summary,
          ...(Array.isArray(prop.pros) ? prop.pros : []),
          ...(Array.isArray(prop.red_flags) ? prop.red_flags : [])
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      switch (f.sortBy) {
        case 'newest':
          return String(b.first_seen || '').localeCompare(String(a.first_seen || ''));
        case 'price_asc':
          return (Number(a.price) || Number.MAX_SAFE_INTEGER) - (Number(b.price) || Number.MAX_SAFE_INTEGER);
        case 'price_desc':
          return (Number(b.price) || 0) - (Number(a.price) || 0);
        case 'score_desc':
        default: {
          const diff = (Number(b.score) || 0) - (Number(a.score) || 0);
          if (diff !== 0) return diff;
          return String(b.first_seen || '').localeCompare(String(a.first_seen || ''));
        }
      }
    });

    return filtered;
  }

  function renderHeaderStats() {
    const lastScanEl = document.getElementById('hhStatLastScan');
    const totalEl = document.getElementById('hhStatTotal');
    const newHighEl = document.getElementById('hhStatNewHigh');
    const shortlistedEl = document.getElementById('hhStatShortlisted');

    if (lastScanEl) {
      lastScanEl.textContent = formatScanTimestamp(state.meta.last_run);
      lastScanEl.title = state.meta.last_run_mode
        ? `Mode: ${state.meta.last_run_mode}`
        : 'Last automated scan';
    }
    if (totalEl) {
      totalEl.textContent = String(state.properties.length);
    }
    if (newHighEl) {
      const computedNewHigh = state.properties.filter(
        p => isNewTodayUtc(p) && (Number(p.score) || 0) >= 7
      ).length;
      newHighEl.textContent = String(computedNewHigh);
    }
    if (shortlistedEl) {
      const count = state.properties.filter(p => getEffectiveStatus(p) === 'Shortlisted').length;
      shortlistedEl.textContent = String(count);
    }
  }

  function renderConfigDrawer() {
    const body = document.getElementById('hhConfigBody');
    const panel = document.getElementById('hhConfigPanel');
    const toggleBtn = document.getElementById('hhConfigToggleBtn');
    if (!body || !panel || !toggleBtn) return;

    panel.classList.toggle('open', state.configOpen);
    toggleBtn.setAttribute('aria-expanded', state.configOpen ? 'true' : 'false');
    toggleBtn.textContent = state.configOpen ? 'Hide Search Criteria' : 'Active Search Parameters';

    if (!state.config) {
      body.innerHTML =
        '<p class="hh-empty-inline">Could not load <code>house_agent/config.json</code>. Ensure it is committed to the repository.</p>';
      return;
    }

    const cfg = state.config;
    const locations = Array.isArray(cfg.locations) ? cfg.locations : [];
    const mustHaves = Array.isArray(cfg.must_haves) ? cfg.must_haves : [];
    const dealBreakers = Array.isArray(cfg.deal_breakers) ? cfg.deal_breakers : [];

    body.innerHTML = `
      <div class="hh-cfg-metrics">
        <div class="hh-cfg-metric">
          <span class="hh-cfg-label">Locations</span>
          <div class="hh-chip-row">
            ${locations.map(loc => `<span class="hh-chip hh-chip-loc">${escapeHtml(loc)}</span>`).join('') || '<span class="hh-muted">Any</span>'}
          </div>
        </div>
        <div class="hh-cfg-metric">
          <span class="hh-cfg-label">Radius</span>
          <span class="hh-cfg-val">${escapeHtml(cfg.radius_miles ?? '—')} miles</span>
        </div>
        <div class="hh-cfg-metric">
          <span class="hh-cfg-label">Price Range</span>
          <span class="hh-cfg-val">${formatGBP(cfg.min_price)} – ${formatGBP(cfg.max_price)}</span>
        </div>
        <div class="hh-cfg-metric">
          <span class="hh-cfg-label">Min Bedrooms</span>
          <span class="hh-cfg-val">${escapeHtml(cfg.min_bedrooms ?? '—')}+ beds</span>
        </div>
      </div>
      <div class="hh-cfg-lists">
        <div class="hh-cfg-list-box">
          <span class="hh-cfg-label hh-text-success">Must-Haves (LLM Rubric)</span>
          <ul class="hh-cfg-bullets">
            ${mustHaves.map(item => `<li>${escapeHtml(item)}</li>`).join('') || '<li>None configured</li>'}
          </ul>
        </div>
        <div class="hh-cfg-list-box">
          <span class="hh-cfg-label hh-text-danger">Deal-Breakers (Red Flags)</span>
          <ul class="hh-cfg-bullets">
            ${dealBreakers.map(item => `<li>${escapeHtml(item)}</li>`).join('') || '<li>None configured</li>'}
          </ul>
        </div>
      </div>
      <div class="hh-cfg-foot">
        Read-only view from <code>house_agent/config.json</code>. Edit the JSON file to update the agent's next daily scan.
      </div>
    `;
  }

  function renderCards() {
    const grid = document.getElementById('hhGrid');
    const countEl = document.getElementById('hhResultCount');
    if (!grid) return;

    if (state.loading) {
      grid.innerHTML = '<div class="hh-empty-state">Loading tracked properties...</div>';
      if (countEl) countEl.textContent = '';
      return;
    }

    if (state.error) {
      grid.innerHTML = `
        <div class="hh-empty-state hh-empty-error">
          <strong>Unable to load <code>${escapeHtml(DATA_URL)}</code></strong>
          <p>${escapeHtml(state.error)}</p>
          <button type="button" class="btn-secondary" onclick="HouseHuntApp.refreshData()">Retry</button>
        </div>
      `;
      if (countEl) countEl.textContent = '0 shown';
      return;
    }

    const items = getFilteredAndSorted();
    if (countEl) {
      countEl.textContent = `Showing ${items.length} of ${state.properties.length} properties`;
    }

    if (items.length === 0) {
      grid.innerHTML = `
        <div class="hh-empty-state">
          <strong>No properties match your current filters</strong>
          <p>Try widening the score slider, switching to "All Active", or clearing the search box.</p>
          <button type="button" class="btn-secondary" onclick="HouseHuntApp.resetFilters()">Reset Filters</button>
        </div>
      `;
      return;
    }

    grid.innerHTML = items
      .map(prop => {
        const effStatus = getEffectiveStatus(prop);
        const hasOverride = Boolean(state.overrides[prop.id]);
        const score = Number(prop.score) || 0;
        const band = getScoreBand(score);
        const isNew = isNewTodayUtc(prop);
        const imgSrc = prop.image_url ? sanitizeUrl(prop.image_url) : FALLBACK_IMAGE_SVG;
        const beds = prop.bedrooms != null ? `${prop.bedrooms} bed` : '— bed';
        const baths = prop.bathrooms != null ? `${prop.bathrooms} bath` : '— bath';
        const propType = prop.property_type || 'House';
        const pros = Array.isArray(prop.pros) ? prop.pros : [];
        const redFlags = Array.isArray(prop.red_flags) ? prop.red_flags : [];
        const listingUrl = sanitizeUrl(prop.url);

        const cardClasses = [
          'hh-card',
          effStatus === 'Shortlisted' ? 'is-shortlisted' : '',
          effStatus === 'Dismissed' ? 'is-dismissed' : ''
        ]
          .filter(Boolean)
          .join(' ');

        return `
          <article class="${cardClasses}" data-id="${escapeHtml(prop.id)}">
            <div class="hh-card-media">
              <img
                src="${escapeHtml(imgSrc)}"
                alt="${escapeHtml(prop.title || prop.address || 'Property listing')}"
                loading="lazy"
                onerror="this.onerror=null;this.src='${FALLBACK_IMAGE_SVG}';"
              >
              <div class="hh-media-badges-left">
                ${isNew ? '<span class="hh-pill hh-pill-new">New Today</span>' : ''}
                ${prop.portal ? `<span class="hh-pill hh-pill-portal">${escapeHtml(prop.portal)}</span>` : ''}
              </div>
              <div class="hh-score-badge ${band.cls}" title="AI Match Score: ${score}/10 (${band.label})">
                <span class="hh-score-num">${score}</span>
                <span class="hh-score-den">/10</span>
              </div>
            </div>

            <div class="hh-card-body">
              <div class="hh-price-row">
                <span class="hh-price">${escapeHtml(formatGBP(prop.price))}</span>
                <span class="hh-status-chip hh-status-${effStatus.toLowerCase()}">
                  ${escapeHtml(effStatus)}${hasOverride ? ' *' : ''}
                </span>
              </div>

              <h3 class="hh-card-title">${escapeHtml(prop.address || prop.title || 'Untitled Property')}</h3>

              <div class="hh-meta-row">
                <span class="hh-postcode">${escapeHtml(prop.postcode || 'UK')}</span>
                <span class="hh-dot">&bull;</span>
                <span>${escapeHtml(beds)}</span>
                <span class="hh-dot">&bull;</span>
                <span>${escapeHtml(baths)}</span>
                <span class="hh-dot">&bull;</span>
                <span>${escapeHtml(propType)}</span>
              </div>

              <p class="hh-summary">${escapeHtml(prop.summary || 'No AI summary available.')}</p>

              ${
                pros.length || redFlags.length
                  ? `
                <div class="hh-tags-group">
                  ${
                    pros.length
                      ? `<ul class="hh-tag-list hh-pros">${pros
                          .map(p => `<li>${escapeHtml(p)}</li>`)
                          .join('')}</ul>`
                      : ''
                  }
                  ${
                    redFlags.length
                      ? `<ul class="hh-tag-list hh-flags">${redFlags
                          .map(r => `<li>${escapeHtml(r)}</li>`)
                          .join('')}</ul>`
                      : ''
                  }
                </div>
              `
                  : ''
              }
            </div>

            <div class="hh-card-footer">
              <div class="hh-status-actions">
                <button
                  type="button"
                  class="hh-act-btn hh-act-shortlist ${effStatus === 'Shortlisted' ? 'active' : ''}"
                  onclick="HouseHuntApp.setStatus('${escapeHtml(prop.id)}', 'Shortlisted')"
                  title="${effStatus === 'Shortlisted' ? 'Click to reset to New' : 'Mark as Shortlisted (saved locally)'}"
                >
                  ${effStatus === 'Shortlisted' ? '★ Shortlisted' : '☆ Shortlist'}
                </button>
                <button
                  type="button"
                  class="hh-act-btn hh-act-dismiss ${effStatus === 'Dismissed' ? 'active' : ''}"
                  onclick="HouseHuntApp.setStatus('${escapeHtml(prop.id)}', 'Dismissed')"
                  title="${effStatus === 'Dismissed' ? 'Click to reset to New' : 'Dismiss property (saved locally)'}"
                >
                  ${effStatus === 'Dismissed' ? '✕ Dismissed' : 'Dismiss'}
                </button>
              </div>
              <div class="hh-link-row">
                <span class="hh-seen-date">Found ${escapeHtml(formatShortDate(prop.first_seen))}</span>
                <a
                  class="hh-view-link"
                  href="${escapeHtml(listingUrl)}"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View Listing &nearr;
                </a>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderAll() {
    renderHeaderStats();
    renderConfigDrawer();
    renderCards();
  }

  function syncFilterControlsToDom() {
    const newBtn = document.getElementById('hhToggleNew');
    const allBtn = document.getElementById('hhToggleAll');
    const statusSel = document.getElementById('hhFilterStatus');
    const scoreRange = document.getElementById('hhFilterScore');
    const scoreVal = document.getElementById('hhFilterScoreVal');
    const sortSel = document.getElementById('hhSortBy');
    const searchInp = document.getElementById('hhSearchInput');

    if (newBtn) newBtn.classList.toggle('active', state.filters.newOnly);
    if (allBtn) allBtn.classList.toggle('active', !state.filters.newOnly);
    if (statusSel) statusSel.value = state.filters.status;
    if (scoreRange) scoreRange.value = String(state.filters.minScore);
    if (scoreVal) scoreVal.textContent = `${state.filters.minScore}+`;
    if (sortSel) sortSel.value = state.filters.sortBy;
    if (searchInp) searchInp.value = state.filters.query;
  }

  async function fetchData() {
    state.loading = true;
    state.error = null;
    renderCards();

    try {
      const [housesRes, configRes] = await Promise.allSettled([
        fetch(`${DATA_URL}?_=${Date.now()}`, { cache: 'no-store' }),
        fetch(`${CONFIG_URL}?_=${Date.now()}`, { cache: 'no-store' })
      ]);

      if (housesRes.status === 'fulfilled' && housesRes.value.ok) {
        const json = await housesRes.value.json();
        state.meta = {
          last_run: json.last_run || null,
          last_run_mode: json.last_run_mode || null,
          total_tracked: Number(json.total_tracked) || 0,
          new_high_scoring_today: Number(json.new_high_scoring_today) || 0
        };
        state.properties = Array.isArray(json.properties) ? json.properties : [];
      } else {
        const reason =
          housesRes.status === 'fulfilled'
            ? `HTTP ${housesRes.value.status} ${housesRes.value.statusText}`
            : String(housesRes.reason && housesRes.reason.message ? housesRes.reason.message : housesRes.reason);
        state.error = reason;
      }

      if (configRes.status === 'fulfilled' && configRes.value.ok) {
        state.config = await configRes.value.json();
      } else {
        state.config = null;
      }
    } catch (err) {
      state.error = err && err.message ? err.message : String(err);
    } finally {
      state.loading = false;
      state.initialized = true;
      renderAll();
    }
  }

  function setStatus(propId, targetStatus) {
    const current = getEffectiveStatus(
      state.properties.find(p => p.id === propId) || { id: propId, status: 'New' }
    );
    const next = current === targetStatus ? 'New' : targetStatus;
    if (next === 'New') {
      delete state.overrides[propId];
    } else {
      state.overrides[propId] = next;
    }
    saveOverrides();
    renderHeaderStats();
    renderCards();
  }

  function setNewOnly(val) {
    state.filters.newOnly = Boolean(val);
    syncFilterControlsToDom();
    renderCards();
  }

  function setStatusFilter(val) {
    state.filters.status = val || 'all';
    renderCards();
  }

  function setMinScore(val) {
    const parsed = Math.max(1, Math.min(10, parseInt(val, 10) || 1));
    state.filters.minScore = parsed;
    const scoreVal = document.getElementById('hhFilterScoreVal');
    if (scoreVal) scoreVal.textContent = `${parsed}+`;
    renderCards();
  }

  function setSortBy(val) {
    state.filters.sortBy = val || 'score_desc';
    renderCards();
  }

  function setSearchQuery(val) {
    state.filters.query = String(val || '');
    renderCards();
  }

  function resetFilters() {
    state.filters = {
      newOnly: false,
      status: 'all',
      minScore: 1,
      sortBy: 'score_desc',
      query: ''
    };
    syncFilterControlsToDom();
    renderCards();
  }

  function toggleConfigDrawer() {
    state.configOpen = !state.configOpen;
    renderConfigDrawer();
  }

  function onOpen() {
    syncFilterControlsToDom();
    if (!state.initialized) {
      fetchData();
    } else {
      renderAll();
    }
  }

  window.HouseHuntApp = {
    onOpen,
    refreshData: fetchData,
    setStatus,
    setNewOnly,
    setStatusFilter,
    setMinScore,
    setSortBy,
    setSearchQuery,
    resetFilters,
    toggleConfigDrawer
  };
})();
