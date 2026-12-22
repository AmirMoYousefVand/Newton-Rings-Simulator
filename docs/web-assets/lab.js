import { projects, ranges, selectors, lamps, labels, owner } from './experiments.js';
import { lessons } from './lessons.js';
import * as physics from './optics.js';
import { benchDefinitions, equationTeX, youngBench, spectroBench, goniometerCenter, opticalReadouts } from './advanced-bench.js';

const kind = document.body.dataset.experiment;
const spec = projects[kind];
const state = { ...spec.defaults };
const url = new URL(location.href);
let language = url.searchParams.get('lang') === 'en' ? 'en' : 'fa';
let active = spec.original && url.searchParams.get('view') === 'classic' ? 'classic' : 'bench';
let viewFrame = 0;
let wave = false;
let phase = 0;
let particles = [];
let readings = [];
let message = '';
let waveOffset = 0;
let mathQueue = Promise.resolve();
const isFilm = kind === 'rings' || kind === 'wedge';
const advanced = Boolean(benchDefinitions[kind]);
const unitPos = kind === 'spectro' ? '°' : 'mm';
const readSpec = kind === 'spectro' ? [-90, 90, 1 / 60, '°'] : kind === 'young' ? [-18, 18, .01, 'mm'] : [-22, 22, .01, 'mm'];
const icons = {
  waves: 'M2 13c4-10 6-10 10 0s6 10 10 0M2 8c4-8 6-8 10 0s6 8 10 0',
  spectrum: 'M3 20V4m5 16V8m5 12V5m5 15v-8m4 8V6',
  rings: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m0 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10m0 5h.1',
  wedge: 'M3 19h18M4 16l16-7m-3 8v-5',
  bench: 'M3 5h18M3 12h18M3 19h18M8 3v4m8 3v4m-5 3v4',
  apparatus: 'M4 19h16M8 18l7-8m-3-7 7 6-4 4-7-6zm-6 9h5',
  data: 'M5 3h14v18H5zm3 5h8m-8 4h8m-8 4h8',
  analysis: 'M3 3v18h18M7 16l5-6 3 2 5-7',
  theory: 'M3 5c4-2 6-2 9 0 3-2 5-2 9 0v15c-4-2-6-2-9 0-3-2-5-2-9 0zm9 0v15',
};
const picked = (pair) => pair[language === 'en' ? 0 : 1];
const tr = (key) => picked(labels[key]);
const $ = (id) => document.getElementById(id);
const repo = (project) => `https://github.com/${owner}/${project.slug}`;
const release = (project) => `${repo(project)}/releases/tag/v${project.version}`;
const site = (project) => location.pathname.startsWith('/' + spec.slug + '/')
  ? `../${project.slug}/?lang=${language}`
  : `https://${owner.toLowerCase()}.github.io/${project.slug}/?lang=${language}`;
const catalogLink = () => location.hostname.endsWith('.github.io') ? repo(projects.cfu) : site(projects.cfu);
const fmt = (value, digits = 3) => Number.isFinite(value)
  ? new Intl.NumberFormat('en-US', { maximumFractionDigits: digits, useGrouping: false }).format(Math.abs(value)<.5*10**-digits?0:value)
  : '—';
const quantity = (value, unit = '', digits = 3) => `<bdi dir="ltr">${fmt(value, digits)}${unit ? ' ' + unit : ''}</bdi>`;
const icon = (key) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[key]}"></path></svg>`;
const button = (key, action = key, extra = '') => `<button type="button" data-action="${action}" ${extra}>${tr(key)}</button>`;
const actionLink = (key, href, extra = '') => `<a class="button ${extra}" href="${href}">${tr(key)}</a>`;
const metric = (key, value, unit, digits) => `<div class="metric"><span>${tr(key)}</span>${quantity(value, unit, digits)}</div>`;
const instrumentAngle = () => state.read + (state.clamp === 'on' ? state.fine : 0);

function equations() {
  if (!equationTeX[kind]) return `<div class="equation">${spec.formula}</div>`;
  return equationTeX[kind].map(tex => `<div class="equation" data-math dir="ltr">\\[${tex}\\]</div>`).join('');
}

function mathOnVisibleTab() {
  const elements = [...document.querySelectorAll(`#panel-${active} [data-math]:not(:has(mjx-container))`)];
  if (!elements.length) return;
  const render = () => {
    const math = window.MathJax;
    mathQueue=mathQueue.then(()=>math.startup.promise).then(() => {
      const connected = elements.filter(el => el.isConnected && !el.querySelector('mjx-container'));
      if (connected.length) return math.typesetPromise(connected);
    }).catch(error => console.error('MathJax:', error));
  };
  if (window.MathJax?.startup?.promise) render();
  else $('mathjax')?.addEventListener('load', render, {once:true});
}

function localize() {
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'fa' ? 'rtl' : 'ltr';
  document.title = picked(spec.title);
  document.querySelector('meta[name=description]').content = picked(spec.summary);
}

function shell() {
  window.MathJax?.typesetClear?.([...document.querySelectorAll('[data-math]')]);
  localize();
  const alternate = kind === 'young' ? actionLink('presentation', `presentation.html?lang=${language}`) : '';
  document.body.innerHTML = `
    <header class="top"><div class="wrap top-inner">
      <div class="identity"><img src="web-assets/identity.ico" alt="">
        <a href="${kind === 'cfu' ? './' : catalogLink()}">${tr('catalog')}</a>
      </div>
      <div class="actions">
        <button type="button" id="language" data-action="language" lang="${language === 'fa' ? 'en' : 'fa'}">${language === 'fa' ? 'English' : 'فارسی'}</button>
        ${actionLink('windows', release(spec))}${alternate}
      </div>
    </div></header>
    <main class="wrap">
      <div class="hero"><h1>${picked(spec.title)}</h1><p>${picked(spec.summary)}</p></div>
      ${kind === 'cfu' ? catalog() : lab()}
      <footer class="footer"><span>CFU Virtual Physics Laboratory</span><a href="${repo(spec)}">${tr('repository')}</a></footer>
    </main>`;
  if (kind === 'cfu') return;
  bindControls();
  updateReadout();
  openClassicFrame();
  mathOnVisibleTab();
  requestDraw();
}

