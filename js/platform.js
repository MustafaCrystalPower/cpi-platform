// CPI Investment Platform – Unified System
const $ = (s,e=document) => e.querySelector(s);
const $$ = (s,e=document) => Array.from(e.querySelectorAll(s));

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

let state = { assets:[], investors:[], investments:[], talent:[], notifications:[], matches:[], charts:{}, role:'admin' };

// Tabs
function setActive(tab){
  $$('.tab').forEach(s=>s.classList.add('hidden'));
  $(`#tab-${tab}`).classList.remove('hidden');
  $$('.tab-btn').forEach(b=>b.classList.remove('border-indigo-600','bg-indigo-950/30'));
  const btn = $(`.tab-btn[data-tab="${tab}"]`);
  if(btn){ btn.classList.add('border-indigo-600','bg-indigo-950/30'); }
}

// Chip
function chip(color,text){ return `<span class="chip bg-${color}-900/60 text-${color}-200 border border-${color}-800">${text}</span>`; }

// Modal
function showModal(title,html){
  $('#modal-title').textContent=title;
  $('#modal-body').innerHTML=html;
  $('#modal').classList.remove('hidden');
  $('#modal').classList.add('flex');
}
function closeModal(){ $('#modal').classList.add('hidden'); $('#modal').classList.remove('flex'); }

// Format currency
function fmt(n){ return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:0}).format(n||0); }

