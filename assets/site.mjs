import { matchRole } from './role-match.mjs?v=2';
import { animate } from './motion-mini.mjs';
import { setupScramble } from './scramble.mjs?v=3';

const select = selector => document.querySelector(selector);
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
const ease = [0.21, 0.76, 0.25, 1];
const active = new Set();

// Elements start in their final state, so the page remains usable without motion.
function enter(node, offset = 'translateY(14px)', delay = 0, duration = 0.45) {
  if (reduce.matches || !node?.animate) return;
  const control = animate(node, {
    opacity: [0, 1], transform: [offset, 'none'],
  }, { ease, duration, delay });
  active.add(control);
  control.finished.then(() => active.delete(control), () => active.delete(control));
}
reduce.addEventListener('change', () => {
  if (reduce.matches) for (const control of active) control.complete();
});

const menuToggle = select('#menu-toggle');
const nav = select('#site-nav');
const isSmall = matchMedia('(max-width: 740px)');
function toggleMenu(open) {
  menuToggle.setAttribute('aria-expanded', String(open));
  if (open) enter(nav, 'translateY(-6px)', 0, 0.22);
}
menuToggle.addEventListener('click', () => toggleMenu(menuToggle.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', e => {
  if (!menuToggle.contains(e.target)) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
    toggleMenu(false);
    menuToggle.focus();
  }
});
document.addEventListener('focusin', e => {
  if (!nav.contains(e.target) && !menuToggle.contains(e.target)) toggleMenu(false);
});
isSmall.addEventListener('change', () => toggleMenu(false));
menuToggle.hidden = false;

const time = select('#manila-time');
const formatter = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Manila', hour12: true,
});
function updateClock() {
  const date = new Date();
  time.dateTime = date.toISOString();
  time.textContent = formatter.format(date);
}
updateClock();
setInterval(updateClock, 15000);

// A filtered set is also the navigation order for the full-bleed artwork viewer.
const buttons = [...document.querySelectorAll('.filters button')];
const gallery = select('#gallery');
const projects = [...gallery.querySelectorAll('.project')];
const expand = select('#all-projects');
const status = select('#gallery-status');
let category = 'all';
let expanded = false;
let filtered = projects;
const initialCount = 6;

function displayProjects({ transition = false, newOnly = false } = {}) {
  filtered = projects.filter(p => category === 'all' || p.dataset.category === category);
  const available = category === 'all' && !expanded ? filtered.slice(0,initialCount) : filtered;
  projects.forEach(project => {
    const wasHidden = project.hidden;
    project.hidden = !available.includes(project);
    if (transition && !project.hidden && (!newOnly || wasHidden)) {
      const index = available.indexOf(project) - (newOnly ? initialCount : 0);
      enter(project, 'translateY(11px)', Math.min(5, index) * 0.036, 0.32);
    }
  });
  buttons.forEach(b => b.setAttribute('aria-pressed', String(b.value === category)));
  expand.hidden = category !== 'all';
  expand.setAttribute('aria-expanded', String(expanded));
  expand.querySelector('span').textContent = expanded ? 'Show fewer projects' : 'Show all ' + projects.length + ' projects';
  status.textContent = 'Showing ' + available.length + ' of ' + filtered.length + ' projects.';
}
buttons.forEach(button => button.addEventListener('click', () => {
  if (category === button.value && (category !== 'all' || expanded)) return;
  category = button.value;
  expanded = category === 'all';
  displayProjects({transition:true});
}));
expand.addEventListener('click', () => {
  expanded = !expanded;
  displayProjects({transition:true, newOnly:true});
  const next = expanded ? projects[initialCount].querySelector('a') : select('.filters button');
  next.focus({preventScroll:true});
  (expanded ? projects[initialCount] : select('#work')).scrollIntoView({block:'start'});
});
displayProjects();
select('.filters').hidden = false;

function revealAnchor() {
  const target = document.getElementById(location.hash.slice(1));
  if (!target) return;
  if (target.matches('.job')) {
    target.open = true;
  } else if (target.matches('.project')) {
    if (target.hidden) {
      category = 'all';
      expanded = true;
      displayProjects();
    }
  } else return;
  requestAnimationFrame(() => target.scrollIntoView({block:'start'}));
}
window.addEventListener('hashchange', revealAnchor);
if (location.hash) revealAnchor();