function catalog() {
  const patterns = {
    young: '<path d="M56 59h210m-190 0v-13m20 13v-25m20 25V24m20 35V12m20 47V6m20 53V12m20 47V24m20 35V34m20 25V46" stroke="#7eeafa" stroke-width="4"/>',
    spectro: '<path d="M62 6v64" stroke="#a286ff"/><path d="M100 6v64" stroke="#62aefe"/><path d="M177 6v64" stroke="#8efa75"/><path d="M210 6v64m5-64v64" stroke="#fbe371"/><path d="M268 6v64" stroke="#fd9564"/>',
    rings: [8,16,24,31,38].map(r => `<circle cx="160" cy="40" r="${r}" stroke="#74f1d1" fill="none"/>`).join(''),
    wedge: '<path d="M60 10h200M60 25h200m-200 15h200m-200 15h200m-200 15h200" stroke="#76e9ee" fill="none"/>',
  };
  return `<div class="catalog">${Object.entries(projects).filter(([key]) => key !== 'cfu').map(([key,p]) => `
    <article class="surface experiment"><div class="visual"><svg aria-hidden="true" viewBox="0 0 320 80" stroke-width="2">${patterns[key]}</svg></div>
      <h2>${picked(p.title)}</h2><p class="muted">${picked(p.summary)}</p>
      <div class="actions">${actionLink('launch', site(p), 'primary')}${actionLink('repository', repo(p))}</div>
    </article>`).join('')}</div>`;
}

function control(key, suffix = '') {
  if (selectors[key]) {
    const choices = key !== 'lamp' ? Object.keys(selectors[key])
      : kind === 'spectro' ? ['sodium', 'mercury', 'hydrogen', 'helium', 'white'] : ['sodium', 'red', 'green', 'white', 'custom'];
    return `<label class="control" for="${key}${suffix}"><span>${tr(key)}</span><select id="${key}${suffix}" data-key="${key}">
      ${choices.map(value => `<option value="${value}" ${String(state[key]) === value ? 'selected' : ''}>${picked(selectors[key][value])}</option>`).join('')}
    </select></label>`;
  }
  const [min, max, step, unit] = key === 'read' ? readSpec : ranges[key];
  const title = key === 'read' ? tr('move') : tr(key);
  const id = (key === 'read' ? 'move' : key) + suffix;
  const bounds = `min="${min}" max="${max}" step="${step}" value="${state[key]}" data-key="${key}"`;
  const unitLabel = language === 'fa' && unit === 'lines/mm' ? 'خط بر میلی‌متر' : unit;
  return `<div class="control"><label for="${id}">${title}${unit ? ' · <bdi>' + unitLabel + '</bdi>' : ''}</label>
    <div class="slider-row"><input type="range" id="${id}-slider" aria-label="${title}" ${bounds}>
      <input type="number" inputmode="decimal" id="${id}" ${bounds}></div></div>`;
}

function visual(id, key, css = '') {
  return `<div class="visual"><canvas id="${id}" class="${css}" role="img" aria-label="${tr(key)}"></canvas></div>`;
}

