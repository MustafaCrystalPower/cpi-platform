// CPI Command Center – Executive-grade ops tracker
const $ = (s,e=document) => e.querySelector(s);
const $$ = (s,e=document) => Array.from(e.querySelectorAll(s));

// API wrapper
const api = {
  list: async (t, p={}) => {
    const q = new URLSearchParams({page:p.page||1, limit:p.limit||100});
    if(p.search) q.set('search',p.search);
    if(p.sort) q.set('sort',p.sort);
    return (await fetch(`tables/${t}?${q}`)).json();
  },
  get: async (t,id) => (await fetch(`tables/${t}/${id}`)).json(),
  create: async (t,d) => (await fetch(`tables/${t}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)})).json(),
  update: async (t,id,d) => (await fetch(`tables/${t}/${id}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)})).json(),
  remove: async (t,id) => fetch(`tables/${t}/${id}`,{method:'DELETE'})
};

// State
let state = { tasks:[], templates:[], charts:{} };

// Tabs
function setActive(tab){
  $$('.tab').forEach(s=>s.classList.add('hidden'));
  $(`#tab-${tab}`).classList.remove('hidden');
  $$('.tab-btn').forEach(b=>b.classList.remove('border-indigo-600','bg-indigo-950/30'));
  const btn = $(`.tab-btn[data-tab="${tab}"]`);
  if(btn){ btn.classList.add('border-indigo-600','bg-indigo-950/30'); }
}

// Chip helper
function chip(color,text){ return `<span class="chip bg-${color}-900/60 text-${color}-200 border border-${color}-800">${text}</span>`; }

// Modal
function showModal(title,html){
  $('#modal-title').textContent=title;
  $('#modal-body').innerHTML=html;
  $('#modal').classList.remove('hidden');
  $('#modal').classList.add('flex');
}
function closeModal(){ $('#modal').classList.add('hidden'); $('#modal').classList.remove('flex'); }

// Task form
function taskForm(t={}){
  return `<form id="task-form" class="space-y-4">
    <div class="grid md:grid-cols-2 gap-4">
      <label class="text-sm font-medium">Title<input name="title" value="${t.title||''}" class="mt-1 w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5" required></label>
      <label class="text-sm font-medium">Owner<input name="owner" value="${t.owner||''}" class="mt-1 w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5"></label>
    </div>
    <label class="text-sm font-medium block">Description<textarea name="description" rows="3" class="mt-1 w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5">${t.description||''}</textarea></label>
    <div class="grid md:grid-cols-4 gap-4">
      <label class="text-sm font-medium">Area<select name="area" class="mt-1 w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5">
        <option ${t.area==='security'?'selected':''}>security</option>
        <option ${t.area==='notifications'?'selected':''}>notifications</option>
        <option ${t.area==='whatsapp'?'selected':''}>whatsapp</option>
        <option ${t.area==='dashboard'?'selected':''}>dashboard</option>
        <option ${t.area==='backend'?'selected':''}>backend</option>
        <option ${t.area==='mobile'?'selected':''}>mobile</option>
        <option ${t.area==='devops'?'selected':''}>devops</option>
      </select></label>
      <label class="text-sm font-medium">Priority<select name="priority" class="mt-1 w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5">
        <option ${t.priority==='low'?'selected':''}>low</option>
        <option ${t.priority==='medium'?'selected':''}>medium</option>
        <option ${t.priority==='high'?'selected':''}>high</option>
        <option ${t.priority==='critical'?'selected':''}>critical</option>
      </select></label>
      <label class="text-sm font-medium">Status<select name="status" class="mt-1 w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5">
        <option ${t.status==='todo'?'selected':''}>todo</option>
        <option ${t.status==='in_progress'?'selected':''}>in_progress</option>
        <option ${t.status==='blocked'?'selected':''}>blocked</option>
        <option ${t.status==='done'?'selected':''}>done</option>
      </select></label>
      <label class="text-sm font-medium">Progress %<input name="progress" type="number" min="0" max="100" value="${t.progress||0}" class="mt-1 w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5"></label>
    </div>
    <label class="text-sm font-medium">Effort (hours)<input name="effort" type="number" value="${t.effort||8}" class="mt-1 w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5"></label>
    <label class="text-sm font-medium">Due Date<input name="due_date" type="date" value="${t.due_date?new Date(t.due_date).toISOString().slice(0,10):''}" class="mt-1 w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5"></label>
    <div class="flex gap-3 pt-2">
      <button type="button" id="cancel" class="flex-1 px-4 py-2.5 bg-slate-800 rounded-lg">Cancel</button>
      <button class="flex-1 btn-success">Save</button>
    </div>
  </form>`;
}