// Dashboard
async function loadDashboard(){
  // Show loaders
  ['portfolio-loader','deals-loader','roi-loader','commission-loader'].forEach(id=>{
    const el = $(`#${id}`);
    if(el) el.style.display = 'inline-block';
  });

  try {
    const [assets, investors, investments, talent] = await Promise.all([
      api.list('assets',{limit:200}),
      api.list('investors',{limit:200}),
      api.list('investments',{limit:200}),
      api.list('talent',{limit:200})
    ]);

    state.assets = assets.data;
    state.investors = investors.data;
    state.investments = investments.data;
    state.talent = talent.data;

    // Calculate KPIs
    const activeAssets = assets.data.filter(a=>['approved','active','ready_to_move','under_construction'].includes(a.status)).length;
    const totalValue = assets.data.reduce((a,b)=>a+(b.value||0),0);
    const totalPaid = assets.data.reduce((a,b)=>a+(b.paid_amount||0),0);
    const totalCommission = assets.data.reduce((a,b)=>a+(b.commission||0),0);
    const avgROI = assets.data.length ? Math.round(assets.data.reduce((a,b)=>a+(b.roi_projected||0),0)/assets.data.length) : 0;
    const activeDeals = investments.data.filter(i=>i.status==='active').length;
    const pendingAssets = assets.data.filter(a=>a.status==='pending_review').length;

    // Hide loaders and update values
    $('#portfolio-loader').style.display = 'none';
    $('#dash-portfolio').textContent = fmt(totalValue);
    $('#portfolio-change').textContent = `+${fmt(totalPaid)} paid`;

    $('#deals-loader').style.display = 'none';
    $('#dash-deals').textContent = activeDeals;
    $('#deals-pending').textContent = `${pendingAssets} pending review`;

    $('#roi-loader').style.display = 'none';
    $('#dash-roi').textContent = `${avgROI}%`;

    $('#commission-loader').style.display = 'none';
    $('#dash-commission').textContent = fmt(totalCommission);
    $('#talent-count').textContent = `From ${assets.data.length} assets`;

    $('#kpi-assets').textContent = activeAssets;
    $('#kpi-investors').textContent = investors.total;
    $('#kpi-value').textContent = fmt(totalValue);

  // Asset distribution chart
  const byType = {};
  assets.data.forEach(a=>{ byType[a.type]=(byType[a.type]||0)+1; });
  const ctx1 = $('#chart-assets');
  if(ctx1 && !state.charts.assets){
    state.charts.assets = new Chart(ctx1,{
      type:'doughnut',
      data:{
        labels:Object.keys(byType),
        datasets:[{data:Object.values(byType),backgroundColor:['#0ea5e9','#22c55e','#f59e0b','#6366f1','#ef4444','#a855f7','#94a3b8']}]
      },
      options:{
        responsive:true,
        maintainAspectRatio:false,
        plugins:{legend:{labels:{color:'#cbd5e1'}}}
      }
    });
  }

    // Payment summary
    const totalRemaining = assets.data.reduce((a,b)=>a+(b.remaining_amount||0),0);
    const paymentDiv = $('#payment-summary');
    if(paymentDiv){
      const paidPercent = totalValue ? Math.round((totalPaid/totalValue)*100) : 0;
      paymentDiv.innerHTML = `
        <div class="flex items-center justify-between p-4 bg-slate-950 rounded-lg border border-slate-800 hover:border-slate-700 transition">
          <div>
            <span class="text-xs text-slate-500 uppercase tracking-wider">Total Paid</span>
            <div class="font-bold text-xl mt-1" style="color: var(--growth-green);">${fmt(totalPaid)}</div>
          </div>
          <div class="text-right">
            <div class="text-2xl font-bold" style="color: var(--growth-green);">${paidPercent}%</div>
            <div class="text-xs text-slate-500">of total</div>
          </div>
        </div>
        <div class="flex items-center justify-between p-4 bg-slate-950 rounded-lg border border-slate-800 hover:border-slate-700 transition">
          <div>
            <span class="text-xs text-slate-500 uppercase tracking-wider">Remaining</span>
            <div class="font-bold text-xl mt-1" style="color: var(--wealth-gold);">${fmt(totalRemaining)}</div>
          </div>
          <div class="w-24 h-2 bg-slate-800 rounded-full overflow-hidden">
            <div class="h-full" style="width: ${100-paidPercent}%; background-color: var(--wealth-gold);"></div>
          </div>
        </div>
        <div class="flex items-center justify-between p-4 bg-slate-950 rounded-lg border border-slate-800 hover:border-slate-700 transition">
          <div>
            <span class="text-xs text-slate-500 uppercase tracking-wider">Commission Earned</span>
            <div class="font-bold text-xl mt-1" style="color: var(--wealth-gold);">${fmt(totalCommission)}</div>
          </div>
          <i class="fa-solid fa-coins text-3xl" style="color: var(--wealth-gold);"></i>
        </div>`;
    }
  } catch (error) {
    console.error('Dashboard load error:', error);
    ['portfolio-loader','deals-loader','roi-loader','commission-loader'].forEach(id=>{
      const el = $(`#${id}`);
      if(el){ el.style.display='none'; el.parentElement.textContent='Error'; }
    });
  }

    // Activity feed (real data)
    const feed = $('#activity-feed');
    feed.innerHTML = '';
    
    // Create activities from real data
    const recentActivities = [];
    assets.data.slice(0,3).forEach(a=>{
      recentActivities.push({
        icon:'fa-building',
        color:'growth-green',
        text:`New asset: ${a.title}`,
        time:new Date(a.created_at||Date.now()).toRelativeTime(),
        value:fmt(a.value)
      });
    });
    investments.data.slice(0,2).forEach(i=>{
      recentActivities.push({
        icon:'fa-handshake',
        color:'trust-blue',
        text:`Investment of ${fmt(i.amount)}`,
        time:new Date(i.created_at||Date.now()).toRelativeTime(),
        value:''
      });
    });

    recentActivities.slice(0,5).forEach(a=>{
      const d = document.createElement('div');
      d.className = 'flex items-center gap-4 bg-slate-950 border border-slate-800 rounded-lg p-4 hover:border-slate-700 transition cursor-pointer fade-in';
      const colorStyle = a.color==='growth-green'?'var(--growth-green)':a.color==='trust-blue'?'var(--trust-blue)':'var(--wealth-gold)';
      d.innerHTML = `
        <div class="w-10 h-10 rounded-full flex items-center justify-center" style="background-color: ${colorStyle}33; border: 1px solid ${colorStyle};">
          <i class="fa-solid ${a.icon}" style="color: ${colorStyle};"></i>
        </div>
        <div class="flex-1">
          <div class="font-medium">${a.text}</div>
          <div class="text-xs text-slate-500">${a.time}</div>
        </div>
        ${a.value?`<div class="font-bold" style="color: ${colorStyle};">${a.value}</div>`:''}`;
      feed.appendChild(d);
    });
  } catch (error) {
    console.error('Dashboard load error:', error);
  }
}

// Helper for relative time
Date.prototype.toRelativeTime = function(){
  const delta = Math.round((Date.now()-this)/1000);
  if(delta<60) return 'Just now';
  if(delta<3600) return `${Math.floor(delta/60)}m ago`;
  if(delta<86400) return `${Math.floor(delta/3600)}h ago`;
  return `${Math.floor(delta/86400)}d ago`;
};