function lab() {
  const tabs = [['bench', 'bench'], ['apparatus', 'apparatus'], ['data', 'data'], ['analysis', 'analysis'], ['theory', 'theory']];
  if (spec.original) tabs.push(['classic', 'theory']);
  const viewing = kind === 'young' ? 'detector' : 'eyepiece';
  const panels = {
    bench: `<div class="workspace">
      <aside class="surface"><h2>${tr('controls')}</h2><div class="controls">${spec.controls.map(control).join('')}</div>
        <div class="section-actions">${button('reset')}</div></aside>
      <div class="stack">
        <div class="views"><section class="surface"><h2>${tr(viewing)}</h2>${visual('scene',viewing,'eyepiece')}
          <div class="section-actions">${button('full')}${kind==='young' ? button('sample') + button('clearHits') : ''}</div>
        </section><section class="surface"><h2>${tr('profile')}</h2>${visual('profile','profile')}
          <p class="mini muted" dir="ltr">${kind === 'spectro' ? 'θ (°)' : 'x (mm)'} · I/I₀</p>
          <div id="metrics" class="metrics mini"></div></section></div>
        <div class="surface"><h2>${tr('readout')}</h2><div class="controls">${control('read')}</div>
          ${kind !== 'young' ? visual('vernier','vernier') : ''}
          <div class="section-actions">${button('stepBack')}${button('stepNext')}${kind === 'spectro' ? button('alignLine') : ''}</div>
          <p class="muted mini">${tr('scopeHint')}</p></div>
      </div></div>`,
    apparatus: `<div class="stack"><section class="surface"><h2>${tr('apparatus')}</h2><div class="visual" id="diagram"></div>
      ${advanced ? `<p class="mini muted">${tr('schematicScale')}</p><div id="bench-observations" class="metrics mini"></div>
        <div class="section-actions">${kind === 'young' ? button(wave?'pauseWave':'liveWave','wave') : button('zero')+button('alignLine')}</div>` : ''}
      <p class="mini muted">${tr('dragHint')}</p></section>
      ${advanced ? `<section class="surface"><h2>${tr('benchGlance')}</h2><div class="controls apparatus-controls">
        ${(kind === 'young' ? ['preBarrier','slab','slabArm','read'] : ['clamp','fine','pitch','roll','optic']).map(key=>control(key,'-apparatus')).join('')}
      </div></section>` : ''}
      ${isFilm ? `<section class="surface"><h2>${tr('wave')}</h2>${visual('wave','wave')}<div class="section-actions">${button(wave ? 'pauseWave' : 'liveWave','wave')}</div></section>` : ''}</div>`,
    data: `<div class="data-layout"><section class="surface"><h2>${tr('readout')}</h2><div id="sample-reading"></div>
      <div class="controls">${isFilm ? control('order') : ''}${kind === 'rings' ? control('side') : ''}</div>
      <div class="section-actions">${isFilm ? button('snap') : kind === 'spectro' ? button('alignLine') : ''}${button('stepBack')}${button('stepNext')}${button('record','record','class="primary"')}</div>
      <p id="message" class="status" role="status"></p><p class="muted mini">${tr('newRun')}</p></section>
      <section class="surface"><h2>${tr('data')}</h2><div class="data-zone" id="table"></div><div class="section-actions">
      ${isFilm ? button('example') : ''}${button('clear')}${button('export')}</div></section></div>`,
    analysis: `<div class="data-layout"><section class="surface"><h2>${tr(isFilm ? 'fit' : 'model')}</h2>
      ${equations()}${isFilm ? visual('fit','fit') : ''}
      <div id="results" class="fit-details mini"></div></section>
      <section class="surface"><h2>${tr(isFilm ? 'pairAnalysis' : 'exercise')}</h2>
      ${isFilm ? control('step') + '<div id="paired" class="mini"></div>' : exercise()}</section></div>`,
    theory: `<section class="surface"><h2>${tr('exercise')}</h2>${exercise()}${equations()}</section>
      <div class="lessons mini">${(lessons[kind] || []).map(([en,fa,enBody,faBody]) =>
        `<article class="surface"><h3>${picked([en,fa])}</h3><p class="muted">${picked([enBody,faBody])}</p></article>`).join('')}</div>`,
  };
  if (spec.original) panels.classic = `<section class="surface classic-panel">
    <div class="classic-header"><div><h2>${tr('original')}</h2><p class="muted">${tr('classicCaption')}</p></div>
      ${actionLink('classicStandalone',spec.original)}</div>
    <iframe class="classic-frame" id="classic-frame" title="${tr('original')}" data-src="${spec.original}" allowfullscreen></iframe>
  </section>`;
  return `<div class="tabs" role="tablist" aria-label="${tr('bench')}">${tabs.map(([name,symbol]) => `
    <button class="tab" type="button" role="tab" id="tab-${name}" aria-selected="${active === name}" aria-controls="panel-${name}"
      tabindex="${active === name ? '0' : '-1'}" data-tab="${name}">${icon(symbol)}${tr(name)}</button>`).join('')}</div>
    ${Object.entries(panels).map(([name,markup]) =>
      `<div role="tabpanel" id="panel-${name}" aria-labelledby="tab-${name}" ${name !== active ? 'hidden' : ''}>${markup}</div>`).join('')}
    <dialog id="enlarged"><h2>${tr(viewing)}</h2>${visual('enlargedScene',viewing,'eyepiece')}
      <div class="section-actions">${button('stepBack')}${button('stepNext')}${button('close')}</div></dialog>`;
}

function exercise() {
  return `<ol class="muted">${spec.steps.map(step => `<li>${picked(step)}</li>`).join('')}</ol>`;
}

let observer;
function bindControls() {
  observer?.disconnect();
  observer = new ResizeObserver(requestDraw);
  document.querySelectorAll('canvas').forEach(el => observer.observe(el));
  document.querySelectorAll('input,select').forEach(el => {
    const change = () => {
      if (el.value !== '' && (el.type !== 'number' || el.validity.badInput === false)) {
        update(el.dataset.key, el.type === 'number' || el.type === 'range' || el.dataset.key === 'defect' ? Number(el.value) : el.value, el);
      }
    };
    el.addEventListener('input', change);
    el.addEventListener('change', () => {change(); el.value = state[el.dataset.key];});
  });
  drawDiagram();
}

function update(key, value, origin) {
  if (kind==='spectro' && key==='read' && state.clamp==='on') {
    if (origin) origin.value=state.read;
    return;
  }
  const bounds = key === 'read' ? readSpec : ranges[key];
  const oldValue = state[key];
  state[key] = bounds ? physics.clamp(value, bounds[0], bounds[1]) : value;
  if (kind==='spectro' && key==='clamp' && state.clamp==='off' && oldValue==='on') {
    state.read=physics.clamp(state.read+state.fine,readSpec[0],readSpec[1]);
    state.fine=0;
  }
  if (kind==='spectro' && key==='optic' && oldValue!==value) {
    state.incidence=value==='prism'?50:0;
  }
  if (isFilm && key === 'lamp' && ['sodium','green','red'].includes(value)) {
    state.wavelength = { sodium: 589.3, green: 532, red: 632.8 }[value];
  } else if (isFilm && key === 'wavelength') {
    state.lamp = 'custom';
  }
  for (const name of [key, ...(key === 'wavelength' ? ['lamp'] : key === 'lamp' ? ['wavelength'] : []),
    ...(key==='clamp'?['read','fine']:key==='optic'?['incidence']:[])]) {
    document.querySelectorAll(`[data-key="${name}"]`).forEach(el => {
      if (el !== origin && state[name] !== undefined) el.value = state[name];
    });
  }
  updateReadout();
  requestDraw();
}

function selectTab(name, focus = false) {
  active = name;
  if(spec.original){
    if(name==='classic')url.searchParams.set('view','classic');
    else url.searchParams.delete('view');
    if (url.href!==location.href) history.replaceState(null,'',url);
  }
  document.querySelectorAll('[role=tab]').forEach(el => {
    const selected = el.dataset.tab === name;
    el.tabIndex = selected ? 0 : -1;
    el.setAttribute('aria-selected', String(selected));
    $(el.getAttribute('aria-controls')).hidden = !selected;
    if (selected && focus) el.focus();
  });
  openClassicFrame();
  mathOnVisibleTab();
  requestDraw();
}

