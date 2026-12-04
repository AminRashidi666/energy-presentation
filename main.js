'use strict';

(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const fmt = (value, digits = 2) => Number(value).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // In-page editorial search: searches section headings and body copy without a server.
  const searchBtn = $('#searchBtn');
  const searchPanel = $('#searchPanel');
  const searchInput = $('#siteSearch');
  const searchResults = $('#searchResults');
  const searchClose = $('#searchClose');
  const contentSections = $$('main > section[id]');
  const normalizeText = value => String(value || '')
    .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/\s+/g, ' ').trim().toLocaleLowerCase('fa');
  const sectionTitle = section => {
    const heading = section.querySelector('h1, h2, h3');
    return heading ? heading.innerText.replace(/\s+/g, ' ').trim() : section.id;
  };
  const sectionSummary = section => {
    const paragraph = section.querySelector('.section-heading p, .hero-desc, p');
    return paragraph ? paragraph.innerText.replace(/\s+/g, ' ').trim() : '';
  };

  function renderSearchResults(query) {
    const normalizedQuery = normalizeText(query);
    searchResults.replaceChildren();
    if (!normalizedQuery) {
      const hint = document.createElement('p');
      hint.className = 'search-hint';
      hint.textContent = 'نام مفهوم، فرمول یا بخش موردنظر را بنویس.';
      searchResults.appendChild(hint);
      return;
    }

    const matches = contentSections.map((section, index) => ({
      section,
      index,
      title: sectionTitle(section),
      text: normalizeText(section.innerText)
    })).filter(item => item.title && (item.text.includes(normalizedQuery) || normalizeText(item.title).includes(normalizedQuery))).slice(0, 7);

    if (!matches.length) {
      const empty = document.createElement('p');
      empty.className = 'search-empty';
      empty.textContent = 'نتیجه‌ای پیدا نشد. عبارت دیگری را امتحان کن.';
      searchResults.appendChild(empty);
      return;
    }

    matches.forEach(({ section, index, title }) => {
      const result = document.createElement('button');
      result.type = 'button';
      result.className = 'search-result';
      const number = document.createElement('span');
      number.className = 'search-result-index';
      number.textContent = String(index + 1).padStart(2, '0');
      const text = document.createElement('span');
      text.className = 'search-result-title';
      text.textContent = title;
      const summary = document.createElement('span');
      summary.className = 'search-result-desc';
      summary.textContent = sectionSummary(section).slice(0, 115);
      text.appendChild(summary);
      const arrow = document.createElement('span');
      arrow.className = 'search-result-arrow';
      arrow.textContent = '↙';
      result.append(number, text, arrow);
      result.addEventListener('click', () => {
        closeSearch(false);
        section.setAttribute('tabindex', '-1');
        section.focus({ preventScroll: true });
        section.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
        if (window.history && window.history.replaceState) window.history.replaceState(null, '', `#${section.id}`);
      });
      searchResults.appendChild(result);
    });
  }

  function openSearch() {
    searchPanel.hidden = false;
    searchBtn.setAttribute('aria-expanded', 'true');
    const navigation = $('.top-nav');
    if (navigation) navigation.classList.remove('open');
    const menuButton = $('#menuBtn');
    if (menuButton) menuButton.setAttribute('aria-expanded', 'false');
    window.requestAnimationFrame(() => searchInput.focus());
    renderSearchResults(searchInput.value);
  }

  function closeSearch(restoreFocus = true) {
    searchPanel.hidden = true;
    searchBtn.setAttribute('aria-expanded', 'false');
    if (restoreFocus) searchBtn.focus();
  }

  searchBtn.addEventListener('click', () => searchPanel.hidden ? openSearch() : closeSearch());
  searchClose.addEventListener('click', () => closeSearch());
  searchInput.addEventListener('input', () => renderSearchResults(searchInput.value));
  document.addEventListener('keydown', event => {
    const target = event.target;
    const isTyping = target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
    if (event.key === '/' && !isTyping && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      if (searchPanel.hidden) openSearch(); else searchInput.focus();
    }
    if (event.key === 'Escape' && !searchPanel.hidden) closeSearch();
    else if (event.key === 'Escape' && topNav?.classList.contains('open')) {
      topNav.classList.remove('open');
      menuBtn.setAttribute('aria-expanded', 'false');
      menuBtn.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!searchPanel.hidden && !searchPanel.contains(event.target) && !searchBtn.contains(event.target)) closeSearch(false);
  });

  // Map each content section to the closest navigation chapter.
  const navAliases = {
    concept: 'concept', kinetic: 'kinetic', potential: 'kinetic', spring: 'kinetic',
    work: 'work', forces: 'work', conservation: 'conservation', friction: 'conservation',
    applications: 'applications', problems: 'problems', summary: 'problems', sources: 'sources'
  };
  const navLinks = $$('.top-nav a');
  function updateActiveNavigation() {
    let current = contentSections[0];
    for (const section of contentSections) {
      if (section.getBoundingClientRect().top <= 165) current = section;
      else break;
    }
    const currentTarget = navAliases[current?.id] || current?.id;
    navLinks.forEach(link => {
      const active = link.hash === `#${currentTarget}`;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  // Reveal sections as they enter the viewport; reduced-motion users see everything immediately.
  const revealItems = $$('.reveal');
  if ('IntersectionObserver' in window && !reducedMotion) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -35px 0px' });
    revealItems.forEach(item => revealObserver.observe(item));
  } else {
    revealItems.forEach(item => item.classList.add('visible'));
  }

  // Overall reading progress.
  const pageProgress = $('#pageProgress');
  const updatePageProgress = () => {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = scrollable > 0 ? window.scrollY / scrollable : 0;
    pageProgress.style.width = `${clamp(ratio * 100, 0, 100)}%`;
    updateActiveNavigation();
  };
  window.addEventListener('scroll', updatePageProgress, { passive: true });
  window.addEventListener('resize', updatePageProgress);
  updatePageProgress();

  // Mobile section menu.
  const menuBtn = $('#menuBtn');
  const topNav = $('.top-nav');
  menuBtn.addEventListener('click', () => {
    const isOpen = topNav.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(isOpen));
  });
  $$('.top-nav a').forEach(link => link.addEventListener('click', () => {
    topNav.classList.remove('open');
    menuBtn.setAttribute('aria-expanded', 'false');
  }));
  window.addEventListener('resize', () => {
    if (window.innerWidth > 860) {
      topNav.classList.remove('open');
      menuBtn.setAttribute('aria-expanded', 'false');
    }
  });

  // Small reveal controls in the introduction.
  $$('[data-reveal]').forEach(button => {
    button.addEventListener('click', () => {
      const target = document.getElementById(button.dataset.reveal);
      const isVisible = target.classList.toggle('show');
      button.textContent = isVisible ? 'پنهان‌کردن پاسخ ↑' : 'نمایش پاسخ ←';
    });
  });

  // Kinetic energy: K = 1/2 m v^2.
  const massRange = $('#massRange');
  const speedRange = $('#speedRange');
  function updateKinetic() {
    const mass = Number(massRange.value);
    const speed = Number(speedRange.value);
    const kinetic = 0.5 * mass * speed ** 2;
    const doubled = 0.5 * mass * (2 * speed) ** 2;
    $('#massValue').textContent = `${fmt(mass, 1)} kg`;
    $('#speedValue').textContent = `${fmt(speed, 1)} m/s`;
    $('#kineticResult').innerHTML = `${fmt(kinetic)} <small>J</small>`;
    $('#doubleSpeedResult').textContent = `${fmt(doubled)} J`;
    const normalized = speed / Number(speedRange.max);
    $('#kineticObject').style.left = `${8 + normalized * 78}%`;
    const maxBar = Math.max(doubled, 1);
    $('#kBarNow').style.width = `${(kinetic / maxBar) * 100}%`;
    $('#kBarDouble').style.width = `${(doubled / maxBar) * 100}%`;
    $('#kBarNowLabel').textContent = `${fmt(kinetic)} J`;
    $('#kBarDoubleLabel').textContent = `${fmt(doubled)} J`;
  }
  [massRange, speedRange].forEach(input => input.addEventListener('input', updateKinetic));
  updateKinetic();

  // Gravitational potential energy: Ug = m g h.
  const heightRange = $('#heightRange');
  const gravityRange = $('#gravityRange');
  const potentialMassRange = $('#potentialMassRange');
  function updatePotential() {
    const height = Number(heightRange.value);
    const gravity = Number(gravityRange.value);
    const mass = Number(potentialMassRange.value);
    const energy = mass * gravity * height;
    $('#heightValue').textContent = `${fmt(height, 1)} m`;
    $('#gravityValue').textContent = `${fmt(gravity, 1)} m/s²`;
    $('#potentialMassValue').textContent = `${fmt(mass, 1)} kg`;
    $('#potentialResult').innerHTML = `${fmt(energy)} <small>J</small>`;
    const ballY = 280 - (height / Number(heightRange.max)) * 205;
    $('#potentialBall').setAttribute('cy', String(ballY));
  }
  [heightRange, gravityRange, potentialMassRange].forEach(input => input.addEventListener('input', updatePotential));
  updatePotential();

  // Ideal spring: Us = 1/2 k x^2; force magnitude = k |x|.
  const springXRange = $('#springXRange');
  const springKRange = $('#springKRange');
  let springMode = 'stretch';
  function updateSpring() {
    const x = Number(springXRange.value);
    const k = Number(springKRange.value);
    const energy = 0.5 * k * x ** 2;
    const force = k * x;
    const base = 286;
    const displacement = (x / Number(springXRange.max)) * 100 * (springMode === 'stretch' ? 1 : -1);
    const blockX = base + displacement;
    const coilEnd = blockX;
    const start = 44;
    const springPath = [`M${start} 92`, `L${start + 14} 92`];
    const zigStart = start + 14;
    const zigEnd = coilEnd - 14;
    const zigLength = Math.max(0, zigEnd - zigStart);
    const turns = 9;
    for (let i = 0; i <= turns; i++) {
      const px = zigStart + (zigLength * i) / turns;
      const py = i === 0 || i === turns ? 92 : (i % 2 ? 67 : 117);
      springPath.push(`L${px.toFixed(1)} ${py}`);
    }
    springPath.push(`L${coilEnd} 92`);
    $('#springCoil').setAttribute('d', springPath.join(' '));
    $('#springMassBlock').setAttribute('x', String(blockX));
    $('#springMassText').setAttribute('x', String(blockX + 38));
    $('#springXLabel').setAttribute('x', String(blockX + 38));
    $('#springXLabel').textContent = `x = ${springMode === 'stretch' ? '' : '−'}${fmt(x, 2)} m`;
    $('#springXValue').textContent = `${fmt(x, 2)} m`;
    $('#springKValue').textContent = `${fmt(k, 0)} N/m`;
    $('#springEnergy').innerHTML = `${fmt(energy)} <small>J</small>`;
    $('#springForce').innerHTML = `${fmt(force, 1)} <small>N</small>`;
  }
  [springXRange, springKRange].forEach(input => input.addEventListener('input', updateSpring));
  $$('[data-spring-mode]').forEach(button => button.addEventListener('click', () => {
    springMode = button.dataset.springMode;
    $$('[data-spring-mode]').forEach(item => item.classList.toggle('active', item === button));
    updateSpring();
  }));
  updateSpring();

  // Work by a constant force: W = F d cos(theta).
  const forceRange = $('#forceRange');
  const distanceRange = $('#distanceRange');
  const angleRange = $('#angleRange');
  function updateWork() {
    const force = Number(forceRange.value);
    const distance = Number(distanceRange.value);
    const angle = Number(angleRange.value);
    const work = force * distance * Math.cos(angle * Math.PI / 180);
    $('#forceValue').textContent = `${fmt(force, 0)} N`;
    $('#distanceValue').textContent = `${fmt(distance, 1)} m`;
    $('#angleValue').textContent = `${fmt(angle, 0)}°`;
    $('#workResult').innerHTML = `${fmt(work)} <small>J</small>`;
    $('#thetaLabel').textContent = `${angle}°`;
    const length = (force / Number(forceRange.max)) * 155;
    const radians = angle * Math.PI / 180;
    const x2 = 268 + length * Math.cos(radians);
    const y2 = 145 - length * Math.sin(radians);
    $('#forceVector').setAttribute('x2', x2.toFixed(1));
    $('#forceVector').setAttribute('y2', y2.toFixed(1));
    const arcRadius = 43;
    const ax = 268 + arcRadius * Math.cos(radians);
    const ay = 145 - arcRadius * Math.sin(radians);
    const sweep = angle > 180 ? 0 : 1;
    $('#angleArc').setAttribute('d', `M311 145 A43 43 0 ${sweep} 0 ${ax.toFixed(1)} ${ay.toFixed(1)}`);
    const signText = work > 0.005 ? 'کار مثبت است؛ نیرو در راستای جابه‌جایی مؤلفه دارد.' : work < -0.005 ? 'کار منفی است؛ مؤلفه نیرو خلاف جهت جابه‌جایی است.' : 'کار صفر است؛ نیرو عمود بر جابه‌جایی است یا جابه‌جایی صفر است.';
    $('#workSignText').textContent = signText;
    $('#workSignText').style.color = work > 0.005 ? 'var(--green)' : work < -0.005 ? 'var(--coral)' : 'var(--muted)';
  }
  [forceRange, distanceRange, angleRange].forEach(input => input.addEventListener('input', updateWork));
  updateWork();

  // Conservative/non-conservative path comparison. The two routes connect the same endpoints.
  const pathFrictionToggle = $('#pathFrictionToggle');
  function updatePathWork() {
    const m = 2;
    const g = 9.8;
    const heightDrop = 4;
    const resistiveForce = 4; // N, simplified constant tangential resistance.
    const pathShort = 7.5;
    const pathLong = 10.5;
    const gravityWork = m * g * heightDrop; // A is above B, so gravity does positive work.
    const frictionDifference = pathFrictionToggle.checked ? resistiveForce * (pathLong - pathShort) : 0;
    $('#gravityPathWork').textContent = `+${fmt(gravityWork, 1)} J`;
    $('#frictionPathDiff').textContent = pathFrictionToggle.checked ? `مسیر بلند: −${fmt(frictionDifference, 1)} J بیشتر` : 'صفر؛ اصطکاک حذف شده است';
  }
  pathFrictionToggle.addEventListener('change', updatePathWork);
  updatePathWork();

  // Free-fall simulation and custom canvas graph.
  const dropHeightRange = $('#dropHeightRange');
  const dropMassRange = $('#dropMassRange');
  const dropGravityRange = $('#dropGravityRange');
  const energyCanvas = $('#energyChart');
  const chartCtx = energyCanvas.getContext('2d');
  let dropTime = 0;
  let dropRunning = false;
  let lastFrameTime = 0;
  let animationFrameId = null;
  let dropHasLanded = false;

  function getDropParameters() {
    return {
      height: Number(dropHeightRange.value),
      mass: Number(dropMassRange.value),
      gravity: Number(dropGravityRange.value)
    };
  }
  function getDropDuration(params = getDropParameters()) {
    return Math.sqrt((2 * params.height) / params.gravity);
  }
  function dropEnergies(time, params = getDropParameters()) {
    const duration = getDropDuration(params);
    const t = clamp(time, 0, duration);
    const y = Math.max(0, params.height - 0.5 * params.gravity * t ** 2);
    const velocity = params.gravity * t;
    const kinetic = 0.5 * params.mass * velocity ** 2;
    const potential = params.mass * params.gravity * y;
    const total = params.mass * params.gravity * params.height;
    return { y, velocity, kinetic, potential, total, duration };
  }
  function drawEnergyChart(currentTime = 0) {
    const rect = energyCanvas.getBoundingClientRect();
    const cssWidth = Math.max(320, rect.width || 800);
    const cssHeight = 240;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    energyCanvas.width = Math.round(cssWidth * dpr);
    energyCanvas.height = Math.round(cssHeight * dpr);
    chartCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const ctx = chartCtx;
    const width = cssWidth;
    const height = cssHeight;
    const left = 46, right = 17, top = 16, bottom = 32;
    const plotW = width - left - right;
    const plotH = height - top - bottom;
    const params = getDropParameters();
    const duration = getDropDuration(params);
    const maxEnergy = params.mass * params.gravity * params.height;
    const yMax = Math.max(maxEnergy * 1.12, 1);
    ctx.clearRect(0, 0, width, height);
    ctx.font = '10px Arial';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(116,151,181,.17)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = top + plotH * i / 4;
      ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(width - right, y); ctx.stroke();
      const val = yMax * (1 - i / 4);
      ctx.fillStyle = '#7892a8'; ctx.textAlign = 'right'; ctx.fillText(val.toFixed(0), left - 8, y);
    }
    for (let i = 0; i <= 4; i++) {
      const x = left + plotW * i / 4;
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, top + plotH); ctx.stroke();
      ctx.fillStyle = '#7892a8'; ctx.textAlign = 'center'; ctx.fillText((duration * i / 4).toFixed(2), x, height - 15);
    }
    ctx.fillStyle = '#8ca6bb'; ctx.textAlign = 'left'; ctx.fillText('E (J)', 6, 12);
    ctx.textAlign = 'right'; ctx.fillText('t (s)', width - 4, height - 6);
    const series = [
      { color: '#ff9d63', value: t => dropEnergies(t, params).kinetic },
      { color: '#7594FF', value: t => dropEnergies(t, params).potential },
      { color: '#B6FF00', value: () => maxEnergy }
    ];
    series.forEach(item => {
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const t = duration * i / 80;
        const x = left + plotW * (t / duration);
        const y = top + plotH * (1 - item.value(t) / yMax);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.stroke();
    });
    const markerX = left + plotW * (clamp(currentTime, 0, duration) / duration);
    ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(232,242,250,.45)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(markerX, top); ctx.lineTo(markerX, top + plotH); ctx.stroke(); ctx.setLineDash([]);
  }
  function updateDropView() {
    const params = getDropParameters();
    const values = dropEnergies(dropTime, params);
    $('#dropHeightValue').textContent = `${fmt(params.height, 0)} m`;
    $('#dropMassValue').textContent = `${fmt(params.mass, 1)} kg`;
    $('#dropGravityValue').textContent = `${fmt(params.gravity, 1)} m/s²`;
    $('#dropTime').textContent = `t = ${fmt(dropTime, 2)} s`;
    $('#dropK').textContent = `${fmt(values.kinetic, 1)} J`;
    $('#dropU').textContent = `${fmt(values.potential, 1)} J`;
    $('#dropE').textContent = `${fmt(values.total, 1)} J`;
    const ratioK = values.total > 0 ? values.kinetic / values.total : 0;
    const ratioU = values.total > 0 ? values.potential / values.total : 0;
    $('#dropKBar').style.width = `${ratioK * 100}%`;
    $('#dropUBar').style.width = `${ratioU * 100}%`;
    $('#dropEBar').style.width = '100%';
    const travel = params.height > 0 ? (params.height - values.y) / params.height : 0;
    const ballY = 42 + travel * 295;
    $('#dropBall').setAttribute('cy', String(ballY));
    const guide = $('#dropHeightGuide path:first-child');
    guide.setAttribute('d', `M73 42 V${ballY.toFixed(1)}`);
    const state = dropHasLanded ? 'برخورد با سطح مرجع' : dropRunning ? 'در حال سقوط' : dropTime > 0 ? 'شبیه‌سازی متوقف شده' : 'آماده شروع';
    $('#dropState').textContent = state;
    drawEnergyChart(dropTime);
  }
  function pauseDrop() {
    dropRunning = false;
    if (animationFrameId !== null) cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
    updateDropView();
  }
  function resetDrop() {
    pauseDrop();
    dropTime = 0;
    dropHasLanded = false;
    updateDropView();
  }
  function frameDrop(timestamp) {
    if (!dropRunning) return;
    if (!lastFrameTime) lastFrameTime = timestamp;
    const elapsed = Math.min((timestamp - lastFrameTime) / 1000, 0.05);
    lastFrameTime = timestamp;
    dropTime += elapsed;
    const duration = getDropDuration();
    if (dropTime >= duration) {
      dropTime = duration;
      dropRunning = false;
      dropHasLanded = true;
    }
    updateDropView();
    if (dropRunning) animationFrameId = requestAnimationFrame(frameDrop);
  }
  $('#dropStart').addEventListener('click', () => {
    if (dropHasLanded) resetDrop();
    if (!dropRunning) {
      dropRunning = true;
      lastFrameTime = 0;
      $('#dropState').textContent = 'در حال سقوط';
      animationFrameId = requestAnimationFrame(frameDrop);
    }
  });
  $('#dropPause').addEventListener('click', pauseDrop);
  $('#dropReset').addEventListener('click', resetDrop);
  [dropHeightRange, dropMassRange, dropGravityRange].forEach(input => input.addEventListener('input', resetDrop));
  window.addEventListener('resize', () => drawEnergyChart(dropTime));
  updateDropView();

  // Friction on a horizontal surface: W_f = -mu_k m g d, limited by available kinetic energy.
  const frictionToggle = $('#frictionToggle');
  const frictionMassRange = $('#frictionMassRange');
  const frictionSpeedRange = $('#frictionSpeedRange');
  const frictionMuRange = $('#frictionMuRange');
  const frictionDistanceRange = $('#frictionDistanceRange');
  function updateFriction() {
    const mass = Number(frictionMassRange.value);
    const speed = Number(frictionSpeedRange.value);
    const mu = Number(frictionMuRange.value);
    const requestedDistance = Number(frictionDistanceRange.value);
    const g = 9.8;
    const initialK = 0.5 * mass * speed ** 2;
    const frictionEnabled = frictionToggle.checked;
    const frictionMagnitude = frictionEnabled ? mu * mass * g : 0;
    const maxStoppingDistance = frictionMagnitude > 0 ? initialK / frictionMagnitude : Infinity;
    const actualDistance = Math.min(requestedDistance, maxStoppingDistance);
    const frictionWork = -frictionMagnitude * actualDistance;
    const finalK = Math.max(0, initialK + frictionWork);
    const internalIncrease = -frictionWork;
    const finalSpeed = Math.sqrt((2 * finalK) / mass);
    $('#frictionMassValue').textContent = `${fmt(mass, 1)} kg`;
    $('#frictionSpeedValue').textContent = `${fmt(speed, 1)} m/s`;
    $('#frictionMuValue').textContent = fmt(mu, 2);
    $('#frictionDistanceValue').textContent = `${fmt(requestedDistance, 1)} m`;
    $('#frictionKi').textContent = `${fmt(initialK)} J`;
    $('#frictionWork').textContent = `${frictionWork < 0 ? '−' : ''}${fmt(Math.abs(frictionWork))} J`;
    $('#frictionKf').textContent = `${fmt(finalK)} J`;
    $('#frictionInternal').textContent = `${fmt(internalIncrease)} J`;
    $('#frictionBlock').style.left = `${10 + (actualDistance / 10) * 72}%`;
    $('#frictionArrow').style.left = `${Math.min(83, 22 + (actualDistance / 10) * 72)}%`;
    $('#frictionArrow').style.opacity = finalK <= 0.0001 ? '.2' : '1';
    $('#frictionStatus').textContent = !frictionEnabled || mu === 0 ? `بدون اصطکاک؛ سرعت نهایی ${fmt(speed, 2)} m/s` : finalK <= 0.0001 ? `جسم پس از ${fmt(actualDistance, 2)} m متوقف می‌شود` : `اصطکاک، انرژی مکانیکی را به انرژی درونی تبدیل می‌کند`;
    const workText = $('#frictionWork');
    workText.style.color = frictionWork < 0 ? 'var(--orange)' : 'var(--green)';
    $('#frictionToggle').setAttribute('aria-label', frictionEnabled ? 'خاموش کردن اصطکاک' : 'روشن کردن اصطکاک');
  }
  [frictionToggle, frictionMassRange, frictionSpeedRange, frictionMuRange, frictionDistanceRange].forEach(input => input.addEventListener('input', updateFriction));
  updateFriction();

  // Real-world example tabs. Text stays explicit about where quantitative losses are unknown.
  const applications = {
    coaster: {
      kicker: 'تبدیل انرژی در مسیر', title: 'ترن هوایی',
      description: 'در بالاترین نقطه مسیر، انرژی پتانسیل گرانشی زیاد است. با پایین‌آمدن واگن، بخشی از آن به انرژی جنبشی تبدیل می‌شود. در ترن واقعی، اصطکاک چرخ‌ها و مقاومت هوا بخشی از انرژی مکانیکی را به انرژی درونی و صوت تبدیل می‌کنند.',
      initial: 'پتانسیل گرانشی', conversion: 'Uᵍ → K', forces: 'گرانش، نیروی عمودی، اصطکاک',
      amount: 'در حالت ایده‌آل، کاهش Uᵍ دقیقاً برابر افزایش K است؛ در نمونه واقعی، سهم اتلاف به طراحی و شرایط حرکت وابسته است و درصد ثابتی ندارد.',
      art: '<svg viewBox="0 0 520 300" role="img" aria-label="ترن هوایی"><path d="M25 240 C100 240 110 45 220 45 S345 260 470 240" fill="none" stroke="#283B60" stroke-width="12" stroke-linecap="round"/><path d="M25 240 C100 240 110 45 220 45 S345 260 470 240" fill="none" stroke="#7594FF" stroke-width="3" stroke-dasharray="5 8"/><g transform="translate(183 29)"><rect width="38" height="25" rx="6" fill="#ff9c65"/><circle cx="8" cy="27" r="5" fill="#d9e9f5"/><circle cx="30" cy="27" r="5" fill="#d9e9f5"/></g><g fill="#a9c0d4" font-size="12" font-family="Vazirmatn"><text x="22" y="267">پتانسیل گرانشی</text><text x="352" y="267">جنبشی</text></g></svg>'
    },
    pendulum: {
      kicker: 'تبادل تناوبی انرژی', title: 'آونگ ساده',
      description: 'در دو انتهای مسیر، سرعت لحظه‌ای آونگ صفر و انرژی پتانسیل بیشینه است. هنگام عبور از پایین‌ترین نقطه، انرژی جنبشی بیشینه و انرژی پتانسیل نسبت به مرجع انتخابی کمینه می‌شود. در آونگ واقعی، مقاومت هوا و اصطکاک محور دامنه نوسان را کاهش می‌دهند.',
      initial: 'پتانسیل گرانشی', conversion: 'Uᵍ ⇄ K', forces: 'گرانش، کشش نخ، مقاومت هوا',
      amount: 'در مدل ایده‌آل، انرژی مکانیکی در تمام نوسان ثابت است. در مدل واقعی، کاهش انرژی مکانیکی به انرژی درونی و صوت تبدیل می‌شود.',
      art: '<svg viewBox="0 0 520 300" role="img" aria-label="آونگ در سه وضعیت"><path d="M260 25 L125 230 M260 25 L260 250 M260 25 L395 230" stroke="#7594FF" stroke-width="3" opacity=".55"/><path d="M110 25 H410" stroke="#6a8299" stroke-width="5" stroke-linecap="round"/><circle cx="260" cy="25" r="7" fill="#d6e8f5"/><circle cx="125" cy="230" r="18" fill="#b39aff"/><circle cx="260" cy="250" r="18" fill="#B6FF00"/><circle cx="395" cy="230" r="18" fill="#b39aff"/><path d="M125 230 Q260 330 395 230" stroke="#395975" stroke-width="1.5" stroke-dasharray="5 7" fill="none"/><text x="260" y="287" text-anchor="middle" fill="#9cb3c8" font-size="12" font-family="Vazirmatn">K بیشینه در پایین‌ترین نقطه</text></svg>'
    },
    hydro: {
      kicker: 'تبدیل انرژی برای تولید برق', title: 'نیروگاه برق‌آبی',
      description: 'آب ذخیره‌شده در ارتفاع، انرژی پتانسیل گرانشی دارد. با عبور از مجرا، انرژی جنبشی آب افزایش می‌یابد و جریان آب توربین را می‌چرخاند. ژنراتور انرژی مکانیکی چرخش را به انرژی الکتریکی تبدیل می‌کند.',
      initial: 'پتانسیل گرانشی آب', conversion: 'Uᵍ → K → مکانیکی → الکتریکی', forces: 'گرانش، فشار آب، نیروهای سیال',
      amount: 'در سامانه واقعی، بخشی از انرژی به‌علت آشفتگی جریان، اصطکاک و مقاومت الکتریکی به انرژی درونی و صوت تبدیل می‌شود؛ راندمان به طراحی و شرایط بهره‌برداری وابسته است.',
      art: '<svg viewBox="0 0 520 300" role="img" aria-label="نیروگاه برق آبی"><path d="M40 38 H260 V65 H40Z" fill="#2c7398"/><path d="M260 38 V220 H290 V38Z" fill="#35536d"/><path d="M45 65 Q95 80 150 65 T260 65" stroke="#8CA8FF" stroke-width="3" fill="none"/><path d="M260 180 Q315 190 355 225 H490 V260 H260Z" fill="#1c6686" opacity=".8"/><path d="M260 180 C300 200 325 220 360 225" fill="none" stroke="#7594FF" stroke-width="9" stroke-linecap="round"/><circle cx="365" cy="206" r="35" fill="#142d45" stroke="#b39aff" stroke-width="4"/><path d="M365 172 V240 M331 206 H399 M341 182 L389 230 M389 182 L341 230" stroke="#b39aff" stroke-width="3"/><rect x="415" y="164" width="62" height="78" rx="10" fill="#183b50" stroke="#B6FF00" stroke-width="2"/><path d="M445 164 V135 M435 145 L445 135 L455 145" stroke="#B6FF00" stroke-width="3" fill="none"/><text x="445" y="258" text-anchor="middle" fill="#a5c3d4" font-size="11" font-family="Vazirmatn">ژنراتور</text></svg>'
    },
    bow: {
      kicker: 'ذخیره و آزادسازی انرژی', title: 'کمان و تیر',
      description: 'هنگام کشیدن زه، ورزشکار روی کمان کار انجام می‌دهد و در اعضای کشسان آن انرژی پتانسیل کشسانی ذخیره می‌شود. با رهاشدن زه، انرژی ذخیره‌شده به انرژی جنبشی تیر و حرکت اجزای کمان تبدیل می‌شود.',
      initial: 'پتانسیل کشسانی', conversion: 'Uₛ → K تیر', forces: 'نیروی کشسانی، مقاومت هوا',
      amount: 'انرژی ذخیره‌شده به‌طور کامل به تیر منتقل نمی‌شود؛ بخشی در ارتعاش کمان، حرکت زه، صدا و گرمایش اجزا باقی می‌ماند.',
      art: '<svg viewBox="0 0 520 300" role="img" aria-label="کمان کشیده و تیر"><path d="M170 36 Q45 150 170 264" stroke="#b39aff" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M170 36 L170 264" stroke="#d7d3f7" stroke-width="2"/><path d="M170 150 Q280 150 420 150" stroke="#d9e6f2" stroke-width="2"/><path d="M420 150 L396 139 L401 150 L396 161 Z" fill="#d9e6f2"/><path d="M170 150 Q85 150 170 36 M170 150 Q85 150 170 264" fill="none" stroke="#8e7ce0" stroke-width="1.5" opacity=".4"/><path d="M400 150 H475" stroke="#B6FF00" stroke-width="2" stroke-dasharray="5 7"/><text x="278" y="123" fill="#9eb7cc" font-size="12" text-anchor="middle" font-family="Vazirmatn">جهت حرکت تیر</text></svg>'
    }
  };
  $$('.application-tab').forEach(button => button.addEventListener('click', () => {
    const app = applications[button.dataset.app];
    if (!app) return;
    $$('.application-tab').forEach(tab => {
      const selected = tab === button;
      tab.classList.toggle('active', selected);
      tab.setAttribute('aria-selected', String(selected));
    });
    $('#applicationKicker').textContent = app.kicker;
    $('#applicationTitle').textContent = app.title;
    $('#applicationDescription').textContent = app.description;
    $('#applicationInitial').textContent = app.initial;
    $('#applicationConversion').textContent = app.conversion;
    $('#applicationForces').textContent = app.forces;
    $('#applicationAmount').textContent = app.amount;
    $('#applicationArt').innerHTML = app.art;
  }));

  // Expandable worked solutions.
  $$('[data-solution]').forEach(button => button.addEventListener('click', () => {
    const solution = document.getElementById(button.dataset.solution);
    const isOpen = solution.classList.toggle('open');
    button.setAttribute('aria-expanded', String(isOpen));
    button.querySelector('span').textContent = isOpen ? '−' : '＋';
    button.firstChild.textContent = isOpen ? 'بستن مراحل حل ' : 'مشاهده حل مرحله‌به‌مرحله ';
  }));

  // Five-question multiple-choice assessment with explanatory feedback.
  const quizQuestions = [
    {
      question: 'اگر تندی جسمی دو برابر شود و جرم ثابت بماند، انرژی جنبشی آن چه تغییری می‌کند؟',
      options: ['دو برابر می‌شود', 'چهار برابر می‌شود', 'نصف می‌شود', 'تغییری نمی‌کند'], correct: 1,
      explanation: 'زیرا K = ½mv² و انرژی جنبشی با مربع تندی متناسب است؛ (2v)² = 4v².'
    },
    {
      question: 'صفر انرژی پتانسیل گرانشی نزدیک سطح زمین را چگونه تعیین می‌کنیم؟',
      options: ['همیشه سطح دریا است', 'همیشه مرکز زمین است', 'سطح مرجع دلخواه و مشخصی انتخاب می‌کنیم', 'صفر آن قابل انتخاب نیست'], correct: 2,
      explanation: 'مقدار U به انتخاب مبدأ وابسته است؛ اختلاف انرژی پتانسیل میان دو نقطه، کمیت فیزیکی مورد استفاده است.'
    },
    {
      question: 'کدام عبارت درباره نیروی پایستار درست است؟',
      options: ['کار آن به مسیر وابسته است', 'کار آن روی مسیر بسته صفر است', 'همیشه کار مثبت انجام می‌دهد', 'همیشه باعث افزایش سرعت می‌شود'], correct: 1,
      explanation: 'در نیروی پایستار، کار به نقاط ابتدا و انتها وابسته است؛ در مسیر بسته نقطه ابتدا و انتها یکسان‌اند، پس کار خالص صفر می‌شود.'
    },
    {
      question: 'وقتی اصطکاک جنبشی باعث کاهش انرژی مکانیکی می‌شود، چه اتفاقی برای انرژی کل می‌افتد؟',
      options: ['از بین می‌رود', 'به جرم تبدیل می‌شود', 'همچنان پایسته است و بخشی به انرژی درونی تبدیل می‌شود', 'قانون پایستگی نقض می‌شود'], correct: 2,
      explanation: 'با گسترش سیستم و در نظر گرفتن انرژی درونی سطح و جسم، انرژی کل پایسته می‌ماند.'
    },
    {
      question: 'کار نیروی ثابت F در جابه‌جایی d با زاویه θ کدام است؟',
      options: ['Fd sinθ', 'F/d', 'Fd cosθ', '½Fd²'], correct: 2,
      explanation: 'کار برابر ضرب داخلی نیرو و جابه‌جایی است: W = F⃗ · d⃗ = Fd cosθ.'
    }
  ];
  let quizIndex = 0;
  let quizScore = 0;
  let quizAnswered = false;
  function renderQuiz() {
    const item = quizQuestions[quizIndex];
    $('#quizProgress').textContent = `پرسش ${quizIndex + 1} از ${quizQuestions.length}`;
    $('#quizProgressBar').style.width = `${((quizIndex + 1) / quizQuestions.length) * 100}%`;
    $('#quizQuestion').textContent = item.question;
    $('#quizFeedback').textContent = '';
    $('#quizFeedback').className = 'quiz-feedback';
    $('#quizScore').textContent = '';
    $('#quizNext').disabled = true;
    $('#quizNext').textContent = quizIndex === quizQuestions.length - 1 ? 'نمایش نتیجه نهایی' : 'پرسش بعدی ←';
    quizAnswered = false;
    const optionsContainer = $('#quizOptions');
    optionsContainer.innerHTML = '';
    const letters = ['A', 'B', 'C', 'D'];
    item.options.forEach((option, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'quiz-option';
      button.innerHTML = `<span class="option-letter">${letters[index]}</span><span></span>`;
      button.lastElementChild.textContent = option;
      button.addEventListener('click', () => answerQuiz(index));
      optionsContainer.appendChild(button);
    });
  }
  function answerQuiz(selected) {
    if (quizAnswered) return;
    quizAnswered = true;
    const item = quizQuestions[quizIndex];
    const buttons = $$('.quiz-option', $('#quizOptions'));
    buttons.forEach((button, index) => {
      button.disabled = true;
      if (index === item.correct) button.classList.add('correct');
      if (index === selected && selected !== item.correct) button.classList.add('wrong');
    });
    const correct = selected === item.correct;
    if (correct) quizScore++;
    $('#quizFeedback').textContent = `${correct ? 'درست است. ' : 'این گزینه درست نیست. '} ${item.explanation}`;
    $('#quizFeedback').classList.add(correct ? 'correct-text' : 'wrong-text');
    $('#quizScore').textContent = `امتیاز فعلی: ${quizScore} از ${quizIndex + 1}`;
    $('#quizNext').disabled = false;
  }
  $('#quizNext').addEventListener('click', () => {
    if ($('#quizNext').dataset.restart === 'true') {
      quizIndex = 0; quizScore = 0; quizAnswered = false;
      delete $('#quizNext').dataset.restart;
      renderQuiz();
      return;
    }
    if (!quizAnswered) return;
    if (quizIndex < quizQuestions.length - 1) {
      quizIndex++;
      renderQuiz();
    } else {
      const percent = (quizScore / quizQuestions.length) * 100;
      $('#quizQuestion').textContent = `نتیجه آزمون: ${quizScore} از ${quizQuestions.length}`;
      $('#quizOptions').innerHTML = '';
      $('#quizFeedback').textContent = percent === 100 ? 'عالی! همه مفاهیم را درست تشخیص دادی.' : percent >= 60 ? 'عملکرد خوبی بود. توضیحات پاسخ‌ها را یک بار دیگر مرور کن.' : 'بهتر است بخش‌های مربوط به انرژی مکانیکی و کار را دوباره مرور کنی.';
      $('#quizFeedback').className = 'quiz-feedback ' + (percent >= 60 ? 'correct-text' : 'wrong-text');
      $('#quizScore').textContent = `${Math.round(percent)}٪ پاسخ صحیح`;
      $('#quizNext').disabled = false;
      $('#quizNext').textContent = 'شروع دوباره آزمون ↻';
      $('#quizNext').dataset.restart = 'true';
    }
  });
  renderQuiz();

  // Presentation mode: opening hero + eleven teaching sections; sources stay outside the slide sequence.
  const slides = ['home', 'concept', 'kinetic', 'potential', 'spring', 'work', 'forces', 'conservation', 'friction', 'applications', 'problems', 'summary']
    .map(id => document.getElementById(id)).filter(Boolean);
  let slideIndex = 0;
  const presentationHud = $('#presentationHud');
  const presentationBtn = $('#presentationBtn');
  function setSlide(index) {
    slideIndex = clamp(index, 0, slides.length - 1);
    slides.forEach((slide, i) => slide.classList.toggle('active-slide', i === slideIndex));
    $('#presentationSection').textContent = `${String(slideIndex + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
    slides[slideIndex].scrollTop = 0;
    window.scrollTo(0, 0);
  }
  async function enterPresentation() {
    document.body.classList.add('presentation-mode');
    presentationHud.setAttribute('aria-hidden', 'false');
    setSlide(0);
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch (error) {
      // Fullscreen permission can be blocked by the browser; the in-page presentation remains usable.
      console.info('Fullscreen unavailable; using in-page presentation mode.', error);
    }
  }
  async function exitPresentation() {
    document.body.classList.remove('presentation-mode');
    document.body.classList.remove('animations-paused');
    $('#animationToggle').textContent = 'Ⅱ';
    $('#animationToggle').setAttribute('aria-label', 'توقف انیمیشن‌ها');
    presentationHud.setAttribute('aria-hidden', 'true');
    slides.forEach(slide => slide.classList.remove('active-slide'));
    if (document.fullscreenElement && document.exitFullscreen) {
      try { await document.exitFullscreen(); } catch (error) { console.info('Could not exit fullscreen.', error); }
    }
  }
  presentationBtn.addEventListener('click', enterPresentation);
  $('#presentationPrev').addEventListener('click', () => setSlide(slideIndex - 1));
  $('#presentationNext').addEventListener('click', () => setSlide(slideIndex + 1));
  $('#presentationExit').addEventListener('click', exitPresentation);
  $('#animationToggle').addEventListener('click', () => {
    const paused = document.body.classList.toggle('animations-paused');
    $('#animationToggle').textContent = paused ? '▶' : 'Ⅱ';
    $('#animationToggle').setAttribute('aria-label', paused ? 'ادامه انیمیشن‌ها' : 'توقف انیمیشن‌ها');
  });
  document.addEventListener('keydown', event => {
    if (!document.body.classList.contains('presentation-mode')) return;
    if (event.key === 'ArrowRight' || event.key === 'PageUp') { event.preventDefault(); setSlide(slideIndex - 1); }
    if (event.key === 'ArrowLeft' || event.key === 'PageDown' || event.key === ' ') { event.preventDefault(); setSlide(slideIndex + 1); }
    if (event.key === 'Escape') { event.preventDefault(); exitPresentation(); }
  });
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && document.body.classList.contains('presentation-mode')) {
      // User may leave fullscreen through the browser's own shortcut; keep the in-page mode active.
    }
  });
})();