// Assets
async function loadAssets(){
  const filter = $('#asset-filter').value;
  const grid = $('#asset-grid');
  
  // Show loading
  grid.innerHTML = '<div class="col-span-full text-center py-12"><span class="loading-spinner mx-auto"></span><p class="text-slate-400 mt-4">Loading assets...</p></div>';
  
  try {
    const res = await api.list('assets',{limit:200});
    state.assets = res.data;
    const filtered = filter ? res.data.filter(a=>a.type===filter) : res.data;
    grid.innerHTML = '';
    if(filtered.length===0){
      grid.innerHTML = '<div class="col-span-full text-center py-12 text-slate-400">No assets found. Try different filter.</div>';
      return;
    }

    filtered.forEach((a,idx)=>{
      const d = document.createElement('div');
      d.className = 'gradient-card cursor-pointer fade-in';
      d.style.animationDelay = `${idx*50}ms`;
      
      const statusColor = a.status==='ready_to_move'?'growth-green':a.status==='under_construction'?'wealth-gold':'trust-blue';
      const statusStyle = statusColor==='growth-green'?'var(--growth-green)':statusColor==='wealth-gold'?'var(--wealth-gold)':'var(--trust-blue)';
      
      d.innerHTML = `
        <div class="flex items-center justify-between mb-2">
          <div class="font-bold text-base">${a.title||'Untitled'}</div>
          <span class="chip" style="background-color: ${statusStyle}33; color: ${statusStyle}; border: 1px solid ${statusStyle};">
            ${a.status?.replace('_',' ')||'draft'}
          </span>
        </div>
        ${a.unit_code?`<div class="text-xs mb-2" style="color: var(--trust-blue);">Unit: ${a.unit_code}</div>`:''}
        <div class="text-sm text-slate-400 mb-3">${chip('sky',a.type?.replace('_',' ')||'')} • ${a.area||'N/A'} m²</div>
        <div class="text-xl font-bold mb-2" style="color: var(--clean-white);">${fmt(a.value||0)}</div>
        <div class="grid grid-cols-2 gap-2 text-xs mb-3 p-2 bg-slate-950 rounded-lg">
          <div><span class="text-slate-500">Down:</span> <span class="text-slate-300">${fmt(a.downpayment||0)}</span></div>
          <div><span class="text-slate-500">Paid:</span> <span style="color: var(--growth-green);">${fmt(a.paid_amount||0)}</span></div>
          <div><span class="text-slate-500">Remaining:</span> <span style="color: var(--wealth-gold);">${fmt(a.remaining_amount||0)}</span></div>
          <div><span class="text-slate-500">Commission:</span> <span style="color: var(--wealth-gold);">${fmt(a.commission||0)}</span></div>
        </div>
        <div class="flex items-center justify-between text-xs mb-3">
          <span class="text-slate-500">${a.location?.split(',')[0]||'N/A'}</span>
          <span style="color: var(--growth-green);">ROI: ${a.roi_projected||0}%</span>
        </div>
        <div class="flex gap-2">
          <button class="flex-1 btn-primary text-xs py-2" data-action="view" data-id="${a.id}">Details</button>
          ${state.role==='admin' && !['approved','ready_to_move'].includes(a.status)?`<button class="flex-1 btn-success text-xs py-2" data-action="approve" data-id="${a.id}">Approve</button>`:''}
        </div>`;
      grid.appendChild(d);
    });
  } catch (error) {
    console.error('Assets load error:', error);
    grid.innerHTML = '<div class="col-span-full text-center py-12 text-red-400">Error loading assets. Please refresh.</div>';
  }
}