function openClassicFrame() {
  const frame = $('classic-frame');
  if(active==='classic' && frame && !frame.hasAttribute('src')) frame.src=frame.dataset.src;
}

function displayMessage(key) {
  message = key;
  $('message').textContent = message ? tr(message) : '';
}

function roundedRead() {
  if (kind === 'spectro') return Math.round(instrumentAngle() * 60) / 60;
  return Math.round(state.read * 100) / 100;
}

function opticalSignature() {
  return JSON.stringify(spec.controls.filter(key => key !== 'zoom' && key !== 'focus').map(key => state[key]));
}

function allLines() {
  const source = lamps[state.lamp];
  return source.flatMap(([wl, intensity]) => {
    const orders = state.optic === 'prism' ? [1] : [-3,-2,-1,0,1,2,3];
    return orders.map(order => ({
      wl, order,
      angle: state.optic === 'prism' ? physics.prismAngle(wl, state.apex, state.incidence, state.material)
        : physics.gratingAngle(wl, order, state.density, state.incidence),
      intensity: intensity * (state.optic === 'prism' ? 1 : physics.gratingIntensity(order,state.opening)),
    }));
  }).filter(item => item.angle !== null && item.intensity > 1e-7);
}

function nearestLine() {
  const lines = allLines().filter(item => item.order !== 0);
  return lines.reduce((nearest, line) => !nearest || Math.abs(line.angle-instrumentAngle()) < Math.abs(nearest.angle-instrumentAngle()) ? line : nearest, null);
}

function snap() {
  const target = physics.darkPosition(kind, state.order, state.side === 'left' ? -1 : 1, state);
  if (target === null || target < readSpec[0] || target > readSpec[1]) displayMessage('missing');
  else { update('read', target); displayMessage(''); }
}

function capture() {
  const line = kind === 'spectro' ? nearestLine() : null;
  const row = {
    order: isFilm ? state.order : line?.order ?? null, side: kind === 'rings' ? state.side : '',
    position: roundedRead(), signature: opticalSignature(),
    value: line && state.optic === 'grating' && Math.abs(line.angle - instrumentAngle()) < 2
      ? 1e6 * (Math.sin(roundedRead() * Math.PI / 180) - Math.sin(state.incidence * Math.PI / 180)) / (line.order * state.density) : null,
  };
  const index = !isFilm ? -1 : readings.findIndex(r => r.order === row.order && r.side === row.side && r.signature === row.signature);
  if (index === -1) readings.push(row);
  else readings[index] = row;
  displayMessage('recorded');
  updateReadout();
  requestDraw();
}

function practice() {
  const example = [];
  const signature = opticalSignature();
  for (let order = 1; order <= 20; order++) {
    const sides = kind === 'rings' ? ['left','right'] : [''];
    const samples = sides.map(side => ({
      order, side, value:null, signature,
      position: physics.darkPosition(kind, order, side === 'left' ? -1 : 1, state),
    }));
    if (samples.every(row => row.position !== null && Math.abs(row.position) <= 22)) {
      example.push(...samples.map(row => ({ ...row, position: Math.round(row.position * 100) / 100 })));
    }
  }
  readings = example;
  displayMessage(example.length ? 'recorded' : 'missing');
  updateReadout();
  requestDraw();
}

function points() {
  if (!isFilm || new Set(readings.map(r => r.signature)).size > 1) return [];
  if (kind === 'wedge') return readings.map(r => [r.order,r.position]).sort((a,b) => a[0]-b[0]);
  return readings.filter(r => r.side === 'left').flatMap(left => {
    const right = readings.find(r => r.order === left.order && r.side === 'right');
    return right && right.position >= left.position ? [[left.order,(right.position-left.position)**2]] : [];
  }).sort((a,b) => a[0]-b[0]);
}

function download() {
  const csv = ['order,side,position_' + (kind === 'spectro' ? 'degrees,inferred_nm' : 'mm'),
    ...readings.map(r => [r.order ?? '', r.side, r.position, ...(kind === 'spectro' ? [r.value ?? ''] : [])].join(','))].join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], {type:'text/csv;charset=utf-8'}));
  link.download = kind + '-measurements.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function estimates(slope) {
  const p = readings.length ? Object.assign({},state,Object.fromEntries(
    spec.controls.filter(k=>k!=='zoom'&&k!=='focus').map((k,i)=>[k,JSON.parse(readings[0].signature)[i]]))) : state;
  const wavelength = physics.referenceWavelength(p);
  return kind === 'rings' ? [slope*p.index/(.004*wavelength), slope*p.index/(.004*p.radius)]
    : slope > 0 ? [.001*wavelength*p.length/(2*p.index*slope), 2000*p.index*p.spacer*slope/p.length] : [NaN,NaN];
}

