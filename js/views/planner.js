// Daily study planner + to-do list + end-of-day summary.
import { S, subj, commit, findChapter, dayMin } from '../store.js';
import { TASK_TYPES, PRIORITIES } from '../data.js';
import { esc, uid, today, addDays, fmtDate, toMin, fmtHM, pct, nowHM, fromMin } from '../util.js';
import { actions, pageHead, card, tile, modal, closeModal, toast, options, subjectOptions, chapterOptions, subjDot } from '../ui.js';
import { pbar } from '../charts.js';

const TYPE_LABEL = Object.fromEntries(TASK_TYPES);
const PRI_LABEL = Object.fromEntries(PRIORITIES);
const day = (d) => (S.planner[d] || (S.planner[d] = []));
const taskMin = (t) => { const a = toMin(t.start), b = toMin(t.end); if (isNaN(a) || isNaN(b)) return 0; return b >= a ? b - a : b + 1440 - a; };
const findTask = (d, id) => (S.planner[d] || []).find((t) => t.id === id);

function taskModal(d, x = null) {
  const r = x || { title: '', subjectId: S.subjects[0].id, chapterId: '', type: 'study', start: nowHM().slice(0, 3) + '00', end: fromMin(toMin(nowHM().slice(0, 3) + '00') + 120), priority: 'med' };
  modal({
    title: x ? 'Edit task' : `Plan a task · ${fmtDate(d)}`,
    body: `<label>Task<input name="title" value="${esc(r.title)}" placeholder="e.g. Capital Gains — illustrations 1–20 (optional)"></label>
      <div class="grid2"><label>Subject<select name="subjectId" data-chg="pickSubj">${subjectOptions(r.subjectId, { blank: '— None —' })}</select></label>
      <label>Chapter<select name="chapterId">${chapterOptions(r.subjectId, r.chapterId)}</select></label></div>
      <div class="grid4"><label>Type<select name="type">${options(TASK_TYPES, r.type)}</select></label>
      <label>Start<input type="time" name="start" value="${r.start}"></label>
      <label>End<input type="time" name="end" value="${r.end}"></label>
      <label>Priority<select name="priority">${options(PRIORITIES, r.priority)}</select></label></div>`,
    extra: x ? `<button type="button" class="btn ghost danger" data-act="taskDel" data-d="${d}" data-id="${x.id}">Delete</button>` : '',
    onSubmit: (f) => {
      const ch = findChapter(f.chapterId)?.c;
      const title = f.title || (ch ? ch.name : subj(f.subjectId)?.short || TYPE_LABEL[f.type]);
      const rec = { title, subjectId: f.subjectId, chapterId: f.chapterId, type: f.type, start: f.start, end: f.end, priority: f.priority };
      if (x) Object.assign(x, rec); else day(d).push({ id: uid(), done: false, moved: 0, ...rec });
      commit();
    },
  });
}

actions.taskAdd = (el) => taskModal(el.dataset.d);
actions.taskEdit = (el) => { const x = findTask(el.dataset.d, el.dataset.id); if (x) taskModal(el.dataset.d, x); };
actions.taskDel = (el) => { S.planner[el.dataset.d] = day(el.dataset.d).filter((t) => t.id !== el.dataset.id); closeModal(); commit(); };
actions.taskDone = (el) => { const x = findTask(el.dataset.d, el.dataset.id); if (x) { x.done = !x.done; commit(); } };
actions.taskMove = (el) => {
  const d = el.dataset.d, x = findTask(d, el.dataset.id);
  const to = el.dataset.to || addDays(d, 1);
  if (!x) return;
  S.planner[d] = day(d).filter((t) => t.id !== x.id);
  x.moved = (x.moved || 0) + 1;
  day(to).push(x);
  commit();
  toast(`Moved to ${fmtDate(to)}`);
};
actions.taskMoveDate = (el) => { if (!el.value) return; el.dataset.to = el.value; actions.taskMove(el); };
actions.moveUnfinished = (el) => {
  const d = el.dataset.d, to = addDays(d, 1);
  const left = day(d).filter((t) => !t.done);
  if (!left.length) return toast('Nothing pending 🎉');
  S.planner[d] = day(d).filter((t) => t.done);
  left.forEach((t) => { t.moved = (t.moved || 0) + 1; day(to).push(t); });
  commit();
  toast(`${left.length} task${left.length > 1 ? 's' : ''} moved to ${fmtDate(to)}`);
};
actions.copyYesterday = (el) => {
  const d = el.dataset.d, src = S.planner[addDays(d, -1)] || [];
  if (!src.length) return toast('Nothing planned yesterday');
  src.forEach((t) => day(d).push({ ...t, id: uid(), done: false, moved: 0 }));
  commit();
  toast(`Copied ${src.length} tasks`);
};
actions.todoAdd = (form) => {
  const d = form.dataset.d, inp = form.querySelector('input');
  if (!inp.value.trim()) return;
  (S.todos[d] || (S.todos[d] = [])).push({ id: uid(), text: inp.value.trim(), done: false });
  commit();
  setTimeout(() => document.querySelector('#todo-form input')?.focus(), 20);
};
actions.todoToggle = (el) => { const t = (S.todos[el.dataset.d] || []).find((x) => x.id === el.dataset.id); if (t) { t.done = !t.done; commit(); } };
actions.todoDel = (el) => { S.todos[el.dataset.d] = (S.todos[el.dataset.d] || []).filter((x) => x.id !== el.dataset.id); commit(); };