$('#asset-grid').addEventListener('click', async (e)=>{
  const btn = e.target.closest('button'); if(!btn) return;
  const id = btn.dataset.id;
  const action = btn.dataset.action;
  if(action==='approve'){
    await api.update('assets',id,{status:'approved',approved_by:'Admin',approved_at:new Date().toISOString()});
    loadAssets(); loadDashboard();
  }
  if(action==='view'){
    const a = await api.get('assets',id);
    showModal('Asset Details', `
      <div class="space-y-3 text-sm">
        <div class="grid md:grid-cols-2 gap-3">
          <div><span class="text-slate-400">Title:</span> <span class="font-semibold">${a.title}</span></div>
          <div><span class="text-slate-400">Unit:</span> <span class="font-semibold">${a.unit_code||'N/A'}</span></div>
        </div>
        <div class="grid md:grid-cols-2 gap-3">
          <div><span class="text-slate-400">Type:</span> ${chip('sky',a.type?.replace('_',' ')||'')}</div>
          <div><span class="text-slate-400">Area:</span> <span class="font-semibold">${a.area||'N/A'} m²</span></div>
        </div>
        <div><span class="text-slate-400">Location:</span> <span class="font-semibold">${a.location||'N/A'}</span></div>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-3 p-3 bg-slate-950 rounded-lg">
          <div><span class="text-slate-500 text-xs">Total Value</span><div class="font-bold text-white">${fmt(a.value||0)}</div></div>
          <div><span class="text-slate-500 text-xs">Downpayment</span><div class="font-bold text-indigo-400">${fmt(a.downpayment||0)}</div></div>
          <div><span class="text-slate-500 text-xs">Paid</span><div class="font-bold text-emerald-400">${fmt(a.paid_amount||0)}</div></div>
          <div><span class="text-slate-500 text-xs">Remaining</span><div class="font-bold text-amber-400">${fmt(a.remaining_amount||0)}</div></div>
        </div>
        <div class="grid md:grid-cols-2 gap-3">
          <div><span class="text-slate-400">Commission:</span> <span class="font-bold text-indigo-400">${fmt(a.commission||0)}</span></div>
          <div><span class="text-slate-400">ROI:</span> <span class="font-bold text-emerald-400">${a.roi_projected||0}%</span></div>
        </div>
        <div><span class="text-slate-400">Delivery:</span> <span class="font-semibold">${a.delivery_date||a.timeline||'N/A'}</span></div>
        <div><span class="text-slate-400">Status:</span> ${chip(a.status==='ready_to_move'?'emerald':a.status==='under_construction'?'amber':'indigo',a.status?.replace('_',' ')||'')}</div>
        <div class="pt-3 border-t border-slate-800"><span class="text-slate-400">Description:</span><p class="mt-1 text-slate-300">${a.description||'No description'}</p></div>
        <div class="pt-3 border-t border-slate-800 grid md:grid-cols-2 gap-3">
          <div><span class="text-slate-400">Owner:</span> <span class="font-semibold">${a.owner_name||'N/A'}</span></div>
          <div><span class="text-slate-400">Email:</span> <span class="font-semibold">${a.owner_email||'N/A'}</span></div>
        </div>
      </div>`);
  }
});

// Investors
async function loadInvestors(){
  const res = await api.list('investors',{limit:200});
  const grid = $('#investor-grid');
  grid.innerHTML = '';
  res.data.forEach(i=>{
    const d = document.createElement('div');
    d.className = 'gradient-card';
    d.innerHTML = `
      <div class="flex items-center gap-4 mb-4">
        <div class="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-600 to-purple-700 flex items-center justify-center text-xl font-bold">
          ${(i.name||'?')[0].toUpperCase()}
        </div>
        <div class="flex-1">
          <div class="font-semibold">${i.name||'N/A'}</div>
          <div class="text-xs text-slate-400">${chip('violet',i.role||'investor')}</div>
        </div>
        ${i.verified?'<i class="fa-solid fa-circle-check text-emerald-400"></i>':''}
      </div>
      <div class="text-sm text-slate-400 mb-2">${i.company||'Independent'}</div>
      <div class="text-xl font-bold mb-2">${fmt(i.portfolio_value||0)}</div>
      <div class="text-xs text-slate-500">Portfolio value</div>
      ${i.linkedin?`<a href="${i.linkedin}" target="_blank" class="mt-3 block text-indigo-400 hover:text-indigo-300 text-xs"><i class="fa-brands fa-linkedin mr-1"></i>LinkedIn</a>`:''}`;
    grid.appendChild(d);
  });
}

// Talent
async function loadTalent(){
  const res = await api.list('talent',{limit:200});
  const grid = $('#talent-grid');
  grid.innerHTML = '';
  res.data.forEach(t=>{
    const d = document.createElement('div');
    d.className = 'gradient-card';
    d.innerHTML = `
      <div class="flex items-center justify-between mb-3">
        <div class="font-semibold">${t.name||'N/A'}</div>
        ${chip(t.availability==='available'?'emerald':t.availability==='passive'?'amber':'slate',t.availability||'not_available')}
      </div>
      <div class="text-sm text-slate-400 mb-3">${t.location||'Remote'} • ${t.experience_years||0} years</div>
      <div class="flex flex-wrap gap-1 mb-3">
        ${(t.skills||[]).slice(0,3).map(s=>`<span class="chip bg-indigo-900/60 text-indigo-200 border border-indigo-800">${s}</span>`).join('')}
      </div>
      <div class="text-lg font-bold">${fmt(t.hourly_rate||0)}/hr</div>
      <div class="mt-3 flex gap-2">
        ${t.linkedin?`<a href="${t.linkedin}" target="_blank" class="text-indigo-400 hover:text-indigo-300"><i class="fa-brands fa-linkedin"></i></a>`:''}
        ${t.github?`<a href="${t.github}" target="_blank" class="text-slate-400 hover:text-slate-300"><i class="fa-brands fa-github"></i></a>`:''}
      </div>`;
    grid.appendChild(d);
  });
}