function updateReadout() {
  if (!$('metrics')) return;
  const primary = kind === 'young' ? metric('spacing',physics.youngSpacing(state),'mm') + metric('hits',particles.length,'')
    : kind === 'spectro' ? metric('resolving',state.optic === 'grating' ? state.density*state.beam : NaN,'',0)
    : kind === 'rings' ? metric('window',8/state.zoom,'mm')
    : metric('spacing',physics.wedgeSpacing(state),'mm') + metric('angle',Math.atan(state.spacer*.001/state.length)*180/Math.PI,'°',4);
  $('metrics').innerHTML = primary + metric('readout',roundedRead(),unitPos,3);
  if (advanced) {
    const rows = opticalReadouts(kind,state,instrumentAngle());
    if (kind==='spectro') {
      rows.push(['spectralAngle',nearestLine()?.angle,'°']);
      document.querySelectorAll('[data-key="read"],[data-key="fine"]').forEach(el=>{
        el.disabled=el.dataset.key==='read'?state.clamp==='on':state.clamp!=='on';
      });
    }
    $('bench-observations').innerHTML=rows.map(([key,value,unit])=>{
      const displayed=key==='V₁'||key==='V₂'
        ? `<bdi dir="ltr">${Math.floor(value/60)}° ${String(value%60).padStart(2,'0')}′</bdi>`
        : quantity(value,unit,4);
      return `<div class="metric"><span>${labels[key] ? tr(key) : '<bdi>'+key+'</bdi>'}</span>${displayed}</div>`;
    }).join('');
  }
  $('sample-reading').innerHTML = `<div class="metrics">${metric('position',roundedRead(),unitPos,4)}${metric('precision',kind==='spectro'?1: .01,kind==='spectro'?'′':'mm',2)}</div>`;
  const headers = ['id', ...(isFilm || kind==='spectro'?['order']:[]), ...(kind==='rings'?['side']:[]), 'position', ...(kind==='spectro'?['inferred']:[])];
  $('table').innerHTML = readings.length ? `
    <table><thead><tr>${headers.map(key=>`<th scope="col">${tr(key)}</th>`).join('')}</tr></thead><tbody>
    ${readings.map((row,i)=>`<tr><td>${quantity(i+1)}</td>
      ${isFilm||kind==='spectro'?`<td>${quantity(row.order)}</td>`:''}
      ${kind==='rings'?`<td>${picked(selectors.side[row.side])}</td>`:''}
      <td>${quantity(row.position,unitPos,4)}</td>${kind==='spectro'?`<td>${quantity(row.value,'nm',2)}</td>`:''}</tr>`).join('')}
    </tbody></table>` : `<p class="muted">${tr('noRows')}</p>`;
  document.querySelector('[data-action=export]').disabled = !readings.length;
  $('message').textContent = message ? tr(message) : '';
  const data = points(), fit = physics.linearFit(data);
  if (isFilm) {
    const mixed = new Set(readings.map(r=>r.signature)).size > 1;
    if (fit) {
      const [geometry, waveLength] = estimates(fit.slope);
      $('results').innerHTML = `<div class="metrics">${metric('slope',fit.slope,kind==='rings'?'mm²':'mm')}${metric('offset',fit.offset,kind==='rings'?'mm²':'mm')}
        ${metric(kind==='rings'?'radius':'spacer',geometry,kind==='rings'?'m':'µm')}${metric('inferred',waveLength,'nm')}
        <div class="metric"><span>R²</span>${quantity(fit.r2,'',5)}</div></div>`;
    } else $('results').textContent = tr(mixed ? 'differentRun' : 'fitRequired');
    const pairs = data.flatMap(([order,value]) => {
      const second = data.find(([n]) => n === order + state.step);
      return second ? [[order,second[0],(second[1]-value)/state.step]] : [];
    });
    $('paired').innerHTML = pairs.length ? `<div class="data-zone"><table><thead><tr><th>m₁</th><th>m₂</th><th>${tr('slope')}</th></tr></thead>
      <tbody>${pairs.map(pair=>`<tr>${pair.map(x=>`<td>${quantity(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
      : `<p class="muted">${tr('pairRequired')}</p>`;
  } else $('results').innerHTML = primary;
}

function addParticles() {
  for (let i=0;i<240 && particles.length<12000;i++) {
    for (let tries=0;tries<150;tries++) {
      const x = Math.random()*36 - 18;
      if (Math.random() < physics.youngIntensity(x,state)) {
        particles.push([x,Math.random()]);
        break;
      }
    }
  }
  updateReadout();
  requestDraw();
}

const actions = {
  language() {
    language = language === 'en' ? 'fa' : 'en';
    url.searchParams.set('lang',language);
    history.replaceState(null,'',url);
    shell();
    $('language').focus();
  },
  reset() { Object.assign(state,spec.defaults); particles=[]; readings=[]; message=''; shell(); },
  full() { $('enlarged').showModal();requestDraw(); },
  close() { $('enlarged').close(); },
  stepBack() { state.clamp==='on'?update('fine',state.fine-readSpec[2]):update('read',roundedRead()-readSpec[2]); },
  stepNext() { state.clamp==='on'?update('fine',state.fine+readSpec[2]):update('read',roundedRead()+readSpec[2]); },
  snap, record:capture, example:practice, export:download,
  clear() {readings=[];displayMessage('');updateReadout();requestDraw();},
  sample:addParticles,
  clearHits() {particles=[];updateReadout();requestDraw();},
  alignLine() {
    const line=nearestLine();
    if (line) aimTelescope(line.angle);
    displayMessage(line ? '' : 'missing');
  },
  zero() { aimTelescope(state.optic==='prism'?0:state.incidence); },
  wave(event) {
    wave=!wave;
    event.textContent=tr(wave?'pauseWave':'liveWave');
    requestDraw();
  },
};

function aimTelescope(angle) {
  if (state.clamp==='on') update('fine',angle-state.read);
  else update('read',angle);
}

document.addEventListener('click', event => {
  const tab = event.target.closest('[data-tab]');
  const action = event.target.closest('[data-action]');
  if (tab) selectTab(tab.dataset.tab);
  if (action) actions[action.dataset.action](action);
});
document.addEventListener('keydown', event => {
  if (event.target.getAttribute('role') !== 'tab') return;
  const tabs = [...document.querySelectorAll('[role=tab]')];
  const index = tabs.indexOf(event.target);
  const dir = language === 'fa' ? -1 : 1;
  const dest = { ArrowLeft:index-dir, ArrowRight:index+dir, Home:0, End:tabs.length-1 }[event.key];
  if (dest === undefined) return;
  event.preventDefault();
  selectTab(tabs[(dest+tabs.length)%tabs.length].dataset.tab,true);
});

function canvas(id, square = false) {
  const element = $(id);
  if (!element || !element.clientWidth || !element.clientHeight) return null;
  const ratio = Math.min(devicePixelRatio || 1,2);
  const w = square ? 420 : Math.round(element.clientWidth * ratio);
  const h = square ? Math.round(w * element.clientHeight / element.clientWidth) : Math.round(element.clientHeight * ratio);
  if (element.width !== w || element.height !== h) { element.width=w; element.height=h; }
  const ctx = element.getContext('2d');
  ctx.fillStyle='#081321';ctx.fillRect(0,0,w,h);
  return {ctx,w,h};
}

function scene(id) {
  const c = canvas(id,true);
  if (!c) return;
  const { ctx,w,h } = c;
  if (kind === 'spectro') {
    const pixelsPerDegree = w/7;
    const {drift,slant} = physics.tableOffsets(instrumentAngle(),state.pitch,state.roll);
    ctx.globalCompositeOperation='screen';
    ctx.save();
    ctx.translate(w/2,h/2 + drift*h*.12);
    ctx.rotate(slant*Math.PI/180);
    ctx.translate(-w/2,-h/2);
    for (const line of allLines()) {
      const x=w/2+(line.angle-instrumentAngle())*pixelsPerDegree;
      const half = 1.1 + state.aperture*24 + (1-state.focus)*6;
      if (x < -half * 3 || x > w + half * 3) continue;
      const gradient=ctx.createLinearGradient(x-half*3,0,x+half*3,0);
      const rgb= line.order === 0 ? [222,238,243] : physics.color(line.wl);
      gradient.addColorStop(0,`rgba(${rgb},0)`);gradient.addColorStop(.5,`rgba(${rgb},${Math.min(1,line.intensity)})`);gradient.addColorStop(1,`rgba(${rgb},0)`);
      ctx.fillStyle=gradient;ctx.fillRect(x-half*3,h*.23,half*6,h*.54);
    }
    ctx.restore();
    ctx.globalCompositeOperation='source-over';
  } else {
    const image=ctx.createImageData(w,h);
    const size=kind==='young'?36:8/state.zoom;
    const channels = isFilm && state.lamp==='white' ? [635,535,455] : [physics.referenceWavelength(state)];
    const mono=physics.color(channels[0]);
    for (let j=0;j<h;j++) {
      const y=(j-h/2)*size/w;
      for (let i=0;i<w;i++) {
        const x=(i/w-.5)*size+(isFilm?state.read:0);
        const a=(j*w+i)*4;
        if (kind==='young') {
          const v=physics.youngIntensity(x,state) * (particles.length ? .32 : 1) * (.25+.75*Math.exp(-1*((j-h/2)/(.37*h))**2));
          image.data[a]=7+mono[0]*v;image.data[a+1]=12+mono[1]*v;image.data[a+2]=22+mono[2]*v;
        } else if(channels.length>1) {
          for(let k=0;k<3;k++) image.data[a+k]=7+218*physics.filmIntensity(kind,x,y,state,channels[k]);
        } else {
          const v=physics.filmIntensity(kind,x,y,state);
          for(let k=0;k<3;k++)image.data[a+k]=8+mono[k]*v;
        }
        image.data[a+3]=255;
      }
    }
    ctx.putImageData(image,0,0);
    if (kind==='young') {
      ctx.fillStyle=`rgba(${mono},.84)`;
      for (const [x,y] of particles) ctx.fillRect((x/36+.5)*w,y*h,1.25,1.25);
    }
  }
  const cx=kind==='young'?(state.read/36+.5)*w:w/2;
  ctx.strokeStyle='#effcffae';
  ctx.beginPath();ctx.moveTo(cx,h*.07);ctx.lineTo(cx,h*.93);
  if(kind!=='young'){ctx.moveTo(w*.04,h/2);ctx.lineTo(w*.96,h/2);}
  ctx.stroke();
}

function graph(id, fn, xRange, traces = {}) {
  const c=canvas(id);
  if(!c)return;
  const {ctx,w,h}=c;
  const left=34, right=w-13, top=12,bottom=h-23;
  const [lo,hi]=xRange;
  const [ylo,yhi]=traces.yr || [0,1];
  const px=x=>left+(x-lo)/(hi-lo)*(right-left);
  const py=y=>bottom-(y-ylo)/(yhi-ylo)*(bottom-top);
  ctx.lineWidth=1;ctx.font='12px Space Grotesk, sans-serif';ctx.textAlign='center';
  for(let i=0;i<=4;i++){
    const x=lo+(hi-lo)*i/4;
    ctx.strokeStyle='#2e4860';ctx.beginPath();ctx.moveTo(px(x),top);ctx.lineTo(px(x),bottom);ctx.stroke();
    ctx.fillStyle='#b8cede';ctx.fillText(fmt(x,1),px(x),bottom+16);
  }
  ctx.textAlign='end';
  for(let i=0;i<=2;i++){
    const y=ylo+(yhi-ylo)*i/2;
    ctx.strokeStyle='#2e4860';ctx.beginPath();ctx.moveTo(left,py(y));ctx.lineTo(right,py(y));ctx.stroke();
    ctx.fillStyle='#b8cede';ctx.fillText(fmt(y,1),left-4,py(y)+6);
  }
  ctx.save();ctx.beginPath();ctx.rect(left,top,right-left,bottom-top);ctx.clip();
  const plot=(f,color)=>{
    ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();
    for(let i=0;i<=460;i++){
      const x=lo+(hi-lo)*i/460;
      ctx[i?'lineTo':'moveTo'](px(x),py(f(x)));
    }ctx.stroke();
  };
  if(fn)plot(fn,'#69e1ea');
  (traces.lines||[]).forEach(([f,color])=>plot(f,color));
  (traces.points||[]).forEach(([x,y])=>{
    ctx.fillStyle='#ffd37a';ctx.beginPath();ctx.arc(px(x),py(y),4,0,Math.PI*2);ctx.fill();
  });
  ctx.restore();
}

function vernier() {
  const c=canvas('vernier');
  if(!c)return;
  const {ctx,w,h}=c;
  const x0=w/2, mul=w/20;
  const scale=kind==='spectro'?1:2;
  const r = kind==='spectro' ? (roundedRead()+360)%360 : roundedRead();
  const minor=(r*scale)%1;
  ctx.fillStyle='#b8cede';ctx.font='13px Space Grotesk, sans-serif';ctx.textAlign='center';
  ctx.strokeStyle='#7ba5c4';ctx.beginPath();ctx.moveTo(8,h*.45);ctx.lineTo(w-8,h*.45);ctx.moveTo(8,h*.59);ctx.lineTo(w-8,h*.59);
  for(let i=-10;i<=10;i++){
    const x=x0+(i-minor)*mul;
    ctx.moveTo(x,h*.45);ctx.lineTo(x,h*(i%2===0?.30:.36));
    if(i%2===0)ctx.fillText(fmt((Math.floor(r*scale)+i)/scale,2),x,h*.22);
    ctx.moveTo(x0+i*mul*.98,h*.59);ctx.lineTo(x0+i*mul*.98,h*.72);
  }
  ctx.stroke();
  ctx.strokeStyle='#ffd37a';ctx.beginPath();ctx.moveTo(x0,h*.5);ctx.lineTo(x0,h*.76);ctx.stroke();
  ctx.fillStyle='#ffd37a';ctx.fillText(fmt(r,4)+' '+unitPos,x0,h*.91);
}

const handleDefinitions = {
  young: [['sourceOffset','lampPart',116,165,'y'],['separation','slitPart',330,165,'y'],['distance','screenPart',658,165,'x']],
  spectro: [['incidence','optic',328,170,'x'],['read','telescope',625,215,'y'],['aperture','slitPart',147,170,'y']],
  rings: [['wavelength','lampPart',108,140,'x'],['read','readPart',390,122,'x'],['gap','gap',491,270,'y']],
  wedge: [['wavelength','lampPart',112,144,'x'],['read','readPart',380,123,'x'],['spacer','spacer',591,264,'y'],['length','length',630,276,'x']],
};

function drawDiagram() {
  if (advanced) {
    createAdvancedBench();
    return;
  }
  const geometry = {
    young: '<path d="M86 164h607" stroke="#4ad8ec" stroke-width="3" stroke-dasharray="16 8"/><path d="M331 79v65m0 13v18m0 13v69M665 70v185" stroke="#acc2da" stroke-width="12" stroke-linecap="round"/><circle cx="118" cy="164" r="35" fill="#20597b"/>',
    spectro:'<circle cx="325" cy="171" r="105" fill="#15344a" stroke="#557b99" stroke-width="3"/><circle cx="325" cy="171" r="82" fill="#0b1b2c" stroke="#557b99"/><path d="M92 171h236l290 45" stroke="#6ce0f1" stroke-width="4"/><path d="M325 131l35 63h-69z" fill="#437c9b"/><path d="M575 208l103 20" stroke="#517f9d" stroke-width="22" stroke-linecap="round"/>',
    rings:'<path d="M92 142h330v101" stroke="#5be4e8" stroke-dasharray="10 7" stroke-width="3" fill="none"/><path d="M381 50h50v112h-50zm-34 177h119q-60 47-119 0" fill="#366d8d" stroke="#80bed8" stroke-width="3"/><path d="M236 271h370" stroke="#789ab9" stroke-width="12" stroke-linecap="round"/>',
    wedge:'<path d="M95 143h318v97" stroke="#65e4e9" stroke-dasharray="10 7" stroke-width="3" fill="none"/><path d="M380 52h45v106h-45z" fill="#366d8d" stroke="#80bed8" stroke-width="3"/><path d="M239 266h371m-371-9l371-47" stroke="#8db6cb" stroke-width="8" stroke-linecap="round"/><path d="M591 215v48" stroke="#f7b66d" stroke-width="12"/>',
  }[kind];
  $('diagram').innerHTML=`<svg class="diagram" viewBox="0 0 760 340" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="${tr('apparatus')}">
    <defs><pattern id="grid" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M0 0h28M0 0v28" stroke="#203a4e" opacity=".62"/></pattern></defs>
    <rect width="760" height="340" fill="url(#grid)"/>${geometry}
    ${handleDefinitions[kind].map(([key,label,x,y])=>`<g class="handle" data-handle="${key}" tabindex="0" role="slider" aria-label="${tr(label)}">
      <circle class="hit" cx="${x}" cy="${y}" r="43"/><circle class="handle-mark" cx="${x}" cy="${y}" r="11" stroke="#61e8ed" fill="#132e48" stroke-width="2"/>
      <path d="M${x-4} ${y}h8m-4-4v8" stroke="#baf9fd"/>
      <text x="${x}" y="${y + (y>235?47:39)}" text-anchor="middle">${tr(label)}</text></g>`).join('')}</svg>`;
  const svg=$('diagram').querySelector('svg');
  const toLocal=(event)=>{
    const p=new DOMPoint(event.clientX,event.clientY);
    return p.matrixTransform(svg.getScreenCTM().inverse());
  };
  for(const handle of svg.querySelectorAll('[data-handle]')){
    const [key,,x,y,axis]=handleDefinitions[kind].find(item=>item[0]===handle.dataset.handle);
    const [min,max,step]=key==='read'?readSpec:ranges[key];
    const axisLength=axis==='x'?590:240;
    let start=null, initial=0;
    handle.addEventListener('pointerdown',event=>{
      handle.focus();handle.setPointerCapture(event.pointerId);
      start=toLocal(event)[axis];initial=state[key];
    });
    handle.addEventListener('pointermove',event=>{
      if(start===null)return;
      update(key,initial+(toLocal(event)[axis]-start)*(max-min)/axisLength);
    });
    for(const event of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(event,()=>{start=null;});
    handle.addEventListener('keydown',event=>{
      const unit={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[event.key];
      if(unit===undefined)return;
      event.preventDefault();
      update(key,state[key]+unit*step*(event.shiftKey?10:1));
    });
    handle.setAttribute('aria-valuemin',min);handle.setAttribute('aria-valuemax',max);
    handle.dataset.anchor=axis==='x'?x:y;
  }
}

function requestDraw() {
  if(!viewFrame)viewFrame=requestAnimationFrame(draw);
}

function createAdvancedBench() {
  const size=kind==='young'?'760 408':'760 438';
  $('diagram').innerHTML=`<svg class="diagram detailed-bench" viewBox="0 0 ${size}" role="group" aria-label="${tr('apparatus')}">
    <defs><pattern id="breadboard" width="25" height="25" patternUnits="userSpaceOnUse">
      <circle cx="3" cy="3" r="1.15" fill="#345368"/>
    </pattern></defs><rect width="100%" height="100%" fill="url(#breadboard)"/>
    <g id="apparatus-parts"></g>
    ${benchDefinitions[kind].map(([key,label])=>`<g class="handle" data-handle="${key}" tabindex="0" role="slider" aria-label="${tr(label)}">
      <circle class="hit" r="36"/><circle class="handle-mark" r="9"/>
      <path d="M-4 0h8m-4-4v8" class="handle-cross"/>
      <title>${tr(label)}</title>
    </g>`).join('')}</svg>`;
  const svg=$('diagram').firstElementChild;
  const local=event=>new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
  for(const [key,,axis] of benchDefinitions[kind]){
    const handle=svg.querySelector(`[data-handle="${key}"]`);
    const [min,max,step]=key==='read'?readSpec:ranges[key];
    handle.setAttribute('aria-valuemin',min);
    handle.setAttribute('aria-valuemax',max);
    let start, initial;
    handle.addEventListener('pointerdown',event=>{
      if(handle.getAttribute('aria-disabled')==='true')return;
      handle.focus();start=local(event);initial=state[key];handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener('pointermove',event=>{
      if(!start)return;
      const p=local(event);
      if(axis==='angle'){
        const [x,y]=goniometerCenter;
        update(key,Math.atan2(y-p.y,p.x-x)*180/Math.PI);
      } else {
        const gain=(key==='read'&&kind==='young')?-1/7.1:(max-min)/(axis==='x'?234:204);
        update(key,initial+(p[axis]-start[axis])*gain);
      }
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture']) handle.addEventListener(type,()=>{start=null;});
    handle.addEventListener('keydown',event=>{
      if(handle.getAttribute('aria-disabled')==='true')return;
      const direction={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[event.key];
      if(!direction)return;
      event.preventDefault();update(key,state[key]+direction*step*(event.shiftKey?10:1));
    });
  }
  updateAdvancedBench();
}

function updateAdvancedBench() {
  const data=kind==='young'?youngBench(state,tr,waveOffset):spectroBench(state,tr,allLines(),instrumentAngle());
  $('apparatus-parts').innerHTML=data.markup;
  for(const handle of $('diagram').querySelectorAll('[data-handle]')){
    const key=handle.dataset.handle, point=data.points[key];
    const disabled=kind==='spectro' && ((key==='read'&&state.clamp==='on')||(key==='fine'&&state.clamp!=='on'));
    handle.style.display=point?'':'none';
    handle.tabIndex=point&&!disabled?0:-1;
    handle.setAttribute('aria-disabled',String(disabled));
    handle.setAttribute('aria-valuenow',fmt(state[key],4));
    if(point) handle.setAttribute('transform',`translate(${point.join(' ')})`);
  }
}

function draw(time) {
  viewFrame=0;
  if(active==='bench'){
    scene('scene');
    const lines=kind==='spectro'?allLines():[];
    const fn=kind==='young'?x=>physics.youngIntensity(x,state)
      : kind==='spectro'?x=>Math.min(1,lines.reduce((sum,line)=>sum+line.intensity*Math.exp(-1*((x-line.angle)/(state.aperture*7+.1))**2),0))
      : x=>physics.filmIntensity(kind,x,0,state);
    const bounds=kind==='young'?[-18,18]:kind==='spectro'?[instrumentAngle()-20,instrumentAngle()+20]:[state.read-4/state.zoom,state.read+4/state.zoom];
    graph('profile',fn,bounds);
    vernier();
  } else if(active==='apparatus'){
    if(advanced){
      if(kind==='young'&&wave) waveOffset=time/19;
      updateAdvancedBench();
      if(kind==='young'&&wave)requestDraw();
    } else {
    for(const handle of $('diagram').querySelectorAll('[data-handle]')){
      const [key,,, ,axis]=handleDefinitions[kind].find(item=>item[0]===handle.dataset.handle);
      const [min,max]=key==='read'?readSpec:ranges[key];
      const delta=physics.clamp((state[key]-spec.defaults[key])/(max-min),-.57,.57)*(axis==='x'?180:71);
      handle.setAttribute('transform',`translate(${axis==='x'?delta:0} ${axis==='y'?delta:0})`);
      handle.setAttribute('aria-valuenow',fmt(state[key],4));
    }
    if(isFilm){
      if(wave)phase=time/430;
      const relative=4*Math.PI*state.index*physics.filmThickness(kind,state.read,0,state)/physics.referenceWavelength(state)+Math.PI;
      const a=x=>Math.sin(x-phase), b=x=>Math.sin(x-phase+relative);
      graph('wave',x=>(a(x)+b(x))*.5,[0,20],{yr:[-1,1],lines:[[a,'#b08cff'],[b,'#eeb875']]});
      if(wave)requestDraw();
    }
    }
  } else if(active==='analysis'&&isFilm){
    const data=points(),fit=physics.linearFit(data),ys=data.map(p=>p[1]);
    graph('fit',fit?x=>fit.slope*x+fit.offset:null,[0,Math.max(5,...data.map(p=>p[0]))],{yr:[Math.min(-.05,...ys),Math.max(.1,...ys)*1.12],points:data});
  }
  if($('enlarged').open)scene('enlargedScene');
}

shell();