function readForm(f){ 
  const fd=new FormData(f); 
  const o=Object.fromEntries(fd.entries());
  if(o.progress) o.progress=Number(o.progress);
  if(o.effort) o.effort=Number(o.effort);
  if(o.due_date) o.due_date=new Date(o.due_date).toISOString();
  return o;
}

// Tasks table
async function loadTasks(){
  const res = await api.list('tasks',{limit:200,sort:'-priority'});
  state.tasks = res.data;
  const tbody = $('#task-rows');
  tbody.innerHTML = '';
  res.data.forEach(t=>{
    const tr = document.createElement('tr');
    tr.className = 'border-b border-slate-800 hover:bg-slate-800/30 transition';
    tr.innerHTML = `
      <td class="px-4 py-3">
        <div class="font-semibold">${t.title||''}</div>
        <div class="text-xs text-slate-500 line-clamp-1">${t.description||''}</div>
      </td>
      <td class="px-4 py-3">${chip('sky',t.area||'')}</td>
      <td class="px-4 py-3">${chip(t.priority==='critical'?'red':t.priority==='high'?'orange':'amber',t.priority||'')}</td>
      <td class="px-4 py-3">${chip(t.status==='done'?'emerald':t.status==='in_progress'?'indigo':t.status==='blocked'?'red':'slate',t.status||'')}</td>
      <td class="px-4 py-3">
        <div class="flex items-center gap-2">
          <div class="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden"><div class="h-full bg-gradient-to-r from-indigo-600 to-purple-600" style="width:${t.progress||0}%"></div></div>
          <span class="text-xs text-slate-400">${t.progress||0}%</span>
        </div>
      </td>
      <td class="px-4 py-3 text-slate-300">${t.owner||'Unassigned'}</td>
      <td class="px-4 py-3 text-right">
        <button class="text-indigo-400 hover:text-indigo-300 mr-3 transition" data-action="edit" data-id="${t.id}"><i class="fa-solid fa-pen"></i></button>
        <button class="text-red-400 hover:text-red-300 transition" data-action="delete" data-id="${t.id}"><i class="fa-solid fa-trash"></i></button>
      </td>`;
    tbody.appendChild(tr);
  });
  updateCommand();
}

