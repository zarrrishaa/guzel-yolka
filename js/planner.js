
const lists = [[], []];
function allCompleted(groups) {
  const entries = groups.flat();
  return entries.length > 0 && entries.every(entry => entry.slot !== null);
}

function takenSlots() {
  return new Set(lists.flat().map(entry => entry.slot).filter(Number.isInteger));
}
// x and y mark real needle tips in the original photograph; width is relative to the scene.
const positions=[
 [43.4,34.3,4.6],[64.1,54.1,5.1],[35.3,72.0,5.4],[54.1,66.8,5.4],
 [47.1,23.1,3.8],[38.8,61.2,5.0],[58.8,31.2,4.1],[67.6,74.9,5.1],
 [48.2,51.1,4.8],[30.4,47.4,4.5],[58.5,79.8,5.1],[47.1,79.0,5.4],
 [56.2,41.5,4.5],[24.6,66.7,4.8],[70.4,65.6,5.0],[41.4,44.1,4.1],
 [37.3,81.1,3.7],[52.4,34.2,3.8],[59.0,55.8,4.0],[51.8,16.3,3.4],
 [43.3,59.0,3.8],[62.6,39.7,3.9],[32.6,55.3,3.8],[40.6,75.4,4.2],
 [52.6,52.8,4.0],[62.3,69.3,4.3],[22.8,76.0,3.7],[41.3,26.4,3.8],
 [34.5,62.2,3.9],[74.1,78.5,4.0]
];
const toyImages = ["images/toy-1.png", "images/toy-2.png", "images/toy-3.png", "images/toy-4.png", "images/toy-5.png", "images/toy-6.png"];
function drawTree(){
 const scene=document.querySelector('.scene'), holder=document.querySelector('#toys');
 const active=takenSlots();
 const lit = allCompleted(lists);
 for(const hanger of holder.children){
  if(!active.has(Number(hanger.dataset.slot))) hanger.dataset.remove='true';
 }
 holder.querySelectorAll('[data-remove]').forEach(node=>node.remove());
 for(const index of active){
  if(holder.querySelector('[data-slot="'+index+'"]')) continue;
  const [x,y,width]=positions[index];
  const type=[0,1,2,3,5,4,0,1,4,3,2,5,0,3,1,5,4,2,3,5,1,4,0,2,5,0,1,2,4,3][index];
  const size=width*[1.02,1.00,1.10,.66,.76,.98][type];
  const layer=document.createElement('div');layer.dataset.slot=index;
  layer.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:'+Math.round(y*10);
  const hanger=document.createElement('div');hanger.className='hanging';
  hanger.style.cssText='left:'+x+'%;top:'+y+'%;width:'+(size)+'%;--drop:'+([.24,.32,.18,.27][index%4])+'em';
  const pendant=document.createElement('div');pendant.className='pendant';
  const loop=document.createElement('i');loop.className='loop';
  const toy=new Image();toy.className='orb';toy.alt='';toy.src=toyImages[type];
  pendant.append(loop,toy);hanger.append(pendant);
  // A small part of the original branch stays in front of the attachment.
  const tip=new Image();tip.alt='';tip.src=document.querySelector('.tree').src;tip.className='needle-tip';
  tip.style.clipPath='ellipse(0.7% 0.48% at '+x+'% '+y+'%)';
  layer.append(hanger,tip);holder.append(layer);
 }
 document.querySelector('.lit').toggleAttribute('hidden',!lit);
 scene.setAttribute('aria-label',(active.size?'Ёлка с игрушками':'Ёлка без игрушек')+(lit?' и тёплой гирляндой':''));
}
let category = 0;
const dialog = document.querySelector('dialog');
const form = dialog.querySelector('form');
const titleInput = form.elements.namedItem('title');
const tabs = document.querySelectorAll('nav button');
const sections = document.querySelectorAll('article section');
const dateFormat = new Intl.DateTimeFormat('ru', {day: 'numeric', month: 'long', year: 'numeric'});
const limitPerList = 15;

const footer = document.querySelector('footer');
const interactive = document.querySelector('.interactive');
let editing = null;
let saving = false;

