/* ==========================================================================
   Centurion 100-Rep Workout & Strict 10-Week Challenge Tracker
   Vanilla JS (Zero Build Step, GitHub Pages + GitHub Gist Cloud Sync)
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEYS = {
    DATA: 'centurion100_data_v1',
    SESSION: 'centurion100_session_v1',
    GIST_CONFIG: 'centurion100_gist_config_v1'
  };

  const TARGET_REPS = 100;
  const CHALLENGE_WEEKS = 10;
  const CHALLENGE_DAYS_PER_WEEK = 6;
  const CHALLENGE_TOTAL_DAYS = CHALLENGE_WEEKS * CHALLENGE_DAYS_PER_WEEK; // 60
  const REP_INCREMENTS = [10, 15, 20, 25, 50];

  const WORKOUT_TEMPLATES = {
    A: {
      code: 'A',
      name: 'Workout A',
      scheduleLabel: 'Mon · Wed · Fri',
      days: [1, 3, 5],
      slots: [
        {
          id: 'A1',
          number: 1,
          category: 'Quad-Dominant',
          defaults: ['Leg Press', 'Goblet Squats', 'Air Squats', 'Reverse Lunges']
        },
        {
          id: 'A2',
          number: 2,
          category: 'Horizontal Push',
          defaults: ['DB Bench Press', 'Chest Press Machine', 'Push-Ups']
        },
        {
          id: 'A3',
          number: 3,
          category: 'Horizontal Pull',
          defaults: ['Seated Cable Row', 'Chest-Supported DB Row', 'Inverted Rows']
        }
      ]
    },
    B: {
      code: 'B',
      name: 'Workout B',
      scheduleLabel: 'Tue · Thu · Sat',
      days: [2, 4, 6],
      slots: [
        {
          id: 'B1',
          number: 1,
          category: 'Hinge / Posterior',
          defaults: ['Seated/Lying Leg Curl', 'Kettlebell Swings', 'Single-Leg Glute Bridges']
        },
        {
          id: 'B2',
          number: 2,
          category: 'Vertical Push / Delts',
          defaults: ['DB Lateral Raises', 'Machine Shoulder Press', 'DB Shoulder Press']
        },
        {
          id: 'B3',
          number: 3,
          category: 'Core',
          defaults: ['Cable Crunches', 'Hanging Knee Raises', 'Dead Bugs']
        }
      ]
    }
  };

  const DAY_NAMES_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DAY_NAMES_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTH_NAMES_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // --- Runtime State ---
  let appData = createDefaultData();
  let gistConfig = { token: '', gistId: '', filename: 'centurion-data.json' };
  let session = null;
  let activeView = 'workout';
  let historyFilter = 'all';
  let openCustomDrawers = {};
  let timerTickId = null;
  let syncInProgress = false;
  let toastTimeoutId = null;

  function createDefaultData() {
    return {
      version: 1,
      updatedAt: null,
      workouts: [],
      customVariations: {
        A1: [], A2: [], A3: [],
        B1: [], B2: [], B3: []
      },
      preferredVariations: {},
      lastWeights: {},
      challenge: {
        startDate: null,
        completedDates: [],
        streakCount: 0,
        lastReset: null,
        resetAlertDismissed: false,
        resetHistory: []
      }
    };
  }

  // --- Date & Time Utilities (Local Timezone) ---
  function getTodayDate() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function toDateKey(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getTodayKey() {
    return toDateKey(getTodayDate());
  }

  function parseDateKey(key) {
    const parts = String(key || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return null;
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function addDaysKey(key, offsetDays) {
    const d = parseDateKey(key);
    if (!d) return key;
    d.setDate(d.getDate() + offsetDays);
    return toDateKey(d);
  }

  function formatShortDate(key) {
    const d = parseDateKey(key);
    if (!d) return key;
    return `${DAY_NAMES_SHORT[d.getDay()]} ${d.getDate()} ${MONTH_NAMES_SHORT[d.getMonth()]}`;
  }

  function formatCompactDate(key) {
    const d = parseDateKey(key);
    if (!d) return key;
    return `${d.getDate()} ${MONTH_NAMES_SHORT[d.getMonth()]}`;
  }

  function formatMMSS(totalSeconds) {
    const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function formatClockHHMM(dateObj) {
    const h = String(dateObj.getHours()).padStart(2, '0');
    const m = String(dateObj.getMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  }

  function getSuggestedWorkoutForDate(d) {
    const dow = d.getDay();
    if (dow === 0) return 'REST';
    return (dow === 1 || dow === 3 || dow === 5) ? 'A' : 'B';
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // --- Data Normalization & Persistence ---
  function normalizeData(raw) {
    const base = createDefaultData();
    if (!raw || typeof raw !== 'object') return base;

    base.version = 1;
    base.updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt : null;
    base.workouts = Array.isArray(raw.workouts) ? raw.workouts : [];

    if (raw.customVariations && typeof raw.customVariations === 'object') {
      Object.keys(base.customVariations).forEach(slotId => {
        if (Array.isArray(raw.customVariations[slotId])) {
          const seen = new Set();
          base.customVariations[slotId] = raw.customVariations[slotId]
            .map(v => String(v || '').trim())
            .filter(v => {
              if (!v || seen.has(v.toLowerCase())) return false;
              seen.add(v.toLowerCase());
              return true;
            });
        }
      });
    }

    if (raw.preferredVariations && typeof raw.preferredVariations === 'object') {
      base.preferredVariations = { ...raw.preferredVariations };
    }

    if (raw.lastWeights && typeof raw.lastWeights === 'object') {
      base.lastWeights = { ...raw.lastWeights };
    }

    if (raw.challenge && typeof raw.challenge === 'object') {
      const uniqueDates = Array.isArray(raw.challenge.completedDates)
        ? Array.from(new Set(raw.challenge.completedDates.filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)))).sort()
        : [];
      base.challenge = {
        startDate: raw.challenge.startDate || (uniqueDates[0] || null),
        completedDates: uniqueDates,
        streakCount: uniqueDates.length,
        lastReset: raw.challenge.lastReset || null,
        resetAlertDismissed: Boolean(raw.challenge.resetAlertDismissed),
        resetHistory: Array.isArray(raw.challenge.resetHistory) ? raw.challenge.resetHistory.slice(0, 20) : []
      };
    }

    return base;
  }

  function loadLocalData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.DATA);
      appData = raw ? normalizeData(JSON.parse(raw)) : createDefaultData();
    } catch (e) {
      appData = createDefaultData();
    }

    try {
      const rawCfg = localStorage.getItem(STORAGE_KEYS.GIST_CONFIG);
      if (rawCfg) {
        const parsed = JSON.parse(rawCfg);
        gistConfig = {
          token: String(parsed.token || '').trim(),
          gistId: String(parsed.gistId || '').trim(),
          filename: String(parsed.filename || 'centurion-data.json').trim() || 'centurion-data.json'
        };
      }
    } catch (e) {
      gistConfig = { token: '', gistId: '', filename: 'centurion-data.json' };
    }
  }

  function saveLocalData(touchTimestamp = true) {
    if (touchTimestamp) {
      appData.updatedAt = new Date().toISOString();
    }
    try {
      localStorage.setItem(STORAGE_KEYS.DATA, JSON.stringify(appData));
    } catch (e) {
      console.error('Centurion: failed saving data to localStorage', e);
    }
  }

  function saveGistConfig() {
    try {
      localStorage.setItem(STORAGE_KEYS.GIST_CONFIG, JSON.stringify(gistConfig));
    } catch (e) {
      console.error('Centurion: failed saving gist config', e);
    }
  }

  // --- Variations Helpers ---
  function getSlotVariations(slotId) {
    const workoutKey = slotId.startsWith('A') ? 'A' : 'B';
    const slotDef = WORKOUT_TEMPLATES[workoutKey].slots.find(s => s.id === slotId);
    const defaults = slotDef ? slotDef.defaults : [];
    const custom = (appData.customVariations && appData.customVariations[slotId]) || [];
    const seen = new Set(defaults.map(x => x.toLowerCase()));
    const combined = [...defaults];
    custom.forEach(item => {
      if (!seen.has(item.toLowerCase())) {
        seen.add(item.toLowerCase());
        combined.push(item);
      }
    });
    return { defaults, custom, all: combined };
  }

  // --- Active Session Management (Persisted for Gym Resilience) ---
  function createFreshSession(workoutType) {
    const type = workoutType === 'B' ? 'B' : 'A';
    const tpl = WORKOUT_TEMPLATES[type];
    return {
      workoutType: type,
      totalElapsedMs: 0,
      totalRunning: false,
      totalStartedAt: null,
      activeSlotIndex: null,
      slots: tpl.slots.map(slotDef => {
        const { all } = getSlotVariations(slotDef.id);
        const preferred = appData.preferredVariations[slotDef.id];
        const chosen = preferred && all.includes(preferred) ? preferred : all[0];
        return {
          slotId: slotDef.id,
          category: slotDef.category,
          exercise: chosen,
          weight: appData.lastWeights[chosen] || '',
          reps: 0,
          clusters: [],
          elapsedMs: 0,
          running: false,
          startedAt: null
        };
      })
    };
  }

  function loadOrCreateSession() {
    const suggested = getSuggestedWorkoutForDate(getTodayDate());
    const defaultType = suggested === 'B' ? 'B' : 'A';

    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SESSION);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.workoutType === 'A' || parsed.workoutType === 'B') && Array.isArray(parsed.slots) && parsed.slots.length === 3) {
          session = parsed;
          return;
        }
      }
    } catch (e) {
      // Fallback to fresh session
    }
    session = createFreshSession(defaultType);
    saveSession();
  }

  function saveSession() {
    try {
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session));
    } catch (e) {
      console.error('Centurion: failed saving active session', e);
    }
  }

  function hasActiveSessionProgress() {
    if (!session) return false;
    if (session.totalRunning || session.totalElapsedMs > 0) return true;
    return session.slots.some(s => s.reps > 0 || s.elapsedMs > 0 || s.running);
  }

  // --- Dual Wall-Clock Timer Engine ---
  function getTotalElapsedMs() {
    if (!session) return 0;
    const live = (session.totalRunning && session.totalStartedAt)
      ? Math.max(0, Date.now() - session.totalStartedAt)
      : 0;
    return session.totalElapsedMs + live;
  }

  function getSlotElapsedMs(idx) {
    const slot = session && session.slots[idx];
    if (!slot) return 0;
    const live = (slot.running && slot.startedAt)
      ? Math.max(0, Date.now() - slot.startedAt)
      : 0;
    return slot.elapsedMs + live;
  }

  function startTotalTimerInternal() {
    if (!session.totalRunning) {
      session.totalRunning = true;
      session.totalStartedAt = Date.now();
    }
  }

  function pauseSlotTimerInternal(idx) {
    const slot = session.slots[idx];
    if (slot && slot.running) {
      slot.elapsedMs = getSlotElapsedMs(idx);
      slot.running = false;
      slot.startedAt = null;
      if (session.activeSlotIndex === idx) {
        session.activeSlotIndex = null;
      }
    }
  }

  function pauseAllSlotTimersInternal() {
    session.slots.forEach((_, idx) => pauseSlotTimerInternal(idx));
  }

  function pauseTotalTimerInternal() {
    if (session.totalRunning) {
      session.totalElapsedMs = getTotalElapsedMs();
      session.totalRunning = false;
      session.totalStartedAt = null;
    }
    // Keep exercise timers consistent with paused total workout
    pauseAllSlotTimersInternal();
  }

  function toggleTotalTimer() {
    if (session.totalRunning) {
      pauseTotalTimerInternal();
    } else {
      startTotalTimerInternal();
    }
    saveSession();
    renderTimersOnly();
    renderSlots();
  }

  function startSlotTimer(idx, skipRender = false) {
    // Pause any other running exercise timer so strictly one runs at a time
    session.slots.forEach((_, i) => {
      if (i !== idx) pauseSlotTimerInternal(i);
    });

    const slot = session.slots[idx];
    if (!slot.running) {
      slot.running = true;
      slot.startedAt = Date.now();
      session.activeSlotIndex = idx;
    }

    // Automatically start/resume Total Workout Timer
    startTotalTimerInternal();
    saveSession();
    if (!skipRender) {
      renderTimersOnly();
      renderSlots();
    }
  }

  function toggleSlotTimer(idx) {
    const slot = session.slots[idx];
    if (!slot) return;
    if (slot.running) {
      pauseSlotTimerInternal(idx);
      saveSession();
      renderTimersOnly();
      renderSlots();
    } else {
      startSlotTimer(idx);
    }
  }

  function resetSlotTimer(idx) {
    const slot = session.slots[idx];
    if (!slot) return;
    if (getSlotElapsedMs(idx) > 0 && !confirm(`Reset timer for Slot ${idx + 1} (${slot.exercise}) to 00:00?`)) {
      return;
    }
    slot.running = false;
    slot.startedAt = null;
    slot.elapsedMs = 0;
    if (session.activeSlotIndex === idx) session.activeSlotIndex = null;
    saveSession();
    renderTimersOnly();
    renderSlots();
  }

  function resetSession() {
    if (hasActiveSessionProgress() && !confirm('Reset current workout reps and all timers back to zero?')) {
      return;
    }
    session = createFreshSession(session.workoutType);
    openCustomDrawers = {};
    saveSession();
    renderWorkoutView();
    showToast('Workout session reset', 'info');
  }

  function startTimerTicker() {
    if (timerTickId) clearInterval(timerTickId);
    timerTickId = setInterval(() => {
      if (!session) return;
      if (session.totalRunning || session.slots.some(s => s.running)) {
        renderTimersOnly();
      }
    }, 250);
  }

  // --- Strict 10-Week Challenge Engine ---
  function evaluateStrictChallengeReset() {
    const ch = appData.challenge;
    if (!ch || !Array.isArray(ch.completedDates)) return false;

    const completed = Array.from(new Set(ch.completedDates)).sort();
    ch.completedDates = completed;
    ch.streakCount = completed.length;

    // Nothing to reset if challenge hasn't started or is already 60/60 complete
    if (completed.length === 0 || completed.length >= CHALLENGE_TOTAL_DAYS) {
      return false;
    }

    const completedSet = new Set(completed);
    const lastDateKey = completed[completed.length - 1];
    const todayKey = getTodayKey();
    const yesterdayKey = addDaysKey(todayKey, -1);

    if (lastDateKey >= yesterdayKey) {
      return false;
    }

    // Check every day strictly after lastDateKey up to and including yesterdayKey
    const missedScheduledDays = [];
    let cursor = addDaysKey(lastDateKey, 1);
    let safetyCounter = 0;
    while (cursor <= yesterdayKey && safetyCounter < 400) {
      const d = parseDateKey(cursor);
      if (d && d.getDay() !== 0 && !completedSet.has(cursor)) {
        missedScheduledDays.push(cursor);
      }
      cursor = addDaysKey(cursor, 1);
      safetyCounter++;
    }

    if (missedScheduledDays.length === 0) {
      return false;
    }

    // Strict Reset Rule triggered: reset progress and streak back to Week 1, Day 0
    const previewMissed = missedScheduledDays.slice(0, 3).map(formatShortDate).join(', ');
    const extraCount = missedScheduledDays.length > 3 ? ` (+${missedScheduledDays.length - 3} more)` : '';
    const prevCount = completed.length;

    const resetRecord = {
      resetOn: todayKey,
      missedDays: missedScheduledDays,
      lastWorkoutDate: lastDateKey,
      previousCount: prevCount,
      reason: `Missed scheduled Mon–Sat workout day${missedScheduledDays.length > 1 ? 's' : ''}: ${previewMissed}${extraCount}. Previous streak (${prevCount}/60) reset to Week 1, Day 0.`
    };

    ch.startDate = null;
    ch.completedDates = [];
    ch.streakCount = 0;
    ch.lastReset = resetRecord;
    ch.resetAlertDismissed = false;
    ch.resetHistory = [resetRecord, ...(ch.resetHistory || [])].slice(0, 20);

    saveLocalData(true);
    return true;
  }

  function getChallengeProgressSummary() {
    const count = appData.challenge.completedDates.length;
    const todayKey = getTodayKey();
    const todayDow = getTodayDate().getDay();
    const todayCompleted = appData.challenge.completedDates.includes(todayKey);

    let weekLabel = 'Week 1, Day 0';
    let shortBadge = 'W1 · D0';
    if (count >= CHALLENGE_TOTAL_DAYS) {
      weekLabel = 'Week 10, Day 6 (COMPLETE!)';
      shortBadge = '60 / 60 ★';
    } else if (count > 0) {
      const week = Math.ceil(count / CHALLENGE_DAYS_PER_WEEK);
      const day = ((count - 1) % CHALLENGE_DAYS_PER_WEEK) + 1;
      weekLabel = `Week ${week}, Day ${day}`;
      shortBadge = `W${week} · D${day}`;
    }

    let todayStatusText = 'Target Pending';
    if (todayDow === 0) {
      todayStatusText = 'Sunday Rest Day';
    } else if (todayCompleted) {
      todayStatusText = 'Today Complete ✓';
    }

    return {
      count,
      remaining: Math.max(0, CHALLENGE_TOTAL_DAYS - count),
      percent: Math.round((Math.min(count, CHALLENGE_TOTAL_DAYS) / CHALLENGE_TOTAL_DAYS) * 100),
      weekLabel,
      shortBadge,
      todayCompleted,
      todayStatusText,
      isComplete: count >= CHALLENGE_TOTAL_DAYS
    };
  }

  function generate60DaySchedule() {
    const ch = appData.challenge;
    let anchorKey = ch.startDate;

    if (!anchorKey) {
      const today = getTodayDate();
      // If starting fresh on Sunday, anchor the 60-day Mon-Sat schedule at Monday
      if (today.getDay() === 0) {
        anchorKey = addDaysKey(getTodayKey(), 1);
      } else {
        anchorKey = getTodayKey();
      }
    }

    const days = [];
    let cursor = anchorKey;
    let guard = 0;
    while (days.length < CHALLENGE_TOTAL_DAYS && guard < 120) {
      const d = parseDateKey(cursor);
      if (d && d.getDay() !== 0) {
        days.push({
          index: days.length,
          week: Math.floor(days.length / CHALLENGE_DAYS_PER_WEEK) + 1,
          dayInWeek: (days.length % CHALLENGE_DAYS_PER_WEEK) + 1,
          dateKey: cursor,
          dow: d.getDay(),
          workoutCode: (d.getDay() === 1 || d.getDay() === 3 || d.getDay() === 5) ? 'A' : 'B'
        });
      }
      cursor = addDaysKey(cursor, 1);
      guard++;
    }
    return days;
  }

  function dismissResetAlert() {
    appData.challenge.resetAlertDismissed = true;
    saveLocalData(true);
    renderResetBanner();
    autoPushIfConfigured();
  }

  function manualRestartChallenge() {
    if (!confirm('Manually restart the 10-Week Challenge back to Week 1, Day 0? Your workout history log will be kept.')) {
      return;
    }
    const prevCount = appData.challenge.completedDates.length;
    const todayKey = getTodayKey();
    appData.challenge.startDate = null;
    appData.challenge.completedDates = [];
    appData.challenge.streakCount = 0;
    appData.challenge.lastReset = {
      resetOn: todayKey,
      missedDays: [],
      lastWorkoutDate: null,
      previousCount: prevCount,
      reason: `Challenge manually restarted on ${formatShortDate(todayKey)} (previous count: ${prevCount}/60).`
    };
    appData.challenge.resetAlertDismissed = false;
    appData.challenge.resetHistory = [appData.challenge.lastReset, ...(appData.challenge.resetHistory || [])].slice(0, 20);
    saveLocalData(true);
    renderAll();
    autoPushIfConfigured();
    showToast('Challenge restarted to Week 1, Day 0', 'info');
  }

  // --- Workout Interactions ---
  function selectWorkoutType(type) {
    if (session.workoutType === type) return;
    if (hasActiveSessionProgress()) {
      const ok = confirm(`Switch to Workout ${type}? Current unsaved reps and timers will be cleared.`);
      if (!ok) return;
    }
    session = createFreshSession(type);
    openCustomDrawers = {};
    saveSession();
    renderWorkoutView();
  }

  function handleExerciseSelectChange(idx, val) {
    if (val === '__ADD_CUSTOM__') {
      openCustomDrawers[idx] = true;
      renderSlots();
      setTimeout(() => {
        const inp = document.getElementById(`c100CustomInput_${idx}`);
        if (inp) inp.focus();
      }, 30);
      return;
    }

    const slot = session.slots[idx];
    slot.exercise = val;
    appData.preferredVariations[slot.slotId] = val;

    // Pre-fill last used weight if current weight is empty
    if (!slot.weight && appData.lastWeights[val]) {
      slot.weight = appData.lastWeights[val];
    }

    saveSession();
    saveLocalData(true);
    renderSlots();
    autoPushIfConfigured();
  }

  function toggleCustomDrawer(idx) {
    openCustomDrawers[idx] = !openCustomDrawers[idx];
    renderSlots();
    if (openCustomDrawers[idx]) {
      setTimeout(() => {
        const inp = document.getElementById(`c100CustomInput_${idx}`);
        if (inp) inp.focus();
      }, 30);
    }
  }

  function saveCustomVariation(idx) {
    const inp = document.getElementById(`c100CustomInput_${idx}`);
    if (!inp) return;
    const clean = inp.value.trim();
    if (!clean) {
      showToast('Enter an exercise name first', 'error');
      return;
    }

    const slot = session.slots[idx];
    const { all } = getSlotVariations(slot.slotId);
    const exists = all.find(v => v.toLowerCase() === clean.toLowerCase());

    if (!exists) {
      if (!appData.customVariations[slot.slotId]) {
        appData.customVariations[slot.slotId] = [];
      }
      appData.customVariations[slot.slotId].push(clean);
    }

    const finalName = exists || clean;
    slot.exercise = finalName;
    appData.preferredVariations[slot.slotId] = finalName;
    openCustomDrawers[idx] = false;

    saveSession();
    saveLocalData(true);
    renderSlots();
    autoPushIfConfigured();
    showToast(`Saved "${finalName}"`, 'success');
  }

  function deleteCustomVariation(idx, customIdx) {
    const slot = session.slots[idx];
    const list = appData.customVariations[slot.slotId] || [];
    const removedName = list[customIdx];
    if (removedName === undefined) return;
    appData.customVariations[slot.slotId] = list.filter((_, i) => i !== customIdx);

    if (slot.exercise === removedName) {
      const { all } = getSlotVariations(slot.slotId);
      slot.exercise = all[0] || '';
      appData.preferredVariations[slot.slotId] = slot.exercise;
    }

    saveSession();
    saveLocalData(true);
    renderSlots();
    autoPushIfConfigured();
  }

  function handleWeightInput(idx, val) {
    const slot = session.slots[idx];
    slot.weight = val;
    saveSession();
  }

  function addReps(idx, delta) {
    const slot = session.slots[idx];
    if (!slot) return;

    const prevReps = slot.reps;
    const nextReps = Math.max(0, Math.min(TARGET_REPS, prevReps + delta));
    const applied = nextReps - prevReps;

    if (applied === 0) {
      if (delta > 0 && prevReps >= TARGET_REPS) {
        showToast(`${slot.exercise} already at 100/100!`, 'success');
      }
      return;
    }

    slot.reps = nextReps;

    if (applied > 0) {
      slot.clusters.push(applied);
      // Auto-start timers on first positive rep tap if not already running on this slot
      if (!slot.running && nextReps < TARGET_REPS) {
        startSlotTimer(idx, true);
      } else if (!session.totalRunning) {
        startTotalTimerInternal();
      }
    } else if (applied < 0 && slot.clusters.length > 0) {
      // Adjust cluster history cleanly when decrementing with -1
      const last = slot.clusters[slot.clusters.length - 1];
      if (last + applied > 0) {
        slot.clusters[slot.clusters.length - 1] = last + applied;
      } else {
        slot.clusters.pop();
      }
    }

    // When reaching 100/100, auto-pause this exercise's timer while keeping Total Workout Timer running
    if (prevReps < TARGET_REPS && nextReps === TARGET_REPS) {
      pauseSlotTimerInternal(idx);
      showToast(`✓ ${slot.exercise} complete (100/100)!`, 'success');
    }

    saveSession();
    renderTimersOnly();
    renderSlots();
    renderFinishBar();
  }

  function undoLastCluster(idx) {
    const slot = session.slots[idx];
    if (!slot || slot.clusters.length === 0) return;
    const popped = slot.clusters.pop();
    slot.reps = Math.max(0, slot.reps - popped);
    saveSession();
    renderSlots();
    renderFinishBar();
  }

  function resetSlotReps(idx) {
    const slot = session.slots[idx];
    if (!slot || slot.reps === 0) return;
    if (!confirm(`Reset reps for ${slot.exercise} back to 0/100?`)) return;
    slot.reps = 0;
    slot.clusters = [];
    saveSession();
    renderSlots();
    renderFinishBar();
  }

  async function finishAndSaveWorkout() {
    // Check strict reset rule first in case the tab was open across midnight
    evaluateStrictChallengeReset();

    const totalReps = session.slots.reduce((sum, s) => sum + s.reps, 0);
    if (totalReps === 0 && getTotalElapsedMs() < 1000) {
      showToast('Log some reps or start the timer before saving!', 'error');
      return;
    }

    const incompleteSlots = session.slots.filter(s => s.reps < TARGET_REPS);
    if (incompleteSlots.length > 0) {
      const ok = confirm(
        `You have logged ${totalReps} / 300 reps (${incompleteSlots.length} exercise${incompleteSlots.length > 1 ? 's' : ''} under 100 reps). Finish & Save workout anyway?`
      );
      if (!ok) return;
    }

    // Freeze all timers
    pauseTotalTimerInternal();

    const todayDate = getTodayDate();
    const todayKey = toDateKey(todayDate);
    const todayDow = todayDate.getDay();
    const isSunday = todayDow === 0;

    const totalSeconds = Math.max(1, Math.round(getTotalElapsedMs() / 1000));
    const workoutRecord = {
      id: `W_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date: todayKey,
      dayOfWeek: todayDow,
      isRestDayBonus: isSunday,
      workoutType: session.workoutType,
      totalSeconds,
      exercises: session.slots.map((slot, idx) => {
        const cleanWeight = String(slot.weight || '').trim();
        if (cleanWeight) {
          appData.lastWeights[slot.exercise] = cleanWeight;
        }
        appData.preferredVariations[slot.slotId] = slot.exercise;
        return {
          slotId: slot.slotId,
          category: slot.category,
          name: slot.exercise,
          weight: cleanWeight,
          reps: slot.reps,
          seconds: Math.round(getSlotElapsedMs(idx) / 1000)
        };
      }),
      completedAt: new Date().toISOString()
    };

    appData.workouts.unshift(workoutRecord);

    // Update Strict 10-Week Challenge (Mon–Sat count toward the 60 scheduled workouts)
    if (!isSunday) {
      const ch = appData.challenge;
      if (ch.completedDates.length === 0) {
        ch.startDate = todayKey;
      }
      if (!ch.completedDates.includes(todayKey) && ch.completedDates.length < CHALLENGE_TOTAL_DAYS) {
        ch.completedDates.push(todayKey);
        ch.completedDates.sort();
        ch.streakCount = ch.completedDates.length;
      }
    }

    saveLocalData(true);

    // Prepare fresh session for next workout
    session = createFreshSession(session.workoutType);
    openCustomDrawers = {};
    saveSession();

    renderAll();

    const summary = getChallengeProgressSummary();
    if (isSunday) {
      showToast('Sunday bonus workout saved!', 'success');
    } else if (summary.isComplete) {
      showToast('🏆 10-Week Centurion Challenge COMPLETE (60/60)!', 'success');
    } else {
      showToast(`Workout saved! ${summary.weekLabel} (${summary.count}/60)`, 'success');
    }

    await autoPushIfConfigured();
  }

  function deleteWorkoutLog(workoutId) {
    const target = appData.workouts.find(w => w.id === workoutId);
    if (!target) return;
    if (!confirm(`Delete ${formatShortDate(target.date)} Workout ${target.workoutType} from history?`)) {
      return;
    }

    appData.workouts = appData.workouts.filter(w => w.id !== workoutId);

    // If no remaining workouts on that date, remove from challenge completedDates
    const stillHasDate = appData.workouts.some(w => w.date === target.date);
    if (!stillHasDate && appData.challenge.completedDates.includes(target.date)) {
      appData.challenge.completedDates = appData.challenge.completedDates.filter(d => d !== target.date);
      appData.challenge.streakCount = appData.challenge.completedDates.length;
      if (appData.challenge.completedDates.length === 0) {
        appData.challenge.startDate = null;
      } else if (appData.challenge.startDate === target.date) {
        appData.challenge.startDate = appData.challenge.completedDates[0];
      }
      evaluateStrictChallengeReset();
    }

    saveLocalData(true);
    renderAll();
    autoPushIfConfigured();
    showToast('Workout entry deleted', 'info');
  }

  // --- GitHub Gist Cloud Sync Engine ---
  function isGistConfigured() {
    return Boolean(gistConfig.token && gistConfig.gistId);
  }

  function setSyncIndicator(state, text) {
    const pill = document.getElementById('c100SyncPill');
    const label = document.getElementById('c100SyncText');
    if (!pill || !label) return;
    pill.className = `c100-sync-pill ${state}`;
    label.textContent = text;
  }

  function setModalStatus(type, msg) {
    const el = document.getElementById('c100ModalStatus');
    if (!el) return;
    if (!msg) {
      el.className = 'c100-modal-status';
      el.textContent = '';
      return;
    }
    el.className = `c100-modal-status show ${type}`;
    el.textContent = msg;
  }

  function gistHeaders() {
    return {
      Authorization: `Bearer ${gistConfig.token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json'
    };
  }

  async function fetchRemoteGistState() {
    const resp = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistConfig.gistId)}`, {
      method: 'GET',
      headers: gistHeaders(),
      cache: 'no-store'
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw new Error(`GitHub API ${resp.status}: ${errText.slice(0, 140) || resp.statusText}`);
    }
    const gist = await resp.json();
    const files = gist.files || {};
    let fileObj = files[gistConfig.filename];
    if (!fileObj) {
      const jsonKey = Object.keys(files).find(k => k.endsWith('.json'));
      if (jsonKey) {
        fileObj = files[jsonKey];
        gistConfig.filename = jsonKey;
        saveGistConfig();
      }
    }
    if (!fileObj) {
      return null;
    }

    let rawContent = fileObj.content || '';
    if (fileObj.truncated && fileObj.raw_url) {
      const rawResp = await fetch(fileObj.raw_url, { cache: 'no-store' });
      if (rawResp.ok) rawContent = await rawResp.text();
    }

    if (!rawContent.trim()) return null;
    return normalizeData(JSON.parse(rawContent));
  }

  async function pushToGist({ silent = false } = {}) {
    if (!isGistConfigured()) {
      setSyncIndicator('', 'Local Only');
      if (!silent) showToast('Configure GitHub Gist in Settings first', 'error');
      return false;
    }
    if (syncInProgress) return false;
    syncInProgress = true;
    setSyncIndicator('syncing', 'Pushing...');

    try {
      const payload = {
        files: {
          [gistConfig.filename || 'centurion-data.json']: {
            content: JSON.stringify(appData, null, 2)
          }
        }
      };

      const resp = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistConfig.gistId)}`, {
        method: 'PATCH',
        headers: gistHeaders(),
        body: JSON.stringify(payload)
      });

      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        throw new Error(`GitHub API ${resp.status}: ${errText.slice(0, 140) || resp.statusText}`);
      }

      setSyncIndicator('synced', `Synced ${formatClockHHMM(new Date())}`);
      if (!silent) {
        setModalStatus('success', 'Successfully pushed latest data to GitHub Gist.');
        showToast('Synced to GitHub Gist', 'success');
      }
      return true;
    } catch (err) {
      console.error('Centurion Gist push error:', err);
      setSyncIndicator('error', 'Sync Error');
      if (!silent) {
        setModalStatus('error', `Push failed: ${err.message}`);
        showToast('Gist sync failed', 'error');
      }
      return false;
    } finally {
      syncInProgress = false;
    }
  }

  async function pullFromGist({ forceOverwrite = false, silent = false } = {}) {
    if (!isGistConfigured()) {
      setSyncIndicator('', 'Local Only');
      if (!silent) showToast('Configure GitHub Gist in Settings first', 'error');
      return false;
    }
    if (syncInProgress) return false;
    syncInProgress = true;
    setSyncIndicator('syncing', 'Syncing...');

    let shouldPushBack = false;

    try {
      const remote = await fetchRemoteGistState();

      if (!remote) {
        // Gist exists but doesn't have our JSON file yet — initialize it with local state
        shouldPushBack = true;
      } else {
        const localTime = appData.updatedAt ? Date.parse(appData.updatedAt) : 0;
        const remoteTime = remote.updatedAt ? Date.parse(remote.updatedAt) : 0;

        if (forceOverwrite || remoteTime >= localTime || appData.workouts.length === 0) {
          // Merge custom variations so neither device loses saved exercises
          const mergedCustom = { ...remote.customVariations };
          Object.keys(appData.customVariations).forEach(slotId => {
            const set = new Set([...(mergedCustom[slotId] || []), ...(appData.customVariations[slotId] || [])]);
            mergedCustom[slotId] = Array.from(set);
          });
          appData = remote;
          appData.customVariations = mergedCustom;
          saveLocalData(false);
        } else {
          // Local has newer unsynced changes
          shouldPushBack = true;
        }
      }

      // Run strict 10-week reset check on synced state
      const didReset = evaluateStrictChallengeReset();
      if (didReset) {
        shouldPushBack = true;
      }

      // Sync active session dropdowns if untouched
      if (!hasActiveSessionProgress()) {
        session = createFreshSession(session.workoutType);
        saveSession();
      }

      renderAll();
      setSyncIndicator('synced', `Synced ${formatClockHHMM(new Date())}`);
      if (!silent) {
        setModalStatus('success', didReset
          ? 'Synced from Gist. Strict reset rule triggered due to missed scheduled day.'
          : 'Synced cleanly with GitHub Gist.'
        );
      }
    } catch (err) {
      console.error('Centurion Gist pull error:', err);
      setSyncIndicator('error', 'Sync Error');
      if (!silent) {
        setModalStatus('error', `Pull failed: ${err.message}`);
        showToast('Could not pull from Gist', 'error');
      }
      syncInProgress = false;
      return false;
    }

    syncInProgress = false;

    if (shouldPushBack) {
      await pushToGist({ silent: true });
    }
    return true;
  }

  async function syncNow() {
    if (!isGistConfigured()) {
      openSettingsModal();
      setModalStatus('info', 'Enter your GitHub PAT and Gist ID (or create a new Gist) to enable cross-device sync.');
      return;
    }
    const ok = await pullFromGist({ forceOverwrite: false, silent: false });
    if (ok) {
      showToast('Cloud sync complete', 'success');
    }
  }

  async function autoPushIfConfigured() {
    if (isGistConfigured()) {
      await pushToGist({ silent: true });
    }
  }

  async function createNewGist() {
    const tokenEl = document.getElementById('c100GistToken');
    const filenameEl = document.getElementById('c100GistFilename');
    const token = (tokenEl ? tokenEl.value : '').trim();
    const filename = (filenameEl ? filenameEl.value : '').trim() || 'centurion-data.json';

    if (!token) {
      setModalStatus('error', 'Enter your GitHub Personal Access Token (with "gist" scope) first.');
      return;
    }

    setModalStatus('info', 'Creating private GitHub Gist...');
    setSyncIndicator('syncing', 'Creating...');

    try {
      if (!appData.updatedAt) saveLocalData(true);
      const resp = await fetch('https://api.github.com/gists', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          description: 'Centurion 100-Rep Workout & 10-Week Challenge Sync Data',
          public: false,
          files: {
            [filename]: {
              content: JSON.stringify(appData, null, 2)
            }
          }
        })
      });

      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        throw new Error(`GitHub API ${resp.status}: ${errText.slice(0, 140) || resp.statusText}`);
      }

      const created = await resp.json();
      gistConfig = { token, gistId: created.id, filename };
      saveGistConfig();

      const idEl = document.getElementById('c100GistId');
      if (idEl) idEl.value = created.id;

      setSyncIndicator('synced', `Synced ${formatClockHHMM(new Date())}`);
      setModalStatus('success', `Private Gist created! ID: ${created.id} — copy this ID to your other device.`);
      showToast('Private Gist created & synced!', 'success');
    } catch (err) {
      setSyncIndicator('error', 'Sync Error');
      setModalStatus('error', `Failed to create Gist: ${err.message}`);
    }
  }

  // --- JSON Export / Import Backup ---
  function exportBackupJson() {
    const blob = new Blob([JSON.stringify(appData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `centurion_100_backup_${getTodayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Backup JSON exported', 'success');
  }

  function importBackupJson(inputEl) {
    if (!inputEl || !inputEl.files || !inputEl.files[0]) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.workouts)) {
          throw new Error('File does not match Centurion 100 backup format.');
        }
        appData = normalizeData(parsed);
        evaluateStrictChallengeReset();
        saveLocalData(true);
        if (!hasActiveSessionProgress()) {
          session = createFreshSession(session.workoutType);
          saveSession();
        }
        renderAll();
        showToast(`Imported ${appData.workouts.length} workouts!`, 'success');
        setModalStatus('success', `Imported ${appData.workouts.length} workouts from JSON backup.`);
        await autoPushIfConfigured();
      } catch (err) {
        showToast('Import failed: ' + err.message, 'error');
        setModalStatus('error', 'Import failed: ' + err.message);
      } finally {
        inputEl.value = '';
      }
    };
    reader.readAsText(inputEl.files[0]);
  }

  // --- Settings Modal Controls ---
  function openSettingsModal() {
    const backdrop = document.getElementById('c100SettingsModal');
    if (!backdrop) return;
    document.getElementById('c100GistToken').value = gistConfig.token || '';
    document.getElementById('c100GistId').value = gistConfig.gistId || '';
    document.getElementById('c100GistFilename').value = gistConfig.filename || 'centurion-data.json';
    setModalStatus('', '');
    backdrop.classList.add('open');
  }

  function closeSettingsModal() {
    const backdrop = document.getElementById('c100SettingsModal');
    if (backdrop) backdrop.classList.remove('open');
  }

  async function saveSettingsAndSync() {
    const token = document.getElementById('c100GistToken').value.trim();
    const gistId = document.getElementById('c100GistId').value.trim();
    const filename = document.getElementById('c100GistFilename').value.trim() || 'centurion-data.json';

    gistConfig = { token, gistId, filename };
    saveGistConfig();

    if (!isGistConfigured()) {
      setSyncIndicator('', 'Local Only');
      setModalStatus('info', 'Settings saved. Enter both PAT and Gist ID (or click Create New Gist) to sync.');
      return;
    }

    await pullFromGist({ forceOverwrite: false, silent: false });
  }

  function clearGistCredentials() {
    if (!confirm('Clear saved GitHub PAT and Gist ID from this browser? Local workout data will remain intact.')) {
      return;
    }
    gistConfig = { token: '', gistId: '', filename: 'centurion-data.json' };
    saveGistConfig();
    document.getElementById('c100GistToken').value = '';
    document.getElementById('c100GistId').value = '';
    setSyncIndicator('', 'Local Only');
    setModalStatus('info', 'GitHub Gist credentials cleared.');
  }

  function toggleTokenVisibility() {
    const inp = document.getElementById('c100GistToken');
    const btn = document.getElementById('c100ToggleTokenBtn');
    if (!inp || !btn) return;
    if (inp.type === 'password') {
      inp.type = 'text';
      btn.textContent = 'Hide';
    } else {
      inp.type = 'password';
      btn.textContent = 'Show';
    }
  }

  // --- Toast Feedback ---
  function showToast(message, type = 'info') {
    const toast = document.getElementById('c100Toast');
    if (!toast) return;
    toast.textContent = message;
    toast.className = `c100-toast show ${type}`;
    if (toastTimeoutId) clearTimeout(toastTimeoutId);
    toastTimeoutId = setTimeout(() => {
      toast.classList.remove('show');
    }, 3000);
  }

  // --- Sub-View Switching ---
  function switchView(viewName) {
    activeView = viewName;
    document.querySelectorAll('#tool-centurion .c100-tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    document.querySelectorAll('#tool-centurion .c100-view').forEach(view => {
      view.classList.toggle('active', view.id === `c100View_${viewName}`);
    });

    if (viewName === 'challenge') renderChallengeGrid();
    if (viewName === 'history') renderHistory();
  }

  // --- Rendering Functions ---
  function renderHeaderAndStrip() {
    const today = getTodayDate();
    const dow = today.getDay();
    const suggested = getSuggestedWorkoutForDate(today);

    const badge = document.getElementById('c100TodayBadge');
    if (badge) {
      if (suggested === 'REST') {
        badge.className = 'c100-day-badge is-rest';
        badge.textContent = `${DAY_NAMES_SHORT[dow]} · Rest Day`;
      } else if (suggested === 'A') {
        badge.className = 'c100-day-badge is-a';
        badge.textContent = `${DAY_NAMES_SHORT[dow]} · Workout A Suggested`;
      } else {
        badge.className = 'c100-day-badge is-b';
        badge.textContent = `${DAY_NAMES_SHORT[dow]} · Workout B Suggested`;
      }
    }

    // Rest day banner on Sunday
    const restBanner = document.getElementById('c100RestDayBanner');
    if (restBanner) {
      restBanner.classList.toggle('visible', suggested === 'REST');
    }

    // Workout A/B switcher buttons
    const btnA = document.getElementById('c100SelectA');
    const btnB = document.getElementById('c100SelectB');
    if (btnA && btnB) {
      btnA.className = `c100-wo-btn ${session.workoutType === 'A' ? 'active-a' : ''}`;
      btnB.className = `c100-wo-btn ${session.workoutType === 'B' ? 'active-b' : ''}`;
      const tagA = document.getElementById('c100TagA');
      const tagB = document.getElementById('c100TagB');
      if (tagA) tagA.style.display = suggested === 'A' ? 'inline-block' : 'none';
      if (tagB) tagB.style.display = suggested === 'B' ? 'inline-block' : 'none';
    }

    // Challenge overview strip
    const summary = getChallengeProgressSummary();
    const weekEl = document.getElementById('c100StripWeek');
    const streakEl = document.getElementById('c100StripStreak');
    const statusEl = document.getElementById('c100StripTodayStatus');
    const fillEl = document.getElementById('c100StripProgressFill');

    if (weekEl) weekEl.textContent = summary.weekLabel;
    if (streakEl) streakEl.textContent = `${summary.count} / ${CHALLENGE_TOTAL_DAYS}`;
    if (statusEl) {
      statusEl.textContent = summary.todayStatusText;
      statusEl.className = `c100-strip-value ${summary.todayCompleted ? 'is-highlight' : ''}`;
    }
    if (fillEl) fillEl.style.width = `${summary.percent}%`;
  }

  function renderResetBanner() {
    const banner = document.getElementById('c100ResetBanner');
    const textEl = document.getElementById('c100ResetBannerText');
    if (!banner || !textEl) return;

    const lastReset = appData.challenge.lastReset;
    if (lastReset && !appData.challenge.resetAlertDismissed) {
      textEl.innerHTML = `<span class="c100-alert-title">Challenge Reset to Week 1, Day 0 (${escapeHtml(formatShortDate(lastReset.resetOn))})</span>${escapeHtml(lastReset.reason)}`;
      banner.classList.add('visible');
    } else {
      banner.classList.remove('visible');
    }
  }

  function renderTimersOnly() {
    if (!session) return;

    // Total Workout Timer Bar
    const totalMs = getTotalElapsedMs();
    const totalSecs = Math.floor(totalMs / 1000);
    const totalClockEl = document.getElementById('c100TotalClock');
    const totalBarEl = document.getElementById('c100TotalTimerBar');
    const totalToggleBtn = document.getElementById('c100TotalToggleBtn');
    const totalLabelEl = document.getElementById('c100TotalStateLabel');

    if (totalClockEl) totalClockEl.textContent = formatMMSS(totalSecs);
    if (totalBarEl) {
      totalBarEl.classList.toggle('is-running', session.totalRunning);
      totalBarEl.classList.toggle('mode-b', session.workoutType === 'B');
    }
    if (totalToggleBtn) {
      if (session.totalRunning) {
        totalToggleBtn.textContent = '⏸ Pause';
        totalToggleBtn.className = 'c100-btn c100-btn-warning';
      } else {
        totalToggleBtn.textContent = totalMs > 0 ? '▶ Resume' : '▶ Start';
        totalToggleBtn.className = 'c100-btn c100-btn-primary';
      }
    }
    if (totalLabelEl) {
      totalLabelEl.textContent = session.totalRunning
        ? 'Total Workout (Live)'
        : totalMs > 0 ? 'Total Workout (Paused)' : 'Total Workout Timer';
    }

    // Per-Exercise Clocks
    session.slots.forEach((_, idx) => {
      const exClock = document.getElementById(`c100ExClock_${idx}`);
      if (exClock) {
        exClock.textContent = formatMMSS(Math.floor(getSlotElapsedMs(idx) / 1000));
      }
    });

    // Update Finish Bar time preview
    const finishTimeEl = document.getElementById('c100FinishTimePreview');
    if (finishTimeEl) {
      finishTimeEl.textContent = formatMMSS(totalSecs);
    }
  }

  function renderSlots() {
    const container = document.getElementById('c100SlotsContainer');
    if (!container || !session) return;

    const isModeB = session.workoutType === 'B';

    container.innerHTML = session.slots.map((slot, idx) => {
      const { defaults, custom, all } = getSlotVariations(slot.slotId);
      const isComplete = slot.reps >= TARGET_REPS;
      const isRunning = slot.running;
      const remaining = Math.max(0, TARGET_REPS - slot.reps);
      const pct = Math.min(100, Math.round((slot.reps / TARGET_REPS) * 100));
      const slotSecs = Math.floor(getSlotElapsedMs(idx) / 1000);
      const drawerOpen = Boolean(openCustomDrawers[idx]);

      const statusText = isComplete ? '✓ 100/100 DONE' : isRunning ? '● ACTIVE' : slot.reps > 0 ? 'IN PROGRESS' : 'READY';
      const statusClass = isComplete ? 'done' : isRunning ? 'running' : '';

      const optionsHtml = [
        `<optgroup label="Standard Variations">`,
        ...defaults.map(ex => `<option value="${escapeHtml(ex)}" ${slot.exercise === ex ? 'selected' : ''}>${escapeHtml(ex)}</option>`),
        `</optgroup>`,
        custom.length > 0 ? `<optgroup label="Custom Variations">${custom.map(ex => `<option value="${escapeHtml(ex)}" ${slot.exercise === ex ? 'selected' : ''}>${escapeHtml(ex)}</option>`).join('')}</optgroup>` : '',
        `<option value="__ADD_CUSTOM__">+ Add custom variation...</option>`
      ].join('');

      const customChipsHtml = custom.length > 0
        ? `<div class="c100-custom-chips">${custom.map((c, cIdx) => `
            <span class="c100-custom-chip">
              ${escapeHtml(c)}
              <button type="button" title="Remove custom variation" onclick="CenturionApp.deleteCustomVariation(${idx}, ${cIdx})">&times;</button>
            </span>`).join('')}
          </div>`
        : '';

      const clustersHtml = slot.clusters.length > 0
        ? slot.clusters.map(c => `<span class="c100-cluster-chip">+${c}</span>`).join('')
        : `<span style="font-size:0.74rem; color: var(--c100-text-dim);">Tap quick buttons below to log rest-pause clusters</span>`;

      const repPadsHtml = REP_INCREMENTS.map(inc => `
        <button type="button" class="c100-rep-btn ${inc >= 25 ? 'is-big' : ''}" onclick="CenturionApp.addReps(${idx}, ${inc})">+${inc}</button>
      `).join('');

      return `
        <article class="c100-slot-card ${isModeB ? 'mode-b' : ''} ${isRunning ? 'is-active-timer' : ''} ${isComplete ? 'is-complete' : ''}">
          <div class="c100-slot-top">
            <div class="c100-slot-heading">
              <span class="c100-slot-num">${isComplete ? '✓' : idx + 1}</span>
              <span class="c100-slot-category">Slot ${idx + 1} · ${escapeHtml(slot.category)}</span>
            </div>
            <span class="c100-slot-status-badge ${statusClass}">${statusText}</span>
          </div>

          <div class="c100-slot-controls-grid">
            <div class="c100-field">
              <label class="c100-field-label" for="c100ExSelect_${idx}">Exercise Variation</label>
              <div class="c100-select-row">
                <select id="c100ExSelect_${idx}" class="c100-select" onchange="CenturionApp.handleExerciseSelectChange(${idx}, this.value)">
                  ${optionsHtml}
                </select>
                <button type="button" class="c100-btn" title="Add or manage custom variations" onclick="CenturionApp.toggleCustomDrawer(${idx})">+ Custom</button>
              </div>
            </div>

            <div class="c100-field">
              <label class="c100-field-label" for="c100Weight_${idx}">Weight / Load (Opt.)</label>
              <input
                type="text"
                id="c100Weight_${idx}"
                class="c100-input"
                value="${escapeHtml(slot.weight)}"
                placeholder="e.g. 60 kg / BW"
                oninput="CenturionApp.handleWeightInput(${idx}, this.value)"
              >
            </div>

            <div class="c100-field">
              <span class="c100-field-label">Exercise Timer</span>
              <div class="c100-ex-timer-box">
                <span id="c100ExClock_${idx}" class="c100-ex-clock">${formatMMSS(slotSecs)}</span>
                <div class="c100-ex-timer-btns">
                  <button
                    type="button"
                    class="c100-btn c100-btn-sm ${isRunning ? 'c100-btn-warning' : 'c100-btn-primary'}"
                    onclick="CenturionApp.toggleSlotTimer(${idx})"
                  >${isRunning ? 'Pause' : slotSecs > 0 ? 'Resume' : 'Start'}</button>
                  <button
                    type="button"
                    class="c100-btn c100-btn-sm c100-btn-ghost"
                    title="Reset exercise timer"
                    onclick="CenturionApp.resetSlotTimer(${idx})"
                  >↺</button>
                </div>
              </div>
            </div>
          </div>

          <div class="c100-custom-drawer ${drawerOpen ? 'open' : ''}">
            <div class="c100-custom-input-row">
              <input
                type="text"
                id="c100CustomInput_${idx}"
                class="c100-input"
                placeholder="Type custom exercise (e.g. Bulgarian Split Squats)..."
                onkeydown="if (event.key === 'Enter') { event.preventDefault(); CenturionApp.saveCustomVariation(${idx}); }"
              >
              <button type="button" class="c100-btn c100-btn-primary" onclick="CenturionApp.saveCustomVariation(${idx})">Save</button>
              <button type="button" class="c100-btn c100-btn-ghost" onclick="CenturionApp.toggleCustomDrawer(${idx})">Cancel</button>
            </div>
            ${customChipsHtml}
          </div>

          <div>
            <div class="c100-rep-header">
              <div class="c100-rep-count-display">
                <span class="c100-rep-big">${slot.reps}</span>
                <span class="c100-rep-target">/ ${TARGET_REPS} reps</span>
              </div>
              <span class="c100-rep-remaining">${isComplete ? 'Target Complete!' : `${remaining} remaining`}</span>
            </div>
            <div class="c100-progress-track" style="margin-top: 8px;">
              <div class="c100-progress-fill" style="width: ${pct}%;"></div>
            </div>
          </div>

          <div class="c100-clusters-row">
            <div class="c100-clusters-list">${clustersHtml}</div>
            ${slot.clusters.length > 0 ? `<button type="button" class="c100-btn c100-btn-sm c100-btn-ghost" onclick="CenturionApp.undoLastCluster(${idx})">Undo</button>` : ''}
          </div>

          <div class="c100-rep-pads">${repPadsHtml}</div>

          <div class="c100-fine-row">
            <div class="c100-fine-group">
              <button type="button" class="c100-fine-btn" onclick="CenturionApp.addReps(${idx}, -1)">−1 Rep</button>
              <button type="button" class="c100-fine-btn" onclick="CenturionApp.addReps(${idx}, 1)">+1 Rep</button>
            </div>
            <button type="button" class="c100-btn c100-btn-sm c100-btn-ghost" onclick="CenturionApp.resetSlotReps(${idx})">Clear Reps</button>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderFinishBar() {
    if (!session) return;
    const totalReps = session.slots.reduce((sum, s) => sum + s.reps, 0);
    const doneSlots = session.slots.filter(s => s.reps >= TARGET_REPS).length;

    const pill = document.getElementById('c100SessionRepPill');
    if (pill) {
      pill.textContent = `${totalReps} / 300 REPS`;
      pill.classList.toggle('all-done', totalReps >= 300);
    }

    const summaryEl = document.getElementById('c100FinishRepPreview');
    if (summaryEl) {
      summaryEl.textContent = `${doneSlots}/3 exercises at 100 reps (${totalReps}/300 total)`;
    }

    const ctaBtn = document.getElementById('c100FinishBtn');
    if (ctaBtn) {
      if (doneSlots === 3) {
        ctaBtn.className = 'c100-btn c100-btn-success c100-finish-cta';
        ctaBtn.textContent = `✓ Finish & Save Workout ${session.workoutType} (300/300)`;
      } else {
        ctaBtn.className = 'c100-btn c100-btn-primary c100-finish-cta';
        ctaBtn.textContent = `Finish & Save Workout ${session.workoutType}`;
      }
    }
  }

  function renderWorkoutView() {
    renderHeaderAndStrip();
    renderResetBanner();
    renderSlots();
    renderTimersOnly();
    renderFinishBar();
  }

  function renderChallengeGrid() {
    const summary = getChallengeProgressSummary();
    const todayKey = getTodayKey();
    const completedSet = new Set(appData.challenge.completedDates);
    const schedule = generate60DaySchedule();

    const setEl = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    setEl('c100StatWeekDay', summary.shortBadge);
    setEl('c100StatCompleted', `${summary.count} / ${CHALLENGE_TOTAL_DAYS}`);
    setEl('c100StatRemaining', String(summary.remaining));
    setEl('c100StatPct', `${summary.percent}%`);

    const matrix = document.getElementById('c100ChallengeMatrix');
    if (!matrix) return;

    let html = '';
    for (let w = 0; w < CHALLENGE_WEEKS; w++) {
      const weekSlice = schedule.slice(w * CHALLENGE_DAYS_PER_WEEK, (w + 1) * CHALLENGE_DAYS_PER_WEEK);
      const weekCompletedCount = weekSlice.filter(cell => completedSet.has(cell.dateKey)).length;
      const isWeekComplete = weekCompletedCount === CHALLENGE_DAYS_PER_WEEK;

      const cellsHtml = weekSlice.map(cell => {
        const isDone = completedSet.has(cell.dateKey);
        const isToday = cell.dateKey === todayKey;
        const badgeText = isDone ? `✓ ${cell.workoutCode}` : cell.workoutCode;

        return `
          <div class="c100-day-cell ${isDone ? 'done' : ''} ${isToday ? 'today' : ''}" title="${escapeHtml(formatShortDate(cell.dateKey))} — Workout ${cell.workoutCode}${isDone ? ' (Completed)' : isToday ? ' (Today\'s Target)' : ''}">
            <span class="c100-cell-dow">${DAY_NAMES_SHORT[cell.dow]}</span>
            <span class="c100-cell-date">${escapeHtml(formatCompactDate(cell.dateKey))}</span>
            <span class="c100-cell-badge ${cell.workoutCode === 'A' ? 'wo-a' : 'wo-b'}">${badgeText}</span>
          </div>
        `;
      }).join('');

      html += `
        <div class="c100-week-row">
          <div class="c100-week-label ${isWeekComplete ? 'week-complete' : ''}">
            <span>W${w + 1}</span>
            <span class="c100-week-sub">${weekCompletedCount}/6</span>
          </div>
          ${cellsHtml}
        </div>
      `;
    }
    matrix.innerHTML = html;

    // Reset History snippet
    const resetHistEl = document.getElementById('c100ResetHistoryNote');
    if (resetHistEl) {
      const hist = appData.challenge.resetHistory || [];
      if (hist.length === 0) {
        resetHistEl.textContent = 'Strict rule: Missing any Mon–Sat day resets progress to Week 1, Day 0. Sundays are Rest Days and never break the streak.';
      } else {
        resetHistEl.textContent = `Resets logged: ${hist.length} · Most recent: ${formatShortDate(hist[0].resetOn)} (${hist[0].previousCount}/60 streak).`;
      }
    }
  }

  function renderHistory() {
    const listEl = document.getElementById('c100HistoryList');
    if (!listEl) return;

    const filtered = appData.workouts
      .filter(w => historyFilter === 'all' || w.workoutType === historyFilter)
      .sort((a, b) => (b.completedAt || b.date).localeCompare(a.completedAt || a.date));

    const countEl = document.getElementById('c100HistoryCount');
    if (countEl) {
      countEl.textContent = `${filtered.length} session${filtered.length === 1 ? '' : 's'}`;
    }

    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="c100-history-empty">No workouts logged yet. Complete your first 100-rep session to begin your 10-Week Challenge!</div>`;
      return;
    }

    listEl.innerHTML = filtered.map(w => {
      const exHtml = (w.exercises || []).map((ex, i) => `
        <div class="c100-history-ex-item">
          <span class="c100-history-ex-slot">Slot ${i + 1} · ${escapeHtml(ex.category || '')}</span>
          <span class="c100-history-ex-name">${escapeHtml(ex.name)}</span>
          <div class="c100-history-ex-metrics">
            <span>${ex.weight ? escapeHtml(ex.weight) : 'BW / —'} · ${ex.reps || 0} reps</span>
            <strong style="color: var(--c100-text);">${formatMMSS(ex.seconds || 0)}</strong>
          </div>
        </div>
      `).join('');

      return `
        <article class="c100-history-card">
          <div class="c100-history-card-head">
            <div class="c100-history-meta">
              <span class="c100-history-date">${escapeHtml(formatShortDate(w.date))}</span>
              <span class="c100-wo-pill ${w.workoutType === 'A' ? 'is-a' : 'is-b'}">Workout ${escapeHtml(w.workoutType)}</span>
              ${w.isRestDayBonus ? `<span class="c100-wo-pill is-bonus">Rest Day Bonus</span>` : ''}
            </div>
            <div class="c100-history-total">
              <span class="c100-history-total-time" title="Total Workout Time">⏱ ${formatMMSS(w.totalSeconds || 0)}</span>
              <button type="button" class="c100-btn c100-btn-sm c100-btn-danger" onclick="CenturionApp.deleteWorkoutLog('${escapeHtml(w.id)}')">Delete</button>
            </div>
          </div>
          <div class="c100-history-exercises">${exHtml}</div>
        </article>
      `;
    }).join('');
  }

  function setHistoryFilter(val) {
    historyFilter = val;
    renderHistory();
  }

  function renderAll() {
    renderWorkoutView();
    renderChallengeGrid();
    renderHistory();
  }

  // --- Initialization & Lifecycle ---
  async function init() {
    if (!document.getElementById('tool-centurion')) return;

    loadLocalData();
    const localDidReset = evaluateStrictChallengeReset();
    loadOrCreateSession();

    if (isGistConfigured()) {
      setSyncIndicator('syncing', 'Connecting...');
    } else {
      setSyncIndicator('', 'Local Only');
    }

    renderAll();
    startTimerTicker();

    // Auto-pull latest workout history and challenge state on page load
    if (isGistConfigured()) {
      await pullFromGist({ forceOverwrite: false, silent: true });
      if (localDidReset) {
        await pushToGist({ silent: true });
      }
    }

    // Re-check strict reset rule & timer accuracy when returning to the browser tab
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        const didReset = evaluateStrictChallengeReset();
        renderAll();
        if (didReset) {
          autoPushIfConfigured();
        }
      }
    });

    // Close settings modal on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeSettingsModal();
    });
  }

  function onTabActivated() {
    const didReset = evaluateStrictChallengeReset();
    renderAll();
    if (didReset) autoPushIfConfigured();
  }

  // Expose public API for inline HTML handlers and MyHub integration
  window.CenturionApp = {
    init,
    onTabActivated,
    switchView,
    selectWorkoutType,
    toggleTotalTimer,
    resetSession,
    toggleSlotTimer,
    resetSlotTimer,
    handleExerciseSelectChange,
    toggleCustomDrawer,
    saveCustomVariation,
    deleteCustomVariation,
    handleWeightInput,
    addReps,
    undoLastCluster,
    resetSlotReps,
    finishAndSaveWorkout,
    deleteWorkoutLog,
    setHistoryFilter,
    dismissResetAlert,
    manualRestartChallenge,
    syncNow,
    openSettingsModal,
    closeSettingsModal,
    saveSettingsAndSync,
    pullFromGist: () => pullFromGist({ forceOverwrite: true, silent: false }),
    pushToGist: () => pushToGist({ silent: false }),
    createNewGist,
    clearGistCredentials,
    toggleTokenVisibility,
    exportBackupJson,
    importBackupJson
  };

  // Compatibility hook called by MyHub's switchTool()
  window.renderAllCenturion = onTabActivated;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