// Command Dashboard
async function updateCommand(){
  if(!state.tasks.length) return;
  const critical = state.tasks.filter(t=>['high','critical'].includes(t.priority) && t.status!=='done');
  const done = state.tasks.filter(t=>t.status==='done').length;
  const total = state.tasks.length;
  const avgProgress = total ? Math.round(state.tasks.reduce((a,b)=>a+(b.progress||0),0)/total) : 0;

  $('#critical-count').textContent = critical.length;
  $('#critical-bar').style.width = `${Math.min(100,critical.length*10)}%`;
  $('#kpi-velocity').textContent = done;
  $('#kpi-completion').textContent = `${avgProgress}%`;
  $('#health-score').textContent = Math.max(0,100 - critical.length*5);
  $('#risk-score').textContent = critical.length>5?'HIGH':critical.length>2?'MED':'LOW';

  // Burndown
  const ctx1 = $('#chart-burndown');
  if(ctx1 && !state.charts.burndown){
    state.charts.burndown = new Chart(ctx1,{
      type:'line',
      data:{
        labels:['Week 1','Week 2','Week 3','Week 4','Week 5','Week 6'],
        datasets:[{
          label:'Ideal',
          data:[total,total*0.8,total*0.6,total*0.4,total*0.2,0],
          borderColor:'#6366f1',
          borderDash:[5,5],
          fill:false
        },{
          label:'Actual',
          data:[total,total-done,null,null,null,null],
          borderColor:'#10b981',
          fill:true,
          backgroundColor:'rgba(16,185,129,0.1)'
        }]
      },
      options:{
        responsive:true,
        maintainAspectRatio:false,
        plugins:{legend:{labels:{color:'#cbd5e1'}}},
        scales:{x:{ticks:{color:'#cbd5e1'}},y:{ticks:{color:'#cbd5e1'}}}
      }
    });
  }

  // Area
  const byArea = {};
  state.tasks.forEach(t=>{ byArea[t.area]=(byArea[t.area]||0)+1; });
  const ctx2 = $('#chart-area');
  if(ctx2 && !state.charts.area){
    state.charts.area = new Chart(ctx2,{
      type:'doughnut',
      data:{
        labels:Object.keys(byArea),
        datasets:[{data:Object.values(byArea),backgroundColor:['#0ea5e9','#22c55e','#f59e0b','#6366f1','#ef4444','#a855f7','#94a3b8']}]
      },
      options:{
        responsive:true,
        maintainAspectRatio:false,
        plugins:{legend:{labels:{color:'#cbd5e1'}}}
      }
    });
  }

  // Timeline
  const timeline = $('#timeline');
  timeline.innerHTML = '';
  state.tasks.filter(t=>t.status==='in_progress').slice(0,5).forEach(t=>{
    const d = document.createElement('div');
    d.className = 'flex items-center gap-4 bg-slate-950 border border-slate-800 rounded-lg p-4';
    d.innerHTML = `
      <div class="w-3 h-3 rounded-full bg-indigo-500"></div>
      <div class="flex-1">
        <div class="font-semibold">${t.title}</div>
        <div class="text-xs text-slate-400">${t.owner||'Unassigned'} • ${chip(t.area==='security'?'amber':t.area==='whatsapp'?'emerald':'indigo',t.area||'')}</div>
      </div>
      <div class="text-sm font-medium text-indigo-400">${t.progress||0}%</div>`;
    timeline.appendChild(d);
  });
}

// Sprint planner
function renderSprint(){
  ['week1','week2','week3','week4'].forEach((w,i)=>{
    const col = $(`#${w}`);
    const tasks = state.tasks.filter(t=>t.sprint_week===i+1);
    col.innerHTML = '';
    tasks.forEach(t=>{
      const d = document.createElement('div');
      d.className = 'bg-slate-950 border border-slate-700 rounded-lg p-3 cursor-move hover:border-indigo-600 transition';
      d.dataset.id = t.id;
      d.innerHTML = `
        <div class="font-medium text-sm mb-1">${t.title}</div>
        <div class="flex items-center justify-between text-xs text-slate-400">
          <span>${chip(t.priority==='critical'?'red':'amber',t.priority||'')}</span>
          <span>${t.effort||8}h</span>
        </div>`;
      col.appendChild(d);
    });
    const capacity = tasks.reduce((a,b)=>a+(b.effort||8),0);
    $(`#w${i+1}-capacity`).textContent = `${capacity}h`;
  });

  // Sortable
  ['week1','week2','week3','week4'].forEach((w,i)=>{
    new Sortable($(`#${w}`),{
      group:'sprint',
      animation:150,
      ghostClass:'sortable-ghost',
      onEnd: async (e)=>{
        const id = e.item.dataset.id;
        const newWeek = ['week1','week2','week3','week4'].indexOf(e.to.id)+1;
        await api.update('tasks',id,{sprint_week:newWeek});
        await loadTasks();
        renderSprint();
      }
    });
  });
}