function validate(state) {
  if (state.version !== 1 || typeof state.lit !== 'boolean' || !Array.isArray(state.lists) || state.lists.length !== 2)
    throw new Error('invalid state');
  const occupied = new Set();
  for (const list of state.lists) {
    if (!Array.isArray(list) || list.length > limitPerList) throw new Error('invalid list');
    for (const entry of list) {
      if (typeof entry.title !== 'string' || !entry.title.trim() || entry.title.length > 200 ||
          typeof entry.date !== 'string' || (entry.date && !isValidDate(entry.date))) throw new Error('invalid entry');
      if (entry.slot === null) continue;
      if (!Number.isInteger(entry.slot) || entry.slot < 0 || entry.slot >= positions.length || occupied.has(entry.slot))
        throw new Error('invalid ornament');
      occupied.add(entry.slot);
    }
  }
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00Z');
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

async function commit(nextLists) {
  if (saving) return false;
  saving = true;
  footer.textContent = "Сохраняем изменения…";
  form.querySelector('.submit').disabled = true;
  interactive.inert = true;
  try {
    const state = {version: 1, lists: nextLists, lit: allCompleted(nextLists)};
    validate(state);
    await plannerStorage.save(state);
    lists.splice(0, lists.length, ...nextLists);
    renderLists();
    drawTree();
    footer.textContent = 'Записи сохраняются на этом устройстве.';
    return true;
  } catch (error) {
    footer.textContent = error.message === 'conflict'
      ? 'Список изменился в другом окне. Открой планер заново.'
      : 'Сохранить не удалось. Проверь свободное место и попробуй ещё раз.';
    document.querySelector('#form-error').textContent = footer.textContent;
    return false;
  } finally {
    saving = false;
    interactive.inert = false;
    form.querySelector('.submit').disabled = false;
  }
}

async function setCompleted(index, checked, checkbox) {
  const updated = lists.map(list => list.map(entry => ({...entry})));
  const occupied = takenSlots();
  updated[category][index].slot = checked ? positions.findIndex((_, i) => !occupied.has(i)) : null;
  const justLit = checked && allCompleted(updated);
  if (!await commit(updated)) {
    checkbox.checked = !checked;
    return;
  }
  sections[category].querySelectorAll('input')[index].focus({preventScroll:true});
  document.querySelector('#notice').textContent = justLit ? 'На ёлке зажглась гирлянда'
    : checked ? 'На ёлке появилась игрушка' : 'Отметка снята';
}

function appendEntry(section, entry, index) {
  const label = document.createElement('label');
  label.className = 'row';
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = entry.slot !== null;
  checkbox.addEventListener('change', () => setCompleted(index, checkbox.checked, checkbox));
  const content = document.createElement('div');
  const title = document.createElement('span');
  title.textContent = entry.title;
  content.append(title);
  if (entry.date) {
    const date = document.createElement('small');
    date.textContent = 'До ' + dateFormat.format(new Date(entry.date + 'T12:00:00'));
    content.append(date);
  }
  label.append(checkbox, content);
  const row = document.createElement('div');
  row.className = 'entry';
  const edit = document.createElement('button');
  edit.className = 'edit';
  edit.textContent = 'Изменить';
  edit.setAttribute('aria-label', 'Изменить запись «' + entry.title + '»');
  edit.addEventListener('click', () => openForm(index));
  row.append(label, edit);
  section.querySelector('.rows').append(row);
}

function selectList(index) {
  category = index;
  tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === index)));
  sections.forEach((section, i) => { section.hidden = i !== index; });
}

tabs.forEach((tab, index) => tab.addEventListener('click', () => selectList(index)));
function renderLists() {
  sections.forEach((section, i) => {
    section.querySelector('.rows').replaceChildren();
    lists[i].forEach((entry, index) => appendEntry(section, entry, index));
    section.querySelector('.add').disabled = lists[i].length >= limitPerList;
  });
}

function openForm(index) {
  editing = index;
  form.reset();
  titleInput.setCustomValidity('');
  document.querySelector('#form-error').textContent = '';
  const entry = lists[category][index];
  document.querySelector('#entry-heading').textContent = entry ? 'Изменить запись' : 'Новая запись';
  form.querySelector('.submit').textContent = entry ? 'Сохранить' : 'Добавить';
  if (entry) {
    titleInput.value = entry.title;
    form.elements.when.value = entry.date;
  }
  dialog.showModal();
  titleInput.focus();
}
sections.forEach(section => section.querySelector('.add').addEventListener('click', () => openForm(null)));
form.querySelector('.cancel').addEventListener('click', () => dialog.close());
titleInput.addEventListener('input', () => titleInput.setCustomValidity(''));
form.addEventListener('submit', async event => {
  event.preventDefault();
  const title = titleInput.value.trim();
  if (!title) {
    titleInput.setCustomValidity('Введи название записи');
    titleInput.reportValidity();
    return;
  }
  if (saving || (editing === null && lists[category].length >= limitPerList)) return;
  const next = lists.map(list => list.slice());
  const entry = {title, date: form.elements.when.value, slot: null};
  if (editing === null) next[category].push(entry);
  else next[category][editing] = {...entry, slot: lists[category][editing].slot};
  if (await commit(next)) {
    dialog.close();
    if (editing !== null) sections[category].querySelectorAll('.edit')[editing].focus({preventScroll:true});
  }
});

const retry = document.querySelector('#retry');
retry.addEventListener('click', start);
async function start() {
  retry.hidden = true;
  try {
    const state = await plannerStorage.load();
    if (state !== null) {
      validate(state);
      lists.splice(0, lists.length, ...state.lists);
    }
    selectList(0);
    renderLists();
    drawTree();
    document.documentElement.classList.add('js');
    footer.textContent = 'Записи сохраняются на этом устройстве.';
  } catch (error) {
    retry.hidden = false;
    footer.textContent = error.message === 'update Telegram' ? 'Для сохранения на устройстве обнови Telegram.'
      : 'Открыть сохранённый список не удалось. Попробуй открыть планер ещё раз.';
  }
}
start();