// Investments
async function loadInvestments(){
  const res = await api.list('investments',{limit:200});
  const tbody = $('#investment-rows');
  tbody.innerHTML = '';
  for(const inv of res.data){
    const asset = await api.get('assets',inv.asset_id).catch(()=>({title:'N/A'}));
    const investor = await api.get('investors',inv.investor_id).catch(()=>({name:'N/A'}));
    const tr = document.createElement('tr');
    tr.className = 'border-b border-slate-800 hover:bg-slate-800/30';
    tr.innerHTML = `
      <td class="px-4 py-3">${asset.title}</td>
      <td class="px-4 py-3">${investor.name}</td>
      <td class="px-4 py-3 font-semibold">${fmt(inv.amount)}</td>
      <td class="px-4 py-3 text-emerald-400">${inv.roi_actual||0}%</td>
      <td class="px-4 py-3">${chip(inv.status==='active'?'emerald':inv.status==='pending'?'amber':'slate',inv.status)}</td>
      <td class="px-4 py-3 text-slate-400">${inv.start_date?new Date(inv.start_date).toLocaleDateString():'N/A'}</td>
      <td class="px-4 py-3 text-right">
        <button class="text-indigo-400 hover:text-indigo-300"><i class="fa-solid fa-eye"></i></button>
      </td>`;
    tbody.appendChild(tr);
  }
}

// Upload form
$('#upload-form').addEventListener('submit', async (e)=>{
  e.preventDefault();
  const fd = new FormData(e.target);
  const data = Object.fromEntries(fd.entries());
  data.value = Number(data.value);
  data.downpayment = Number(data.downpayment)||0;
  data.paid_amount = Number(data.paid_amount)||0;
  data.remaining_amount = Number(data.remaining_amount)||0;
  data.commission = Number(data.commission)||0;
  data.roi_projected = Number(data.roi_projected)||0;
  data.status = 'pending_review';
  data.documents = [];
  data.images = [];
  await api.create('assets',data);
  
  // Create notification
  await api.create('notifications',{
    user_id:'admin',
    type:'asset_approved',
    title:'New Asset Submitted',
    message:`${data.title} has been submitted for review.`,
    link:'#assets',
    read:false,
    priority:'high'
  });
  
  alert('✅ Asset submitted for review! Admins will review shortly.');
  e.target.reset();
  $('#file-list').innerHTML = '';
  setActive('assets');
  loadAssets(); loadDashboard(); loadNotifications();
});

$('#file-input').addEventListener('change', (e)=>{
  const list = $('#file-list');
  list.innerHTML = '';
  Array.from(e.target.files).forEach(f=>{
    const d = document.createElement('div');
    d.textContent = `📎 ${f.name}`;
    list.appendChild(d);
  });
});