// WhatsApp
async function loadWhatsApp(){
  const res = await api.list('wa_templates',{limit:50});
  state.templates = res.data;
  const sel = $('#wa-template-select');
  sel.innerHTML = '<option value="">Choose template...</option>';
  res.data.forEach(t=>{
    const opt = document.createElement('option');
    opt.value = t.id;
    opt.textContent = t.name;
    sel.appendChild(opt);
  });

  const list = $('#wa-template-list');
  list.innerHTML = '';
  res.data.forEach(t=>{
    const d = document.createElement('div');
    d.className = 'bg-slate-950 border border-slate-800 rounded-lg p-4';
    d.innerHTML = `
      <div class="flex items-center justify-between mb-2">
        <div class="font-semibold">${t.name}</div>
        ${chip(t.status==='approved'?'emerald':t.status==='submitted'?'amber':'slate',t.status||'draft')}
      </div>
      <div class="text-xs text-slate-400 mb-2">${chip('indigo',t.category||'')} • ${t.language||'en'}</div>
      <div class="text-sm text-slate-300 line-clamp-2">${t.content||''}</div>`;
    list.appendChild(d);
  });

  // Delivery chart
  const ctx = $('#chart-wa-delivery');
  if(ctx && !state.charts.wa){
    state.charts.wa = new Chart(ctx,{
      type:'line',
      data:{
        labels:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
        datasets:[{
          label:'Sent',
          data:[120,145,130,160,150,90,85],
          borderColor:'#6366f1',
          fill:false
        },{
          label:'Delivered',
          data:[118,142,128,158,148,89,84],
          borderColor:'#10b981',
          fill:false
        }]
      },
      options:{
        responsive:true,
        maintainAspectRatio:false,
        plugins:{legend:{labels:{color:'#cbd5e1'}}},
        scales:{x:{ticks:{color:'#cbd5e1'}},y:{ticks:{color:'#cbd5e1'}}}
      }
    });
  }
}

$('#wa-template-select').addEventListener('change', (e)=>{
  const id = e.target.value;
  if(!id) return;
  const t = state.templates.find(x=>x.id===id);
  if(!t) return;
  const vars = (t.content||'').match(/\{\{(\w+)\}\}/g)||[];
  const varsDiv = $('#wa-variables');
  varsDiv.innerHTML = '';
  const vals = {};
  vars.forEach(v=>{
    const name = v.replace(/[{}]/g,'');
    const inp = document.createElement('input');
    inp.placeholder = name;
    inp.className = 'w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5 text-sm';
    inp.addEventListener('input', (e)=>{ vals[name]=e.target.value; updatePreview(); });
    varsDiv.appendChild(inp);
  });
  function updatePreview(){
    let preview = t.content||'';
    Object.keys(vals).forEach(k=>{ preview=preview.replace(new RegExp(`\\{\\{${k}\\}\\}`,'g'),vals[k]||`{{${k}}}`); });
    $('#wa-preview').textContent = preview;
  }
  updatePreview();
});

$('#btn-test-send').addEventListener('click', ()=>{
  const log = $('#wa-log');
  const d = document.createElement('div');
  d.className = 'text-xs bg-emerald-900/30 border border-emerald-800 rounded p-2';
  d.innerHTML = `<i class="fa-solid fa-check mr-2"></i>Test sent at ${new Date().toLocaleTimeString()} • Delivered in 1.2s`;
  log.prepend(d);
});

// ROI
function loadROI(){
  const ctx = $('#chart-roi');
  if(ctx && !state.charts.roi){
    state.charts.roi = new Chart(ctx,{
      type:'bar',
      data:{
        labels:['Month 1','Month 3','Month 6','Month 12'],
        datasets:[{
          label:'Security',
          data:[-12000,-6000,8000,40000],
          backgroundColor:'#f59e0b'
        },{
          label:'Notifications',
          data:[-8000,-2000,6000,25000],
          backgroundColor:'#6366f1'
        },{
          label:'WhatsApp',
          data:[-5000,2000,12000,28000],
          backgroundColor:'#10b981'
        }]
      },
      options:{
        responsive:true,
        maintainAspectRatio:false,
        plugins:{legend:{labels:{color:'#cbd5e1'}}},
        scales:{x:{stacked:true,ticks:{color:'#cbd5e1'}},y:{stacked:true,ticks:{color:'#cbd5e1'}}}
      }
    });
  }
}

// PDF Export
$('#btn-export').addEventListener('click', async ()=>{
  const {jsPDF} = window.jspdf;
  const doc = new jsPDF();
  doc.setFontSize(18);
  doc.text('CPI Ops Tracker Report',20,20);
  doc.setFontSize(12);
  doc.text(`Generated: ${new Date().toLocaleString()}`,20,30);
  doc.text(`Total Tasks: ${state.tasks.length}`,20,40);
  doc.text(`Completed: ${state.tasks.filter(t=>t.status==='done').length}`,20,50);
  doc.text(`Critical: ${state.tasks.filter(t=>t.priority==='critical').length}`,20,60);
  doc.save('cpi-ops-tracker.pdf');
});