const dialog = select('#art');
const picture = select('#art-image');
let currentIndex = 0;
function preview(index, direction = 0) {
  currentIndex = (index + filtered.length) % filtered.length;
  const project = filtered[currentIndex];
  const img = project.querySelector('img');
  picture.src = img.src;
  picture.alt = img.alt;
  select('#art-title').textContent = project.querySelector('h3').textContent;
  select('#art-type').textContent = project.querySelector('.project-caption span').textContent;
  select('#art-count').textContent = [currentIndex+1,filtered.length].map(n=>String(n).padStart(2,'0')).join(' / ');
  select('#art-link').href = project.querySelector('a').href;
  if (direction) enter(picture, 'translateX(' + (direction * 18) + 'px)', 0, 0.26);
}
gallery.addEventListener('click', event => {
  const cover = event.target.closest('.project-cover');
  if (!cover || !dialog.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  preview(filtered.indexOf(cover.closest('.project')));
  dialog.showModal();
  enter(dialog, 'translateY(10px) scale(.978)', 0, 0.28);
});
select('#close-art').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
select('.pager button:first-child').addEventListener('click', () => preview(currentIndex - 1, -1));
select('.pager button:last-child').addEventListener('click', () => preview(currentIndex + 1, 1));
dialog.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') preview(currentIndex - 1, -1);
  if (e.key === 'ArrowRight') preview(currentIndex + 1, 1);
});
let touchX;
picture.addEventListener('touchstart', e => {
  touchX = e.touches.length === 1 ? e.touches[0].clientX : undefined;
}, {passive:true});
picture.addEventListener('touchend', e => {
  const delta = touchX - e.changedTouches[0].clientX;
  if (Math.abs(delta) > 48 && !e.touches.length) preview(currentIndex + Math.sign(delta), Math.sign(delta));
  touchX = undefined;
}, {passive:true});

// Keep the content present and immediately readable for reduced-motion visitors.
if (!location.hash) {
  document.querySelectorAll('[data-enter]').forEach((el, i) => {
    enter(el, el.closest('h1') ? 'translateY(65%)' : 'translateY(12px)', i * 0.052, 0.52);
  });
  enter(select('.portrait-media'), 'none', 0, 0.6);
  enter(select('.signal'), 'translateY(16px)', 0.06, 0.85);
}
const stage = select('.stage');
const wave = select('.signal');
stage.addEventListener('pointermove', e => {
  if (reduce.matches || e.pointerType !== 'mouse') return;
  const { left, top, width, height } = stage.getBoundingClientRect();
  wave.style.setProperty('--shift', ((e.clientX - left) / width - 0.5) * 30 + 'px');
  wave.style.setProperty('--lift', ((e.clientY - top) / height - 0.5) * 38 + 'px');
});
stage.addEventListener('pointerleave', () => {
  wave.style.removeProperty('--shift');
  wave.style.removeProperty('--lift');
});
if ('IntersectionObserver' in window && !reduce.matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      if (entry.target.classList.contains('metrics')) {
        [...entry.target.children].forEach((metric,i) => enter(metric, 'translateY(18px)', 0.065 * i));
      } else {
        enter(entry.target, 'translateY(16px)', 0, 0.48);
      }
    }
  }, {rootMargin:'0px 0px -12px 0px'});
  document.querySelectorAll('.section-top, .result-intro, .metrics, #about, .quote, .contact > div').forEach(el => observer.observe(el));
}
document.addEventListener('toggle', event => {
  if (event.target instanceof HTMLDetailsElement && event.target.open) {
    enter(event.target.querySelector('.job-copy,p,ul,form'), 'translateY(-4px)', 0, 0.2);
  }
}, true);

const roleControls = document.querySelector('#role-controls');
const focusButtons = [...roleControls.querySelectorAll('button[aria-pressed]')];
const searchForm = document.querySelector('#role-search-form');
const description = document.querySelector('#role-description');
const roleStatus = document.querySelector('#role-status');
const evidence = [...document.querySelectorAll('[data-topic]')];

function showEvidence(ids, matches = new Map()) {
  for (const card of evidence) {
    const id = card.dataset.topic;
    const matchNote = card.querySelector('.matched-terms');
    const terms = matches.get(id) ?? [];

    card.hidden = !ids.includes(id);
    if (!card.hidden) enter(card, 'translateY(6px)', 0, 0.23);
    matchNote.hidden = terms.length === 0;
    matchNote.textContent = terms.length ? `Matched terms · ${terms.join(', ')}` : '';
  }
}

function selectFocus(button) {
  for (const filter of focusButtons) {
    filter.setAttribute('aria-pressed', String(filter === button));
  }

  const all = button.value === 'all';
  showEvidence(all ? evidence.map((card) => card.dataset.topic) : [button.value]);
  roleStatus.textContent = all ? 'Showing all focus areas.' : `Showing ${button.textContent} experience.`;
}