export function planSummary(d) {
  const tasks = S.planner[d] || [];
  const planned = tasks.reduce((a, t) => a + taskMin(t), 0);
  const donePlanned = tasks.filter((t) => t.done).reduce((a, t) => a + taskMin(t), 0);
  const done = tasks.filter((t) => t.done).length;
  return { tasks, planned, actual: dayMin(d), done, left: tasks.length - done, achievement: planned ? pct(donePlanned, planned) : pct(done, tasks.length) };
}

export function renderPlanner(r) {
  const d = r.q.d || today();
  const sm = planSummary(d);
  const tasks = [...sm.tasks].sort((a, b) => (a.start || '99').localeCompare(b.start || '99'));
  const todos = S.todos[d] || [];
  const taskRow = (t) => {
    const s = subj(t.subjectId);
    return `<div class="task pri-${t.priority} ${t.done ? 'done' : ''}">
      <label class="check big"><input type="checkbox" ${t.done ? 'checked' : ''} data-chg="taskDone" data-d="${d}" data-id="${t.id}" aria-label="Done"></label>
      <div class="ri-main">
        <div class="task-title">${esc(t.title)}</div>
        <div class="muted small">${t.start || ''}${t.end ? '–' + t.end : ''} · ${fmtHM(taskMin(t))} ${s ? `· ${subjDot(s)}${esc(s.short)}` : ''} · <span class="tag t-${t.type}">${TYPE_LABEL[t.type]}</span> <span class="tag p-${t.priority}">${PRI_LABEL[t.priority]}</span>${t.moved ? ` <span class="tag warn">rescheduled ${t.moved}×</span>` : ''}</div>
      </div>
      <div class="task-actions">
        ${!t.done && s ? `<button class="icon-btn" data-act="focusTask" data-subj="${t.subjectId}" data-chap="${t.chapterId || ''}" data-tip="Start focus timer">▶</button>` : ''}
        ${!t.done ? `<button class="icon-btn" data-act="taskMove" data-d="${d}" data-id="${t.id}" data-tip="Move to next day">→</button>` : ''}
        <button class="icon-btn" data-act="taskEdit" data-d="${d}" data-id="${t.id}" aria-label="Edit">✎</button>
      </div>
    </div>`;
  };
  return `${pageHead('Daily planner', 'Plan the day, then let the timer and checkboxes tell the truth.', `<button class="btn primary" data-act="taskAdd" data-d="${d}">+ Task</button>`)}
  <div class="date-nav">
    <a class="icon-btn" href="#/planner?d=${addDays(d, -1)}" aria-label="Previous day">‹</a>
    <b>${fmtDate(d)}${d === today() ? ' · Today' : ''}</b>
    <a class="icon-btn" href="#/planner?d=${addDays(d, 1)}" aria-label="Next day">›</a>
    <input type="date" value="${d}" onchange="location.hash='#/planner?d='+this.value" aria-label="Pick date">
  </div>
  <div class="cols-2 wide-left">
    ${card('Timetable', `${tasks.length ? tasks.map(taskRow).join('') : `<div class="empty"><p>No tasks planned for this day.</p><button class="btn sm" data-act="copyYesterday" data-d="${d}">Copy yesterday's plan</button></div>`}`,
      `${sm.left ? `<button class="btn sm" data-act="moveUnfinished" data-d="${d}">Move unfinished → tomorrow</button>` : ''}`)}
    <div class="stack">
      ${card('End of day', `<div class="tiles t2">
          ${tile('Planned', fmtHM(sm.planned))}
          ${tile('Actual', fmtHM(sm.actual), `target ${S.targets.daily}h`)}
          ${tile('Tasks completed', sm.done)}
          ${tile('Tasks left', sm.left)}
        </div>
        <div class="kv-row"><span>Achievement</span>${pbar(sm.achievement)}<b>${sm.achievement}%</b></div>
        <div class="kv-row"><span>Hours vs plan</span>${pbar(pct(sm.actual, sm.planned || S.targets.daily * 60))}<b>${pct(sm.actual, sm.planned || S.targets.daily * 60)}%</b></div>`)}
      ${card('To-do', `<div class="todos">${todos.map((t) => `<div class="todo ${t.done ? 'done' : ''}"><label class="check"><input type="checkbox" ${t.done ? 'checked' : ''} data-chg="todoToggle" data-d="${d}" data-id="${t.id}"> ${esc(t.text)}</label><button class="icon-btn sm" data-act="todoDel" data-d="${d}" data-id="${t.id}" aria-label="Delete">✕</button></div>`).join('')}</div>
        <form class="inline-form" id="todo-form" data-submit="todoAdd" data-d="${d}"><input placeholder="Add a to-do…"><button class="btn sm">Add</button></form>`)}
    </div>
  </div>`;
}