// Seed data
async function seedIfEmpty(){
  const existing = await api.list('assets',{limit:1});
  if(existing.total>0) return;

  // Real Madinaty assets from spreadsheet
  await api.create('assets',{
    title:'Medical Clinic S71',
    type:'medical_clinic',
    unit_code:'S71',
    description:'Medical clinic in Open Air Mall Extension, Madinaty. Perfect for healthcare professionals.',
    value:10639030,
    downpayment:2290000,
    paid_amount:1694080,
    remaining_amount:8944950,
    commission:100000,
    location:'Open Air Mall Extension, Madinaty, New Cairo',
    area:'35 + shared',
    delivery_date:'Oct 2028',
    status:'under_construction',
    owner_name:'Crystal Power Investments',
    owner_email:'mmaisara@cpi.com',
    roi_projected:22,
    timeline:'Delivery Oct 2028'
  });
  
  await api.create('assets',{
    title:'Medical Clinic S22',
    type:'medical_clinic',
    unit_code:'S22',
    description:'Larger medical clinic unit in Open Air Mall Extension, Madinaty. Ideal for multi-specialty practice.',
    value:13059730,
    downpayment:1965000,
    paid_amount:1228910,
    remaining_amount:11830820,
    commission:100000,
    location:'Open Air Mall Extension, Madinaty, New Cairo',
    area:'44',
    delivery_date:'Oct 2028',
    status:'under_construction',
    owner_name:'Crystal Power Investments',
    owner_email:'mmaisara@cpi.com',
    roi_projected:25,
    timeline:'Delivery Oct 2028'
  });

  await api.create('assets',{
    title:'Residential Unit PRV-10B-3',
    type:'residential',
    unit_code:'PRV-10B-3',
    description:'Ready-to-move residential unit in Privado Compound with garden. Premium finishing.',
    value:10154080,
    downpayment:3965000,
    paid_amount:3965000,
    remaining_amount:6189080,
    commission:150000,
    location:'Privado Compound, Madinaty, New Cairo',
    area:'81 + 35 Garden',
    delivery_date:'Ready',
    status:'ready_to_move',
    owner_name:'Crystal Power Investments',
    owner_email:'mmaisara@cpi.com',
    roi_projected:18,
    timeline:'7 Years Payment Plan'
  });

  await api.create('assets',{
    title:'Residential Unit PRV-8A-23',
    type:'residential',
    unit_code:'PRV-8A-23',
    description:'Ready-to-move residential unit in Privado Compound. Modern design, excellent location.',
    value:10288468,
    downpayment:3882188,
    paid_amount:3882188,
    remaining_amount:6406280,
    commission:150000,
    location:'Privado Compound, Madinaty, New Cairo',
    area:'82',
    delivery_date:'Ready',
    status:'ready_to_move',
    owner_name:'Crystal Power Investments',
    owner_email:'mmaisara@cpi.com',
    roi_projected:16,
    timeline:'7 Years Payment Plan'
  });

  await api.create('assets',{
    title:'Residential Unit PRV-17B-22',
    type:'residential',
    unit_code:'PRV-17B-22',
    description:'Ready-to-move residential unit in Privado Compound. Prime location, ready for immediate occupancy.',
    value:10288468,
    downpayment:3882188,
    paid_amount:3882188,
    remaining_amount:6406280,
    commission:150000,
    location:'Privado Compound, Madinaty, New Cairo',
    area:'82',
    delivery_date:'Ready',
    status:'ready_to_move',
    owner_name:'Crystal Power Investments',
    owner_email:'mmaisara@cpi.com',
    roi_projected:16,
    timeline:'7 Years Payment Plan'
  });

  // Sample investors
  await api.create('investors',{name:'Mo\'men Maisara',email:'mmaisara@cpi.com',role:'admin',verified:true,portfolio_value:3500000,company:'Crystal Power Investments',linkedin:'https://linkedin.com',investment_interests:['real_estate','hospitality','education']});
  await api.create('investors',{name:'Sarah Johnson',email:'sarah@example.com',role:'investor',verified:true,portfolio_value:1200000,company:'Johnson Holdings',investment_interests:['technology','real_estate']});
  await api.create('investors',{name:'Ahmed Khalil',email:'ahmed@example.com',role:'investor',verified:false,portfolio_value:500000,investment_interests:['hospitality']});

  // Sample talent
  await api.create('talent',{name:'Moustafa Diaa',email:'moustafa@example.com',skills:['Full-Stack Development','Python','Node.js','React'],experience_years:8,availability:'available',hourly_rate:120,location:'Cairo, Egypt',linkedin:'https://linkedin.com',github:'https://github.com'});
  await api.create('talent',{name:'Layla Ahmed',email:'layla@example.com',skills:['Digital Marketing','SEO','Social Media'],experience_years:5,availability:'available',hourly_rate:80,location:'Remote'});

  // Sample investment
  const assets = await api.list('assets',{limit:1});
  const investors = await api.list('investors',{limit:1});
  if(assets.data[0] && investors.data[0]){
    await api.create('investments',{asset_id:assets.data[0].id,investor_id:investors.data[0].id,amount:750000,status:'active',roi_actual:15,start_date:new Date('2024-01-15').toISOString()});
  }

  // Sample notifications
  await api.create('notifications',{user_id:'admin',type:'asset_approved',title:'Asset Approved',message:'Cairo Office Complex has been approved and is now live.',link:'#assets',read:false,priority:'medium'});
  await api.create('notifications',{user_id:'admin',type:'investment_created',title:'New Investment',message:'$750K investment created for Office Complex.',link:'#investments',read:false,priority:'high'});
}