for (const button of focusButtons) {
  button.addEventListener('click', () => selectFocus(button));
}

searchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const query = description.value.trim();

  if (!query) {
    description.setCustomValidity('Enter a job description or a skill.');
    description.reportValidity();
    return;
  }

  const matches = new Map(matchRole(query).map(({ id, terms }) => [id, terms]));
  for (const button of focusButtons) {
    button.setAttribute('aria-pressed', 'false');
  }
  showEvidence([...matches.keys()], matches);

  if (matches.size === 0) {
    roleStatus.textContent = 'No matching terms found. Try a skill such as Shopify or browse by focus.';
  } else {
    const areas = matches.size === 1 ? 'focus area' : 'focus areas';
    roleStatus.textContent = `${matches.size} related ${areas} found.`;
  }
});

description.addEventListener('input', () => description.setCustomValidity(''));
searchForm.addEventListener('reset', () => {
  description.setCustomValidity('');
  selectFocus(focusButtons[0]);
});
roleControls.hidden = false;

// The original single-page POST also works before JavaScript loads.
const contact = select('.contact-form');
const steps = [...contact.querySelectorAll('[data-step]')];
const back = select('#step-back');
const next = select('#step-next');
const send = select('#send');
const delivery = select('#delivery-error');
const progress = select('.progress');
const fields = [...contact.querySelectorAll('[required]')];
let step = 1;
let sending = false;
let editing = false;

function goToStep(number, moveFocus = true) {
  const direction = number > step ? 1 : -1;
  step = number;
  const current = steps[step - 1];
  for (const panel of steps) panel.hidden = panel !== current;
  back.hidden = step === 1 || step === 4;
  next.hidden = step >= 3;
  send.hidden = step !== 3;
  progress.hidden = step === 4;
  delivery.hidden = true;
  select('.contact-actions').hidden = step === 4;
  select('#step-count').textContent = `Step ${Math.min(step,3)} of 3`;
  progress.querySelectorAll('i').forEach((segment,i) => segment.classList.toggle('filled', i < step));
  next.querySelector('span').textContent = step === 1 && !editing ? 'Continue' : 'Review message';
  if (step === 3) {
    const details = new FormData(contact);
    for (const key of ['name','email','message','topic']) {
      select('#review-' + key).textContent = (details.get(key) || '').trim();
    }
  }
  if (moveFocus) {
    const title = current.querySelector('h3');
    title.focus({preventScroll: true});
    const box = contact.getBoundingClientRect();
    if (box.top < 4 || box.bottom > innerHeight - 10) {
      contact.scrollIntoView({block:'start',behavior:reduce.matches ? 'instant' : 'smooth'});
    }
    enter(current, `translateX(${direction * 10}px)`, 0, 0.25);
  }
}
function showIssue(input, text = '') {
  const label = select('#error-' + input.name);
  label.hidden = !text;
  label.textContent = text;
  for (const peer of fields.filter(f => f.name === input.name)) {
    if (text) peer.setAttribute('aria-invalid','true');
    else peer.removeAttribute('aria-invalid');
  }
}
function validate(number) {
  const errors = {
    topic: 'Choose a role, a project, or Other.',
    message: 'Add a short message so I know how I can help.',
    name: 'Enter your name.',
    email: 'Enter an email address, such as name@example.com.',
  };
  let first;
  for (const input of steps[number - 1].querySelectorAll('[required]')) {
    const invalid = !input.value.trim() || !input.validity.valid;
    showIssue(input, invalid ? errors[input.name] : '');
    if (invalid && !first) first = input;
  }
  if (first) {
    if (step !== number) goToStep(number,false);
    first.focus();
    return false;
  }
  return true;
}
function pending(value) {
  sending = value;
  contact.setAttribute('aria-busy',String(value));
  for (const b of contact.querySelectorAll('button')) b.disabled = value;
  send.querySelector('span').textContent = value ? 'Sending…' : 'Send message';
}
contact.addEventListener('input', e => {
  if (fields.includes(e.target)) showIssue(e.target);
  if (e.target.name === 'topic') {
    select('#contact-message').placeholder = {
      'A role': 'What’s the role and who would I work with?',
      'A project': 'What do you need and when do you need it?',
      'Other': 'What would you like to discuss?',
    }[e.target.value];
  }
});
back.addEventListener('click', () => {
  editing = false;
  goToStep(step - 1);
});
for (const button of contact.querySelectorAll('[data-edit]')) {
  button.addEventListener('click', () => {
    editing = true;
    goToStep(Number(button.dataset.edit));
  });
}
select('#start-over').addEventListener('click', () => {
  contact.reset();
  select('#contact-message').placeholder = 'What would you like to work on?';
  for (const field of fields) showIssue(field);
  goToStep(1);
});
contact.addEventListener('submit', async event => {
  event.preventDefault();
  if (sending || step === 4) return;
  if (step !== 3) {
    if (!validate(step)) return;
    const target = editing ? 3 : step + 1;
    editing = false;
    goToStep(target);
    return;
  }
  if (!validate(1) || !validate(2)) return;
  pending(true);
  delivery.hidden = true;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const data = new FormData(contact);
    for (const [key,value] of [...data]) data.set(key, value.trim());
    const response = await fetch(contact.action, {
      method: 'POST', body: data, headers: {Accept: 'application/json'}, signal: controller.signal,
    });
    const receipt = await response.json();
    if (!response.ok || receipt.ok === false || receipt.error || receipt.errors?.length) throw Error('Delivery not confirmed');
    contact.reset();
    goToStep(4);
  } catch {
    delivery.textContent = 'Delivery couldn’t be confirmed. Your message is still here. Try again or use the email link.';
    delivery.hidden = false;
    delivery.scrollIntoView({block:'nearest'});
  } finally {
    clearTimeout(timer);
    pending(false);
  }
});
contact.noValidate = true;
select('#message-note').hidden = false;
goToStep(1,false);


