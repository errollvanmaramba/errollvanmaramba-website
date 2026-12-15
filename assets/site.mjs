import { matchRole, normalize, searchEntries } from './role-match.mjs?v=3';
import { animate } from './motion-mini.mjs';

const select = selector => document.querySelector(selector);
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
const ease = [0.22, 1, 0.36, 1];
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

const buttons = [...document.querySelectorAll('.filters button')];
const gallery = select('#gallery');
const projects = [...gallery.querySelectorAll('.project')];
const status = select('#gallery-status');
let filtered=projects;
function showCollection(category='all', motion=false){
  filtered=projects.filter(el=>category==='all' || el.dataset.category===category);
  for(const item of projects) {
    item.hidden=!filtered.includes(item);
    if(motion && !item.hidden && filtered.indexOf(item)<6){
      enter(item,'translateY(8px)',filtered.indexOf(item)*.032,.26);
    }
  }
  for(const b of buttons) b.setAttribute('aria-pressed',String(b.value===category));
  status.textContent=filtered.length+' of '+projects.length+' projects';
}
for (const btn of buttons) btn.addEventListener('click',()=>{
  if (btn.getAttribute('aria-pressed')!=='true') showCollection(btn.value,true);
});
showCollection();
select('.filters').hidden=false;

const dialog = select('#art');
const picture = select('#art-image');
let currentIndex = 0;
let viewing = [];
let opener;
function preview(index, direction = 0, items = viewing) {
  viewing = items;
  currentIndex = (index + viewing.length) % viewing.length;
  const project = viewing[currentIndex];
  const img = project.querySelector('img');
  picture.src = img.src;
  picture.alt = img.alt;
  select('#art-title').textContent = project.querySelector('h3').textContent;
  select('#art-type').textContent = project.querySelector('.project-caption span').textContent;
  select('#art-count').textContent = [currentIndex+1,viewing.length].map(n=>String(n).padStart(2,'0')).join(' / ');
  select('#art-brief').textContent = project.dataset.brief;
  select('#art-work').textContent = project.dataset.contribution;
  select('#art-link').href = project.querySelector('a').href;
  dialog.scrollTop=0;
  if (direction) {
    history.replaceState({...history.state,project:project.id},'');
    enter(picture, 'translateX(' + (direction * 14) + 'px)', 0, .23);
    enter(select('.case-copy'),'translateY(5px)',0,.22);
  }
}
function openProject(state) {
  const item=projects.find(p=>p.id===state.project);
  if (!item) return;
  showCollection(state.category);
  opener=state.opener;
  preview(filtered.indexOf(item),0,filtered);
  if(!dialog.open)dialog.showModal();
  enter(select('#art .viewer'),'translateY(8px)',0,.28);
}
gallery.addEventListener('click', event => {
  const cover = event.target.closest('.project-cover');
  if (!cover || !dialog.showModal || !plainClick(event)) return;
  event.preventDefault();
  const id=cover.closest('.project').id;
  const category=buttons.find(b=>b.getAttribute('aria-pressed')==='true').value;
  history.replaceState({...history.state,returnY:scrollY,category},'');
  const state={project:id,opener:id,category};
  history.pushState(state,'');
  openProject(state);
});
// Native Escape, the close button and backdrop dismissal consume exactly one
// history entry. A browser Back has already consumed it when close runs.
dialog.addEventListener('close',()=>{
  if(history.state?.project) history.back();
});
select('#close-art').addEventListener('click', () => dialog.close());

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
  if (matches.size) showEvidence([...matches.keys()], matches);
  else selectFocus(focusButtons[0]);

  if (matches.size === 0) {
    roleStatus.textContent = 'No exact match. Browse my experience below.';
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
  if(number===4){draftId++;editing=false}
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
    if (box.top < select('.toolbar').offsetHeight + 8 || box.bottom > innerHeight - 10) {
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
      'A role': 'Tell me about the position, your team and what you’re looking for.',
      'A project': 'Tell me about your goals, deliverables and preferred timeline.',
      'Other': 'What would you like to discuss?',
    }[e.target.value];
  }
});
// The history contains only step numbers. Names, messages and addresses stay
// in the form. A fresh document or a successful submission invalidates old steps.
let draftId = Date.now();
function contactState(number) {
  return {draftId,contactStep:number};
}
function advanceForm(number) {
  if(location.hash!=='#contact')history.pushState(contactState(step),'','#contact');
  else if(history.state?.draftId!==draftId)history.replaceState(contactState(step),'');
  if(editing) history.replaceState(contactState(number),'');
  else history.pushState(contactState(number),'');
  editing=false;
  goToStep(number);
}
back.addEventListener('click', () => {
  if(editing){
    if(!validate(step))return;
    editing=false;
    goToStep(3);
  } else if(history.state?.draftId===draftId && history.state.contactStep===step) {
    history.back();
  } else goToStep(step-1);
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
    advanceForm(target);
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

const jobs = [...document.querySelectorAll('.job')];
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
// Move the same marker between choices, including across font and viewport changes.
function tween(el, keys, duration = .4, delay = 0) {
  if (reduce.matches || !el?.animate) return;
  const play = animate(el, keys, {ease, duration, delay});
  active.add(play);
  const finish = () => active.delete(play);
  play.finished.then(finish, finish);
  return play;
}
function indicator(marker, el, move) {
  if (!el?.offsetWidth || !el.offsetHeight) return;
  const a = marker.getBoundingClientRect();
  marker.hidden = false;
  marker.getAnimations().forEach(anim => anim.cancel());
  marker.style.width = el.offsetWidth + 'px';
  marker.style.height = el.offsetHeight + 'px';
  marker.style.transform = `translate(${el.offsetLeft}px,${el.offsetTop}px)`;
  marker.style.transformOrigin = 'top left';
  if (move && a.width>0) {
    const b = marker.getBoundingClientRect();
    tween(marker, {transform:[
      `translate(${el.offsetLeft+a.x-b.x}px,${el.offsetTop+a.y-b.y}px) scaleX(${a.width/b.width})`,
      marker.style.transform
    ]}, .34);
  }
}
function plainClick(e) {
  return !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && e.button === 0;
}
const face = select('#face');

// Find real content without sending visitor searches to a third party.
const finder = select('#finder'), find = select('#find'), lookup = select('#lookup');
const desk = select('#desk'), menu = select('#menu-toggle'), drawer=select('#drawer');
const links = [...document.querySelectorAll('#site-nav a')];
const pages = [...document.querySelectorAll('[data-page]')];
const entries = [];
function entry(label,group,target,terms='',initial=false) {
  entries.push({label,group,target,initial,title:normalize(label),haystack:normalize([label,group,terms].join(' '))});
}
const actions = {
  resume: select('.hero a.resume'),
  linkedin: select('.connections a[data-label="LinkedIn"]'),
  behance: select('.connections a[data-label="Behance"]'),
  chat: launcher,
};
entry('Download résumé (PDF)','Action','resume','CV download PDF',true);
entry('Get in touch','Section','#contact','email message inquiry hire contact',true);
entry('Open LinkedIn','Action','linkedin','profile',true);
entry('View Behance','Action','behance','case studies',true);
entry('Open Google Chat','Action','chat','chat with Erroll',true);
const sectionText = {
  'role-fit':'brief job description skills match education certifications courses',
  results: select('#results').innerText+' Shopify reporting SEO'
};
for (const link of links) {
  const key=link.dataset.view;
  if(key!=='contact')entry(link.querySelector('span').textContent,'Section','#'+key,sectionText[key],true);
}
for(const project of projects) {
  entry(project.querySelector('h3').textContent,project.querySelector('.project-caption span').textContent,
    '#'+project.id,'project '+project.querySelector('img').alt+' '+project.dataset.brief+' '+project.dataset.contribution);
}
const specialties={
  'experience-outova':'digital marketing content and digital marketing creative production',
  'experience-aura':'content and digital marketing ecommerce marketing',
  'experience-starfire':'digital marketing email marketing e-commerce Shopify marketing'
};
for(const job of jobs) entry(job.querySelector('.company').textContent,'Experience','#'+job.id,
  job.textContent+' '+(specialties[job.id]||''));
for(const item of evidence) entry(item.querySelector('h3').textContent,'Skill','#focus-'+item.dataset.topic,item.textContent);
for(const note of document.querySelectorAll('.quote')) entry(note.querySelector('strong').textContent,'Recommendation','#'+note.id,note.textContent);
function findMatches() {
  const results=searchEntries(entries,lookup.value);
  const skills=matchRole(lookup.value);
  for (const skill of skills) {
    const match=entries.find(item=>item.target==='#focus-'+skill.id);
    if (match && !results.includes(match)) results.push(match);
  }
  const query=normalize(lookup.value);
  const hits=select('#hits');
  hits.replaceChildren();
  for(const result of results){
    const a=document.createElement('a'),group=document.createElement('span');
    const action=actions[result.target];
    a.href=action ? action.href : result.target;
    if(action){
      if(action.download)a.download=action.download;
      else if(action===launcher)a.setAttribute('role','button');
      else {a.target='_blank';a.rel='noopener noreferrer'}
      a.addEventListener('click',event=>{
        finder.close();
        if(action===launcher){event.preventDefault();toggleChat(true)}
      });
      if(action===launcher)a.addEventListener('keydown',event=>{
        if(event.key===' '){event.preventDefault();a.click()}
      });
    }
    group.className='result-group';
    group.textContent=result.group;
    a.append(result.label,group);
    hits.append(a);
  }
  select('#hit-count').textContent=!query?'Search work, skills and people or choose an action':
    results.length ? results.length+(results.length===1?' result':' results') : 'No matches. Try Shopify, SEO, or Talyer+.';
  hits.scrollTop=0;
  finder.scrollTop=0;
}

function showFinder() {
  if (document.querySelector('dialog[open]:not(#drawer)')) return;
  if (drawer.open) drawer.close();
  lookup.value='';
  findMatches();
  finder.showModal();
  lookup.focus();

}
find.hidden = false;
if (/Mac|iPhone|iPad/.test(navigator.userAgentData?.platform || navigator.userAgent)) find.querySelector('kbd').textContent='⌘ K';
find.addEventListener('click',showFinder);
lookup.addEventListener('input',findMatches);
lookup.addEventListener('keydown',e=>{
  if (e.key==='Enter') {
    e.preventDefault();
    select('#hits a')?.click();
  }
});
finder.addEventListener('keydown',e=>{
  if (!['ArrowUp','ArrowDown'].includes(e.key)) return;
  e.preventDefault();
  const items=[lookup,...finder.querySelectorAll('#hits a')];
  items[(items.indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
});
// Older engines lack native outside-click dismissal.
for (const modal of [face,finder,dialog,drawer]) if (!('closedBy' in modal)) modal.addEventListener('click',e=>{
  if (e.target!==modal) return;
  const box=modal.getBoundingClientRect();
  if(e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) modal.close();
});

const mobile = matchMedia('(max-width:1000px)');
const root = document.documentElement;
const marker = select('#nav-cursor');
function align() {
  indicator(marker,select('#site-nav [aria-current]'),false);
}
// A single navigation tree, native modal on phones and a landmark on desktop.
// Keep fast, repeated clicks responsive. A newer action takes priority.
let transition;
function blend(update, resizing=false) {
  if (!document.startViewTransition || reduce.matches || document.hidden || transition || document.querySelector('dialog[open]')) {
    transition?.skipTransition();
    update();
    return;
  }
  root.classList.add('changing');
  root.classList.toggle('resizing',resizing);
  const effect = document.startViewTransition(update);
  transition=effect;
  effect.ready.catch(()=>{});
  effect.finished.finally(()=>{
    if (transition===effect) {
      transition=undefined;
      root.classList.remove('changing','resizing');
    }
  });
}
reduce.addEventListener('change',()=>{if(reduce.matches) transition?.skipTransition();});

const compact=select('#compact');
compact.hidden=false;
compact.addEventListener('click',()=>blend(()=>{
  const minimized=root.classList.toggle('compact');
  compact.setAttribute('aria-expanded',String(!minimized));
  compact.title=minimized ? 'Expand sidebar' : 'Collapse sidebar';
  compact.setAttribute('aria-label',compact.title);
  align();
},true));
function positionMenu() {
  if (drawer.open) drawer.close();
  if (mobile.matches) drawer.append(desk);
  else drawer.after(desk);
  align();
}
menu.hidden=false;
menu.addEventListener('click',()=>{
  if (!mobile.matches) return;
  drawer.showModal();
  select('#menu-close').focus({preventScroll:true});
  menu.setAttribute('aria-expanded','true');
  align();
});
select('#menu-close').addEventListener('click',()=>drawer.close());
drawer.addEventListener('close',()=>menu.setAttribute('aria-expanded','false'));
positionMenu();
mobile.addEventListener('change',positionMenu);
window.addEventListener('resize',align);
document.fonts.ready.then(align);
if ('ResizeObserver' in window) {
  const sizeObserver=new ResizeObserver(align);
  sizeObserver.observe(select('#site-nav'));
}
document.addEventListener('keydown',e=>{
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase()==='k') {
    e.preventDefault();
    if (finder.open) finder.close();
    else showFinder();
  }
});

// Each section lives in the document. Navigation follows the reading position.
const bar=select('.toolbar'), crumb=select('.current');
let currentPage;
function markPage(page){
  if (currentPage===page) return;
  const moving=!!currentPage;
  currentPage=page;
  const key=page.dataset.page;
  for (const a of links) {
    if(a.dataset.view===key) a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  }
  const here=select('#site-nav [aria-current]');
  indicator(marker,here,moving);
  crumb.hidden=key==='home';
  crumb.textContent=here.querySelector('span').textContent;
}
function trackReading(){
  const line=bar.offsetHeight+Math.min(145,innerHeight*.21);
  let now=pages[0];
  for(const p of pages) {
    if(p.getBoundingClientRect().top<=line)now=p;
  }
  if(innerHeight+scrollY>=document.documentElement.scrollHeight-3)now=pages.at(-1);
  markPage(now);
}
let readingFrame;
function refreshReading(){
  if(readingFrame) return;
  readingFrame=requestAnimationFrame(()=>{readingFrame=0;trackReading();});
}
let shortScroll;
function travel(top, dest, instant) {
  if(shortScroll)cancelAnimationFrame(shortScroll);
  const start=scrollY;
  const delta=top-start;
  if(instant || reduce.matches || Math.abs(delta)<4) {
    window.scrollTo({top,behavior:'instant'});
    return;
  }
  if(Math.abs(delta)>innerHeight*1.25){
    window.scrollTo({top,behavior:'instant'});
    const target=dest.closest('[data-page]')||dest;
    tween(target,{opacity:[.62,1]},.28);
    return;
  }
  const then=performance.now();
  const duration=360;
  const cancel=()=>{cancelAnimationFrame(shortScroll);stop.abort()};
  const stop=new AbortController();
  for(const ev of ['wheel','touchstart','pointerdown','keydown']){
    window.addEventListener(ev,cancel,{passive:true,once:true,signal:stop.signal});
  }
  function tick(now) {
    const t=Math.min(1,Math.max(0,(now-then)/duration));
    window.scrollTo({top:start+delta*(1-(1-t)**3),behavior:'instant'});
    if(t<1 && !reduce.matches)shortScroll=requestAnimationFrame(tick);
    else {window.scrollTo({top,behavior:'instant'});stop.abort();shortScroll=0}
  }
  shortScroll=requestAnimationFrame(tick);
}
function go(hash,instant=false){
  const id=hash.slice(1)||'home';
  const focus=focusButtons.find(b=>id==='focus-'+b.value);
  let item=document.getElementById(id);
  if (focus){
    selectFocus(focus);
    item=select('.role-evidence');
  }
  if(!item)return;
  if(item.matches('.project') && item.hidden) showCollection();
  if(id==='role-fit') item=select('#ai-match');
  const dest=id==='home'||id==='main' ? select('#hero-title'):item;
  const landing=dest.matches('h1,h2,h3,a')?dest:dest.querySelector('h2,h3,figcaption strong')||dest;
  if(landing.tabIndex<0) landing.tabIndex=-1;
  if (!instant) landing.focus({preventScroll:true});
  const top=dest===select('#hero-title')?0:Math.max(0,scrollY+dest.getBoundingClientRect().top-bar.offsetHeight-18);
  travel(top,dest,instant);
  refreshReading();
}
document.addEventListener('click',e=>{
  const link=e.target.closest('a[href^="#"]');
  if (!link || !plainClick(e) || e.defaultPrevented) return;
  e.preventDefault();
  const hash=link.getAttribute('href');
  if(finder.open) finder.close();
  if(drawer.open) drawer.close();
  if(location.hash!==hash) {
    history.replaceState({...history.state,returnY:scrollY},'');
    history.pushState(hash==='#contact'?contactState(step):{},'',hash);
  }
  go(hash);
});
window.addEventListener('scroll',refreshReading,{passive:true});
window.addEventListener('resize',refreshReading);
history.scrollRestoration='manual';
window.addEventListener('popstate',event=>{
  const state=event.state||{};
  if(shortScroll)cancelAnimationFrame(shortScroll);
  if(state.project){openProject(state);return}
  if(dialog.open) dialog.close();
  if(opener){
    const card=document.getElementById(opener);
    opener=null;
    if(state.category)showCollection(state.category);
    if(state.returnY!=null)window.scrollTo({top:state.returnY,behavior:'instant'});
    card?.querySelector('.project-cover')?.focus({preventScroll:true});
    if(card && (card.getBoundingClientRect().bottom<bar.offsetHeight || card.getBoundingClientRect().top>innerHeight))
      card.scrollIntoView({block:'center',behavior:'instant'});
    refreshReading();
    return;
  }
  if(location.hash==='#contact' && state.contactStep && state.draftId===draftId && !sending){
    editing=false;
    goToStep(state.contactStep);
    if(contact.getBoundingClientRect().top>innerHeight) go('#contact',true);
    return;
  }
  if(state.returnY!=null){
    window.scrollTo({top:state.returnY,behavior:'instant'});
    refreshReading();
  } else go(location.hash,true);
});

root.classList.add('enhanced');
trackReading();
if(location.hash)go(location.hash,true);
document.fonts.ready.then(()=>{if(location.hash&&scrollY<=5)go(location.hash,true);refreshReading()});

// All data remains legible at rest. Replay-free comparisons reveal once on approach.
if (!reduce.matches && 'IntersectionObserver' in window) {
  const observer=new IntersectionObserver(records=>{
    for(const {isIntersecting,target} of records) if(isIntersecting){
      observer.unobserve(target);
      target.querySelectorAll('.track i').forEach((bar,i)=>tween(bar,{transform:['scaleX(0)','scaleX(1)']},.52,.045*i));
    }
  },{threshold:.08});
  observer.observe(select('.metrics'));
}
if(!reduce.matches && scrollY<40 && (!location.hash||location.hash==='#home')) {
  const headline=select('#hero-title');
  enter(headline,'translateY(10px)',0,.5);
  enter(select('.summary'),'translateY(8px)',.05,.42);
  enter(select('.actions'),'translateY(6px)',.1,.36);
  enter(select('.quicklinks'),'translateY(10px)',.12,.46);
}