// Notifications
async function loadNotifications(){
  const res = await api.list('notifications',{limit:50,sort:'-created_at'});
  state.notifications = res.data;
  const unread = res.data.filter(n=>!n.read).length;
  const badge = $('#notification-badge');
  if(unread>0){
    badge.textContent = unread;
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
  const list = $('#notification-list');
  list.innerHTML = '';
  res.data.forEach(n=>{
    const d = document.createElement('div');
    d.className = `px-4 py-3 hover:bg-slate-800 cursor-pointer ${n.read?'opacity-60':'bg-slate-850'}`;
    d.innerHTML = `
      <div class="flex items-center justify-between mb-1">
        <div class="font-semibold text-sm">${n.title}</div>
        <div class="text-xs text-slate-500">${new Date(n.created_at).toLocaleTimeString()}</div>
      </div>
      <div class="text-xs text-slate-400">${n.message}</div>
      ${n.priority==='urgent'?'<div class="mt-1 text-xs text-red-400">⚠️ Urgent</div>':''}`;
    d.addEventListener('click', async ()=>{
      if(!n.read){ await api.update('notifications',n.id,{read:true}); loadNotifications(); }
      if(n.link){ const tab=n.link.split('#')[1]; if(tab) setActive(tab); }
    });
    list.appendChild(d);
  });
}

$('#notification-bell').addEventListener('click', ()=>{
  const panel = $('#notification-panel');
  panel.classList.toggle('hidden');
});

$('#mark-all-read').addEventListener('click', async ()=>{
  for(const n of state.notifications.filter(x=>!x.read)){
    await api.update('notifications',n.id,{read:true});
  }
  loadNotifications();
});

// Matching engine
async function runMatching(){
  const assets = state.assets.filter(a=>['approved','active'].includes(a.status));
  const investors = state.investors;
  const talent = state.talent.filter(t=>t.availability==='available');
  let matchCount = 0;

  // Investor-Asset matching
  for(const inv of investors){
    for(const asset of assets){
      const interests = inv.investment_interests||[];
      if(interests.includes(asset.type)){
        const score = Math.floor(Math.random()*30)+70; // 70-100
        await api.create('matches',{
          match_type:'investor_asset',
          entity1_id:inv.id,
          entity1_type:'investor',
          entity2_id:asset.id,
          entity2_type:'asset',
          match_score:score,
          reason:`${inv.name} has expressed interest in ${asset.type} investments. Asset: ${asset.title} (${fmt(asset.value)}, ${asset.roi_projected}% ROI)`,
          status:'pending'
        });
        await api.create('notifications',{
          user_id:inv.id,
          type:'investor_match',
          title:'New Investment Opportunity',
          message:`${asset.title} matches your interest in ${asset.type}. ${asset.roi_projected}% projected ROI.`,
          link:'#assets',
          read:false,
          priority:'high'
        });
        matchCount++;
      }
    }
  }

  // Talent-Asset matching (example: tech assets need developers)
  for(const asset of assets){
    if(['technology','education'].includes(asset.type)){
      for(const t of talent){
        const skills = t.skills||[];
        if(skills.some(s=>s.toLowerCase().includes('dev')||s.toLowerCase().includes('tech'))){
          const score = Math.floor(Math.random()*25)+75;
          await api.create('matches',{
            match_type:'talent_asset',
            entity1_id:t.id,
            entity1_type:'talent',
            entity2_id:asset.id,
            entity2_type:'asset',
            match_score:score,
            reason:`${t.name} has skills matching asset needs: ${skills.slice(0,3).join(', ')}`,
            status:'pending'
          });
          matchCount++;
        }
      }
    }
  }

  alert(`✅ Matching complete! ${matchCount} new matches created.`);
  loadMatches(); loadNotifications();
}

async function loadMatches(){
  const res = await api.list('matches',{limit:100,sort:'-match_score'});
  state.matches = res.data;
  $('#match-score').textContent = res.data.filter(m=>m.status==='pending').length;
  $('#investor-matches').textContent = res.data.filter(m=>m.match_type==='investor_asset').length;
  $('#talent-matches').textContent = res.data.filter(m=>m.match_type==='talent_asset').length;

  const grid = $('#match-grid');
  grid.innerHTML = '';
  res.data.forEach(m=>{
    const d = document.createElement('div');
    d.className = 'gradient-card';
    d.innerHTML = `
      <div class="flex items-center justify-between mb-3">
        <div class="flex items-center gap-2">
          <i class="fa-solid ${m.match_type==='investor_asset'?'fa-handshake':'fa-user-gear'} text-indigo-400"></i>
          <span class="font-semibold text-sm">${m.match_type.replace('_',' ').toUpperCase()}</span>
        </div>
        <div class="flex items-center gap-2">
          <span class="chip ${m.match_score>=90?'bg-emerald-900/60 text-emerald-200 border-emerald-800':m.match_score>=75?'bg-indigo-900/60 text-indigo-200 border-indigo-800':'bg-amber-900/60 text-amber-200 border-amber-800'}">${m.match_score}% Match</span>
          ${chip(m.status==='pending'?'amber':m.status==='accepted'?'emerald':'slate',m.status)}
        </div>
      </div>
      <div class="text-sm text-slate-400 mb-4">${m.reason}</div>
      <div class="flex gap-2">
        <button class="flex-1 btn-success text-sm py-2" data-action="accept-match" data-id="${m.id}">Accept</button>
        <button class="flex-1 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm py-2 transition" data-action="reject-match" data-id="${m.id}">Reject</button>
      </div>`;
    grid.appendChild(d);
  });
}

$('#match-grid').addEventListener('click', async (e)=>{
  const btn = e.target.closest('button'); if(!btn) return;
  const id = btn.dataset.id;
  const action = btn.dataset.action;
  if(action==='accept-match'){
    await api.update('matches',id,{status:'accepted'});
    loadMatches();
  }
  if(action==='reject-match'){
    await api.update('matches',id,{status:'rejected'});
    loadMatches();
  }
});

$('#btn-run-matching').addEventListener('click', runMatching);

// Analytics charts
function loadAnalytics(){
  const totalCommission = state.assets.reduce((a,b)=>a+(b.commission||0),0);
  const commissionByType = {};
  state.assets.forEach(a=>{ 
    commissionByType[a.type] = (commissionByType[a.type]||0) + (a.commission||0); 
  });
  
  const commDiv = $('#commission-summary');
  if(commDiv){
    commDiv.innerHTML = `
      <div class="flex items-center justify-between p-3 bg-slate-950 rounded-lg">
        <span class="text-sm text-slate-400">Total Commission</span>
        <span class="font-bold text-emerald-400">${fmt(totalCommission)}</span>
      </div>
      <div class="space-y-2">
        ${Object.entries(commissionByType).map(([type,val])=>`
          <div class="flex items-center justify-between text-sm">
            <span class="text-slate-400">${type.replace('_',' ')}</span>
            <span class="text-slate-300">${fmt(val)}</span>
          </div>
        `).join('')}
      </div>`;
  }

  const statusCounts = {};
  state.assets.forEach(a=>{ statusCounts[a.status]=(statusCounts[a.status]||0)+1; });
  const ctx = $('#chart-status');
  if(ctx && !state.charts.status){
    state.charts.status = new Chart(ctx,{
      type:'doughnut',
      data:{
        labels:Object.keys(statusCounts),
        datasets:[{data:Object.values(statusCounts),backgroundColor:['#10b981','#f59e0b','#6366f1','#ef4444']}]
      },
      options:{
        responsive:true,
        maintainAspectRatio:false,
        plugins:{legend:{labels:{color:'#cbd5e1'}}}
      }
    });
  }
}

// Export functions
$('#export-pdf').addEventListener('click', async ()=>{
  const {jsPDF} = window.jspdf;
  const doc = new jsPDF();
  doc.setFontSize(18);
  doc.text('CPI Investment Platform Report',20,20);
  doc.setFontSize(12);
  doc.text(`Generated: ${new Date().toLocaleString()}`,20,30);
  doc.text(`Total Assets: ${state.assets.length}`,20,40);
  doc.text(`Active Investments: ${state.investments.filter(i=>i.status==='active').length}`,20,50);
  doc.text(`Investors: ${state.investors.length}`,20,60);
  doc.text(`Talent Pool: ${state.talent.filter(t=>t.availability==='available').length}`,20,70);
  doc.text(`Portfolio Value: ${fmt(state.investments.reduce((a,b)=>a+(b.amount||0),0))}`,20,80);
  doc.save('cpi-investment-report.pdf');
});

$('#export-csv').addEventListener('click', ()=>{
  const csv = ['Asset,Type,Value,ROI,Status'];
  state.assets.forEach(a=>{ csv.push(`"${a.title}",${a.type},${a.value},${a.roi_projected}%,${a.status}`); });
  const blob = new Blob([csv.join('\n')],{type:'text/csv'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'cpi-assets.csv';
  a.click();
});

// Init
document.addEventListener('DOMContentLoaded', async ()=>{
  $$('.tab-btn').forEach(b=>b.addEventListener('click',()=>setActive(b.dataset.tab)));
  setActive('dashboard');

  $('#modal-close').addEventListener('click',closeModal);
  $('#modal').addEventListener('click',(e)=>{if(e.target.id==='modal')closeModal();});

  $('#user-role').addEventListener('change',(e)=>{ state.role=e.target.value; loadAssets(); });

  $('#asset-filter').addEventListener('change',loadAssets);

  await seedIfEmpty();
  await loadDashboard();
  await loadAssets();
  await loadInvestors();
  await loadTalent();
  await loadInvestments();
  await loadNotifications();
  await loadMatches();
  loadAnalytics();

  // Auto-refresh notifications every 30s
  setInterval(loadNotifications, 30000);
});