// Each role remains a native disclosure, including without JavaScript.
const jobs = [...document.querySelectorAll('.job')];
const expandJobs = select('#expand-jobs');
function labelJobs() {
  const label = jobs.every(job => job.open) ? 'Collapse all' : 'Expand all';
  if (expandJobs.textContent !== label) expandJobs.textContent = label;
}
expandJobs.hidden = false;
expandJobs.addEventListener('click', () => {
  const open = jobs.some(job => !job.open);
  for (const job of jobs) job.open = open;
  labelJobs();
});
jobs.forEach(job => job.addEventListener('toggle', labelJobs));

// A public visitor can start a Google Chat request using the verified Gmail
// address. Never embed a private conversation ID or a webhook in a static site.
const widget = select('.chat-widget');
const launcher = select('#chat-toggle');
const panel = select('#chat-panel');
const closeChat = select('#chat-close');
const copyChat = select('#copy-chat');
const chatNote = select('#chat-note');
const address = select('.chat-address span');
const chatOpen = select('#chat-open');
launcher.removeAttribute('target');
launcher.setAttribute('role', 'button');
launcher.setAttribute('aria-haspopup','dialog');
launcher.setAttribute('aria-controls',panel.id);
launcher.setAttribute('aria-expanded','false');
launcher.addEventListener('keydown', e => {
  if (e.key === ' ') {
    e.preventDefault();
    launcher.click();
  }
});