// Seed
async function seedIfEmpty(){
  const existing = await api.list('tasks',{limit:1});
  if(existing.total>0) return;
  const seed = [
    {title:'Password recovery flow',area:'security',priority:'critical',status:'todo',progress:0,owner:'Dev',effort:16},
    {title:'2FA email/SMS',area:'security',priority:'critical',status:'todo',progress:0,owner:'Dev',effort:24},
    {title:'Account lockout (5 fails)',area:'security',priority:'high',status:'todo',progress:0,effort:8},
    {title:'Audit logging',area:'security',priority:'high',status:'todo',progress:0,effort:12},
    {title:'Multi-channel notifications',area:'notifications',priority:'critical',status:'todo',progress:0,effort:32},
    {title:'User preference controls',area:'notifications',priority:'high',status:'todo',progress:0,effort:16},
    {title:'Retry job processor',area:'notifications',priority:'high',status:'todo',progress:0,effort:20},
    {title:'WhatsApp send/receive',area:'whatsapp',priority:'high',status:'todo',progress:0,effort:24},
    {title:'Meta Business verification',area:'whatsapp',priority:'high',status:'todo',progress:0,effort:8},
    {title:'Webhook receiver',area:'whatsapp',priority:'high',status:'todo',progress:0,effort:12},
  ];
  for(const t of seed) await api.create('tasks',t);

  const tpl = [
    {name:'Welcome_Message',category:'welcome',language:'en',status:'draft',content:'Hi {{name}}, welcome to Crystal Power Investments.'},
    {name:'Payment_Reminder',category:'payment',language:'en',status:'draft',content:'Reminder: {{amount}} due {{due_date}}.'},
    {name:'Document_Request',category:'document',language:'en',status:'draft',content:'Please share {{doc_name}}.'},
  ];
  for(const t of tpl) await api.create('wa_templates',t);
}

// Init
document.addEventListener('DOMContentLoaded', async ()=>{
  $$('.tab-btn').forEach(b=>b.addEventListener('click',()=>setActive(b.dataset.tab)));
  setActive('command');

  $('#modal-close').addEventListener('click',closeModal);
  $('#modal').addEventListener('click',(e)=>{if(e.target.id==='modal')closeModal();});

  $('#btn-add-task').addEventListener('click',()=>{
    showModal('Add Task',taskForm());
    $('#cancel').addEventListener('click',closeModal);
    $('#task-form').addEventListener('submit',async (e)=>{
      e.preventDefault();
      await api.create('tasks',readForm(e.target));
      closeModal();
      await loadTasks();
    });
  });

  $('#task-rows').addEventListener('click',async (e)=>{
    const btn=e.target.closest('button'); if(!btn)return;
    const id=btn.dataset.id, action=btn.dataset.action;
    if(action==='delete'){ await api.remove('tasks',id); loadTasks(); return; }
    if(action==='edit'){
      const t = await api.get('tasks',id);
      showModal('Edit Task',taskForm(t));
      $('#cancel').addEventListener('click',closeModal);
      $('#task-form').addEventListener('submit',async (e)=>{
        e.preventDefault();
        await api.update('tasks',id,readForm(e.target));
        closeModal();
        await loadTasks();
      });
    }
  });

  $('#btn-add-sprint-task').addEventListener('click',()=>{
    showModal('Add Sprint Task',taskForm());
    $('#cancel').addEventListener('click',closeModal);
    $('#task-form').addEventListener('submit',async (e)=>{
      e.preventDefault();
      const data = readForm(e.target);
      data.sprint_week = 1;
      await api.create('tasks',data);
      closeModal();
      await loadTasks();
      renderSprint();
    });
  });

  $('#btn-auto-schedule').addEventListener('click',async ()=>{
    let week=1, capacity=0;
    const limit=40;
    for(const t of state.tasks.filter(x=>!x.sprint_week)){
      if(capacity+(t.effort||8)>limit){ week++; capacity=0; }
      if(week>4) break;
      await api.update('tasks',t.id,{sprint_week:week});
      capacity += t.effort||8;
    }
    await loadTasks();
    renderSprint();
  });

  await seedIfEmpty();
  await loadTasks();
  await loadWhatsApp();
  loadROI();
  renderSprint();
});