function toggleChat(open, returnFocus = false) {
  panel.hidden = !open;
  launcher.setAttribute('aria-expanded',String(open));
  if (open) {
    closeChat.focus({preventScroll:true});
    enter(panel, 'translateY(9px) scale(.985)', 0, 0.24);
  } else if (returnFocus) {
    launcher.focus({preventScroll:true});
  }
}
async function copyAddress() {
  try {
    await navigator.clipboard.writeText(address.textContent);
    chatNote.textContent = 'Email copied. Paste it in New chat.';
    return true;
  } catch {
    const selection = window.getSelection();
    selection.selectAllChildren(address);
    chatNote.textContent = 'Copy the selected email, then paste it in New chat.';
    chatOpen.firstChild.textContent = 'Open Google Chat ';
    return false;
  }
}
launcher.addEventListener('click', e => {
  e.preventDefault();
  toggleChat(panel.hidden);
});
copyChat.addEventListener('click', copyAddress);
chatOpen.addEventListener('click', e => {
  if (chatOpen.textContent.trim() === 'Open Google Chat') return;
  e.preventDefault();
  copyAddress().then(copied => {
    if (!copied) return;
    // The link remains available if the browser blocks opening a new tab.
    chatOpen.firstChild.textContent = 'Open Google Chat ';
    window.open(chatOpen.href, '_blank', 'noopener,noreferrer');
  });
});
closeChat.addEventListener('click', () => toggleChat(false,true));
select('#chat-form').addEventListener('click', () => toggleChat(false));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !panel.hidden) toggleChat(false,true);
});
for (const type of ['focusin','pointerdown']) {
  document.addEventListener(type, e => {
    if (!panel.hidden && !widget.contains(e.target)) toggleChat(false);
  });
}
// Collapse the label beside content. Lift the icon clear of nearby controls.
const compactWidth = matchMedia('(min-width:1101px) and (max-width:1719px)');
const nearEdge = [...document.querySelectorAll(
  '#film-toggle, main .socials a, main .line-link, #expand-jobs, .job, .breakdown details, .project, .filters button, .contact-actions, .form-actions, .metric, .quote, .contact-step, .evidence, .footer-inner a'
)];
function placeLauncher() {
  if (!panel.hidden || launcher.matches(':active')) return;
  const offset = innerWidth > 1100 ? 20 : 14;
  const bottom = innerHeight - offset;
  const top = bottom - 52;
  let compact = false;
  let lift = false;
  for (const element of nearEdge) {
    const rect = element.getBoundingClientRect();
    if (!rect.height || rect.bottom < top - 7 || rect.top > bottom + 7 || rect.right < innerWidth - 205) continue;
    compact = true;
    if (rect.right < innerWidth - 68) continue;
    // Long articles and open roles can scroll past, while actions must stay reachable.
    const target = element.matches('details') ? element.querySelector('summary') :
      element.matches('.project') ? element.querySelector('.project-caption') : element;
    const control = target.getBoundingClientRect();
    if (control.height < 116 && control.bottom > top - 4 && control.top < bottom + 4) lift = true;
  }
  widget.classList.toggle('compact', compact && compactWidth.matches);
  widget.classList.toggle('clear-action',lift);
}
let pendingLayout = false;
function updateLauncher() {
  if (pendingLayout) return;
  pendingLayout = true;
  requestAnimationFrame(() => { pendingLayout = false; placeLauncher(); });
}
window.addEventListener('scroll',updateLauncher,{passive:true});
window.addEventListener('resize',updateLauncher);
if ('ResizeObserver' in window) new ResizeObserver(updateLauncher).observe(document.body);
placeLauncher();
// A single, silent entrance. Never load video on a data-saving or reduced-motion
// visit unless the visitor explicitly presses Play.
function setupPortrait() {
  const portrait = select('.portrait');
  const video = select('#intro-film');
  const toggle = select('#film-toggle');
  const track = toggle.querySelector('.track');
  if (!video.canPlayType('video/mp4')) return;

  let inView = false;
  let wantsPlay = !reduce.matches && !navigator.connection?.saveData;
  let frame = 0;
  function progress() {
    const fraction = video.duration ? video.currentTime / video.duration : 0;
    track.style.strokeDashoffset = String(100 - fraction * 100);
    if (!video.paused && !video.ended) frame = requestAnimationFrame(progress);
  }
  function state(name, label) {
    toggle.dataset.state = name;
    toggle.setAttribute('aria-label', label + ' portrait animation');
    toggle.title = toggle.getAttribute('aria-label');
    cancelAnimationFrame(frame);
    if (name === 'playing') progress();
    else if (name === 'ended') track.style.strokeDashoffset = '100';
  }
  function still() {
    wantsPlay = false;
    video.pause();
    portrait.classList.remove('show-film','starting');
    track.style.strokeDashoffset = '100';
    state('play','Play');
  }
  function sync() {
    if (!wantsPlay || !inView || document.hidden) {
      video.pause();
      return;
    }
    if (!video.hasAttribute('src')) video.src = video.dataset.src;
    video.muted = true;
    video.play().catch(err => {
      if (err.name !== 'AbortError') still();
    });
  }
  video.addEventListener('playing', () => {
    portrait.classList.remove('starting');
    portrait.classList.add('show-film');
    state('playing','Pause');
  });
  video.addEventListener('pause', () => {
    if (!video.ended && portrait.classList.contains('show-film')) state('play','Resume');
  });
  video.addEventListener('ended', () => {
    wantsPlay = false;
    portrait.classList.remove('show-film');
    state('ended','Replay');
  });
  video.addEventListener('error', () => {
    still();
    toggle.hidden = true;
  });
  toggle.addEventListener('click', () => {
    wantsPlay = video.paused || video.ended;
    if (wantsPlay && video.src && (video.ended || !portrait.classList.contains('show-film'))) {
      video.currentTime = 0;
    }
    inView = true;
    sync();
  });
  toggle.hidden = false;
  if (wantsPlay) {
    portrait.classList.add('starting');
    setTimeout(() => portrait.classList.remove('starting'), 1300);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    }).observe(portrait);
  } else {
    inView = true;
    sync();
  }
  document.addEventListener('visibilitychange',sync);
  reduce.addEventListener('change', () => { if (reduce.matches) still(); });
}

setupPortrait();
setupScramble(reduce);
