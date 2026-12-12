const route=location.pathname.split('/').filter(Boolean).pop()||'index';
const file=`${route.replace(/\.html$/i,'')}.html`;
const appRoot=document.getElementById('app');
if(appRoot)appRoot.hidden=true;
const icon=(name)=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="./assets/icons/sprite.svg#${name}"></use></svg>`;
const icons={grid:icon('home'),user:icon('profile'),file:icon('applications'),brief:icon('placement'),search:icon('search'),building:icon('organization'),pin:icon('visits'),check:icon('assessments'),chart:icon('reports'),refresh:icon('requests'),settings:icon('audit'),students:icon('students'),visits:icon('visits'),assessments:icon('assessments'),reports:icon('reports'),requests:icon('requests'),users:icon('users'),audit:icon('audit'),bell:icon('bell'),menu:icon('menu'),logout:icon('logout')};
const portalNavigation={
  student:[
    {group:'My LEAP',items:[
      {label:'Home',href:'./dashboard.html',icon:'grid'},
      {label:'Find host organisations',href:'./placement-search.html',icon:'search'},
      {label:'My Placement',href:'./placement.html',icon:'brief',activeOn:['placement-details']},
      {label:'Applications',href:'./applications.html',icon:'file'},
      {label:'Reports',href:'./reports.html',icon:'chart'},
      {label:'Profile',href:'./dashboard.html?view=profile',icon:'user'}
    ]}
  ],
  admin:[
    {group:'Overview',items:[{label:'Dashboard',href:'./admin.html#overview',icon:'grid'}]},
    {group:'People',items:[
      {label:'Students',href:'./admin.html#students',icon:'students'},
      {label:'Applications',href:'./admin.html#applications',icon:'file',activeOn:['applications']},
      {label:'Supervisors',href:'./admin.html#supervisors',icon:'user',activeOn:['supervisors']}
    ]},
    {group:'Placements',items:[
      {label:'Placements',href:'./admin.html#placements',icon:'brief',activeOn:['placement-management','placement-search','placement-details']},
      {label:'Organisations',href:'./admin.html#organizations',icon:'building',activeOn:['organizations']}
    ]},
    {group:'Oversight',items:[
      {label:'Visits',href:'./admin.html#visits',icon:'visits'},
      {label:'Assessments',href:'./admin.html#assessments',icon:'assessments'},
      {label:'Reports',href:'./admin.html#reports',icon:'reports'},
      {label:'Live Tracking',href:'./live-tracking.html',icon:'pin'}
    ]},
    {group:'System',items:[
      {label:'Change Requests',href:'./admin.html#change-requests',icon:'requests'},
      {label:'Settings',href:'./admin.html#settings',icon:'settings'},
      {label:'Users',href:'./admin.html#users',icon:'users'},
      {label:'Audit Log',href:'./admin.html#activity',icon:'audit'}
    ]}
  ],
  coordinator:[
    {group:'LEAP office',items:[
      {label:'Dashboard',href:'./admin.html#overview',icon:'grid'},
      {label:'Students',href:'./admin.html#students',icon:'students'},
      {label:'Applications',href:'./admin.html#applications',icon:'file',activeOn:['applications']},
      {label:'Placements',href:'./admin.html#placements',icon:'brief',activeOn:['placement-management','placement-search','placement-details']},
      {label:'Organisations',href:'./admin.html#organizations',icon:'building',activeOn:['organizations']},
      {label:'Supervisors',href:'./admin.html#supervisors',icon:'user',activeOn:['supervisors']},
      {label:'Change Requests',href:'./admin.html#change-requests',icon:'requests'},
      {label:'Live Tracking',href:'./live-tracking.html',icon:'pin'}
    ]}
  ],
  supervisor:[
    {group:'Workplace supervision',items:[
      {label:'Assigned placements',href:'./placement-search.html',icon:'search',activeOn:['placement-details']},
      {label:'Supervisor record',href:'./supervisors.html',icon:'user'}
    ]}
  ]
};
function activeNavigationItem(item,role){
  const currentPage=(location.pathname.split('/').filter(Boolean).pop()||'index').replace(/\.html$/i,'');
  const [targetPath,targetHash='']=item.href.split('#');
  const pathOnly=targetPath.split('?')[0];
  const targetPage=pathOnly.replace(/^\.\/|\.html$/g,'');
  if(currentPage==='admin'&&targetPage==='admin')return (location.hash.slice(1)||'overview')===(targetHash||'overview');
  if(item.activeOn?.includes(currentPage))return true;
  if(role==='student'&&item.href.includes('?view=profile'))return currentPage==='dashboard'&&location.search.includes('view=profile');
  if(targetPage===currentPage)return true;
  if(role==='student'&&targetPage==='dashboard'&&currentPage==='index')return true;
  if(role==='student'&&currentPage==='dashboard'&&targetPage==='dashboard')return !location.search;
  return false;
}
function navigationMarkup(role,bottom=false){
  const groups=portalNavigation[role]||portalNavigation.student;
  if(bottom){
    return groups.flatMap(group=>group.items).slice(0,4).map(item=>
      `<a href="${item.href}" ${activeNavigationItem(item,role)?'aria-current="page"':''}>${icons[item.icon]}<span>${item.label}</span></a>`
    ).join('');
  }
  return groups.map(group=>`<div class="nav-group"><div class="nav-group-label">${group.group}</div>${group.items.map(item=>{
    const active=activeNavigationItem(item,role);
    return `<a href="${item.href}" class="${active?'active':''}" ${active?'aria-current="page"':''} title="${item.label}"><span class="nav-icon">${icons[item.icon]}</span><span class="nav-label">${item.label}</span></a>`;
  }).join('')}</div>`).join('');
}
const pageTitles={'index.html':'Home','dashboard.html':'Home','students.html':'Students','applications.html':'Applications','placement.html':'My Placement','placement-details.html':'My Placement','placement-management.html':'Placements','placement-search.html':'Placement search','organizations.html':'Organisations','supervisors.html':'Supervisors','live-tracking.html':'Live Tracking','visits.html':'Workplace visits','assessments.html':'Assessments','reports.html':'Reports','change-requests.html':'Change requests','settings.html':'Settings'};
function renderPortalShell({root,content,role='student',profile={},adminWorkspace=false,reveal=true}){
  if(!root)return;
  const isStudent=role==='student';
  const roleNames={admin:'Administrator',coordinator:'LEAP coordinator',supervisor:'Workplace supervisor',student:'Student'};
  const sidebarId=adminWorkspace?'admin-sidebar':'sidebar';
  const backdropId=adminWorkspace?'admin-backdrop':'backdrop';
  const shellId=adminWorkspace?'admin-shell':'app-shell';
  const menuId=adminWorkspace?'admin-menu':'menu-toggle';
  const profileLink=isStudent?'./dashboard.html?view=profile':role==='supervisor'?'./supervisors.html':'./admin.html';
  const homeLink=isStudent?'./dashboard.html':role==='supervisor'?'./placement-search.html':'./admin.html#overview';
  const navLabel=isStudent?'Student navigation':role==='supervisor'?'Supervisor navigation':role==='coordinator'?'Coordinator navigation':'Administration navigation';
  const portalLabel=isStudent?'Student portal':role==='supervisor'?'Supervisor portal':role==='coordinator'?'Coordinator portal':'Administration';
  const topActions=adminWorkspace
    ?`<div class="top-actions admin-top-right"><button class="top-search" type="button" id="admin-global-search" aria-label="Search students, placements and organisations">${icon('search')}<span>Search students, placements, organisations</span><kbd>⌘ K</kbd></button><button class="icon-button" type="button" aria-label="Notifications">${icons.bell}</button><span class="avatar" data-account-avatar></span></div>`
    :`<div class="top-actions"><button class="icon-button notification-button" type="button" aria-label="Notifications">${icons.bell}</button><a class="top-profile" href="${profileLink}" aria-label="Open profile"><span class="avatar" data-account-avatar></span><span class="top-profile-name" data-account-name></span></a></div>`;
  root.innerHTML=`<div class="shell ${isStudent?'is-student':'is-admin'}${adminWorkspace?' admin-shell':''}" id="${shellId}">
    <div class="${adminWorkspace?'admin-backdrop ':''}backdrop" id="${backdropId}"></div>
    <aside class="sidebar${adminWorkspace?' admin-sidebar':''}" id="${sidebarId}" aria-label="${navLabel}" aria-hidden="false">
      <div class="brand">
        <a href="${homeLink}" aria-label="Digital LEAP dashboard"><img class="brand-logo" src="./assets/brand/04-logo-light.svg" width="112" height="48" alt="Digital LEAP"></a>
        <a class="brand-mark-wrap" href="${homeLink}" aria-label="Digital LEAP dashboard"><img class="brand-mark" src="./assets/brand/03-logo-mark.svg" width="32" height="32" alt=""></a>
        <button class="icon-button sidebar-toggle" id="sidebar-toggle" type="button" aria-label="Collapse navigation" title="Collapse navigation">${icon('chevron')}</button>
      </div>
      <nav class="nav${adminWorkspace?' admin-nav':''}" aria-label="${navLabel}">${navigationMarkup(role)}</nav>
      <div class="sidebar-footer">
        <div class="help"><strong>LEAP office</strong>Need help with the programme?<a href="mailto:leap@limkokwing.edu.sl">leap@limkokwing.edu.sl</a></div>
        <div class="side-user"><span class="avatar" data-account-avatar></span><span class="side-user-copy"><strong data-account-name>Loading profile…</strong><small>${roleNames[role]||''}</small></span><button class="icon-button" type="button" data-signout aria-label="Sign out" title="Sign out">${icons.logout}</button></div>
      </div>
    </aside>
    <div class="main-wrap${adminWorkspace?' admin-main':''}">
      <header class="topbar${adminWorkspace?' admin-top':''}">
        <div class="topbar-left"><button class="icon-button mobile-toggle${adminWorkspace?' admin-mobile':''}" id="${menuId}" type="button" aria-label="Open navigation" aria-controls="${sidebarId}" aria-expanded="false">${icons.menu}</button><img class="topbar-brand" src="./assets/brand/03-logo-mark.svg" width="24" height="24" alt=""><span class="breadcrumbs">${portalLabel}</span></div>
        ${topActions}
      </header>
      <main class="content${adminWorkspace?' admin-content':''}">${content}${adminWorkspace?'<p class="admin-footnote">For programme support, contact the LEAP office.</p>':'<footer class="prototype">Digital LEAP · Limkokwing University of Creative Technology</footer>'}</main>
    </div>
    <nav class="bottom-nav" aria-label="${role==='student'?'Quick navigation':role==='supervisor'?'Supervisor quick navigation':role==='coordinator'?'Coordinator quick navigation':'Administration quick navigation'}">${navigationMarkup(role,true)}</nav>
  </div>`;
  const fullName=profile.full_name||'Digital LEAP user';
  const initials=fullName.split(/\s+/).filter(Boolean).slice(0,2).map(part=>part[0]).join('').toUpperCase();
  root.querySelectorAll('[data-account-name]').forEach(node=>{node.textContent=fullName});
  root.querySelectorAll('[data-account-avatar]').forEach(node=>{
    node.textContent=initials||'DL';
    if(profile.profile_picture_url?.startsWith('https://res.cloudinary.com/')){
      const image=document.createElement('img');
      image.src=profile.profile_picture_url;
      image.alt='';
      node.replaceChildren(image);
    }
  });
  root.querySelectorAll('.top-profile').forEach(node=>{
    node.href=profileLink;
    node.setAttribute('aria-label',isStudent?'Open profile':'Open account workspace');
  });
  root.querySelectorAll('.breadcrumbs').forEach(node=>{
    node.textContent=portalLabel;
  });
  const sidebar=root.querySelector(`#${sidebarId}`);
  sidebar?.setAttribute('aria-hidden',String(innerWidth<768));
  let collapsed=false;
  try{collapsed=localStorage.getItem('leap-sidebar-collapsed')==='true'}catch{}
  root.querySelector(`#${shellId}`)?.classList.toggle('is-collapsed',collapsed&&innerWidth>=1024);
  if(reveal)root.hidden=false;
}
window.digitalLeapRenderPortalShell=renderPortalShell;
function genericPage(type) {
  if (type === 'students.html') return `${pageHeading('Student management', 'Students in the placement demonstration.')}<section class="panel"><div class="panel-header"><h2>Student directory</h2></div><div class="table-wrap"><table><thead><tr><th>Student</th><th>Student ID</th><th>Email</th><th>Phone</th></tr></thead><tbody>${db.students.map(s => `<tr><td>${E(s.name)}</td><td>${E(s.id)}</td><td>${E(s.email)}</td><td>${E(s.phone)}</td></tr>`).join('')}</tbody></table></div></section>`;
  if (type === 'supervisors.html') return `${pageHeading('Supervisors', 'Manage workplace supervisor records.')}<div id="organization-workflow-root"><div class="empty" role="status">Loading supervisors…</div></div>`;
  if (type === 'reports.html') return `${pageHeading('My reports', 'Submit internship reports and review saved submissions.')}<div id="report-workflow-root"><div class="empty" role="status">Loading reports…</div></div>`;
  if (type === 'settings.html') return `${pageHeading('Settings', 'Manage demonstration preferences.')}<section class="panel"><div class="panel-body"><h2>Demo data</h2><p class="panel-subtitle">Resetting removes changes saved in this browser and restores the original fictional records.</p><button class="btn danger" id="reset-demo" style="margin-top:16px">Reset demonstration data</button></div></section>`;
  const names = { 'applications.html': 'Internship applications', 'visits.html': 'Workplace visits', 'assessments.html': 'Assessments' };
  return `${pageHeading(names[type] || 'Dashboard', 'This area is outside the placement module demonstration.')}<div class="notice">${E(names[type] || 'This module')} is not available here. Placement records are available in the placement management module.</div>${btn('Go to placement management', 'placement-management.html', 'primary')}`;
}
function studentView(view){const s=student('905001238'),p=db.placements.find(x=>x.studentId===s?.id),o=organization(p?.organizationId),l=locationFor(p?.locationId);const item=(k,v)=>`<div class="detail-item"><small>${E(k)}</small><strong>${E(v||'Not provided')}</strong></div>`;if(view==='profile')return `${pageHeading('My profile','Your student information on record.')}<section class="panel"><div class="panel-header"><h2>Student details</h2></div><div class="detail-block"><div class="detail-grid">${item('Full name',s?.name)}${item('Student ID',s?.id)}${item('Email',s?.email)}${item('Phone',s?.phone)}${item('Department',s?.department)}</div></div></section>`;if(view==='organization')return `${pageHeading('My organization','Your internship host and workplace location.')}<section class="panel"><div class="panel-header"><h2>${E(o?.name||'No organization assigned')}</h2></div><div class="detail-block"><div class="detail-grid">${item('Sector',o?.type)}${item('District',l?.district)}${item('Address',l?.address)}${item('Landmark',l?.landmark)}</div></div></section>`;if(view==='supervisor')return `${pageHeading('My supervisor','Your workplace supervisor’s contact information.')}<section class="panel"><div class="panel-header"><h2>Workplace supervisor</h2></div><div class="detail-block"><div class="detail-grid">${item('Name',p?.supervisorName)}${item('Organization',o?.name)}${item('Phone',p?.supervisorPhone)}${item('Email',p?.supervisorEmail)}</div></div></section>`;return `${pageHeading('Student dashboard','Your internship at a glance.') }<div class="welcome"><div><h2>Welcome back, ${E(s?.name?.split(' ')[0]||'student')}.</h2><p>Keep your placement details up to date and follow your internship progress.</p></div></div><div class="section-head"><div><h2>Your placement</h2><p>Information recorded for your internship</p></div></div><div class="stats">${stat('Placement status',badge(p?.status||'Not placed'),icons.file)}${stat('Organization',E(o?.name||'Not assigned'),icons.building)}${stat('Workplace visits',(db.visits||[]).filter(x=>x.studentId===s?.id).length,icons.pin)}${stat('Assessments',(db.assessments||[]).filter(x=>x.studentId===s?.id).length,icons.check)}</div><section class="panel" style="margin-top:20px"><div class="panel-header"><div><h2>Next steps</h2><p class="panel-subtitle">Review your placement information before submitting it to the LEAP office.</p></div>${btn('View placement','placement.html','primary')}</div></section>`}
function studentModule(type) {
  if (type === 'applications.html') return `${pageHeading('Internship applications', 'Apply for an internship and follow each review decision.')}<div id="application-workflow-root"><div class="empty" role="status">Loading applications…</div></div>`;
  const id = '905001238';
  const labels = { 'visits.html': 'Workplace visits', 'assessments.html': 'Assessments' };
  const key = { 'visits.html': 'visits', 'assessments.html': 'assessments' }[type];
  const records = (db[key] || []).filter(record => record.studentId === id);
  return `${pageHeading(labels[type], 'Your records for the internship programme.')}<section class="panel"><div class="panel-header"><h2>${labels[type]}</h2></div>${records.length ? `<div class="table-wrap"><table><thead><tr><th>Details</th><th>Status</th><th>Notes</th></tr></thead><tbody>${records.map(record => `<tr><td>${E(organization(record.organizationId)?.name || record.academicSupervisor || 'Internship record')}</td><td>${badge(record.status)}</td><td>${E(record.notes || record.result || '—')}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No records yet. Your LEAP office will update this section when information is available.</div>'}</section>`;
}
function studentDashboard(){
  const studentRecord=student('905001238');
  const placement=db.placements.find(record=>record.studentId===studentRecord?.id);
  const organizationRecord=organization(placement?.organizationId);
  const visits=(db.visits||[]).filter(record=>record.studentId===studentRecord?.id);
  const assessments=(db.assessments||[]).filter(record=>record.studentId===studentRecord?.id);
  const status=placement?.status||'Not placed';
  const stages=[
    ['Placement details','Add your host, role and internship dates.'],
    ['LEAP review','The LEAP office reviews your submitted details.'],
    ['Workplace preparation','Confirm your supervisor and first-day arrangements.'],
    ['Internship','Begin your workplace learning experience.']
  ];
  let stage=0;
  if(placement){
    if(status==='Submitted')stage=2;
    else if(status==='Approved')stage=placement.startDate&&placement.startDate<=today()?4:3;
    else stage=1;
  }
  const progress=stage/stages.length*100;
  const stageDescription=stage===0?'Add your placement details to get started.':status==='Returned for Changes'?'Update the details requested by the LEAP office.':`You are at ${stages[stage-1][0].toLowerCase()}.`;
  const nextStep=status==='Submitted'
    ?['Your placement is with the LEAP office','You can check the submitted information while it is being reviewed.','View submitted placement']
    :status==='Approved'
      ?['Prepare for your internship','Confirm your workplace details and keep your supervisor information close.','View internship details']
      :status==='Returned for Changes'
        ?['Update your placement details','Review the LEAP office notes, make the requested corrections and resubmit.','Update placement']
        :['Complete your placement details','Add your workplace, role and dates so the LEAP office can review your placement.','Continue placement'];
  const feedback=placement?.reviewComments||assessments.find(record=>record.notes)?.notes||'No feedback has been shared yet. Your LEAP office will add review notes here.';
  const recentActivity=(placement?.history||[]).slice(0,4);
  const displayDate=value=>{
    if(!value)return 'Date not recorded';
    const date=new Date(value.length===10?`${value}T12:00:00`:value);
    return Number.isNaN(date.getTime())?value:date.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
  };
  const activityMarkup=recentActivity.length
    ?recentActivity.map(record=>`<li class="student-activity"><span class="student-activity-dot" aria-hidden="true"></span><div><strong>${E(record.text||'Placement updated')}</strong><small>${E(displayDate(record.date))}</small></div></li>`).join('')
    :'<li class="student-activity-empty">There is no placement activity yet.</li>';
  const greeting=new Date().getHours()<12?'Good morning':new Date().getHours()<18?'Good afternoon':'Good evening';
  const name=studentRecord?.name?.split(' ')[0]||'student';
  return `${pageHeading('Student dashboard','Your internship at a glance.')}
    <section class="welcome student-welcome">
      <div><span class="welcome-kicker">YOUR INTERNSHIP JOURNEY</span><h2>${greeting}, ${E(name)}.</h2><p>Follow your placement progress and take the next step toward your internship.</p></div>
      ${btn(nextStep[2],'placement.html','primary')}
    </section>
    <section class="panel student-journey" aria-labelledby="journey-title">
      <div class="panel-header journey-header"><div><h2 id="journey-title">Your placement journey</h2><p class="panel-subtitle">${E(stageDescription)}</p></div>${badge(status)}</div>
      <div class="journey-layout">
        <div class="journey-arc" role="img" aria-label="${stage?`Step ${stage} of ${stages.length}`:'Placement not started'}">
          <svg viewBox="0 0 360 220" aria-hidden="true"><path class="journey-track" pathLength="100" d="M30 180 A150 150 0 0 1 330 180"></path><path class="journey-progress" pathLength="100" stroke-dasharray="${progress} 100" d="M30 180 A150 150 0 0 1 330 180"></path></svg>
          <div class="journey-center"><strong>${stage||0}<span> / ${stages.length}</span></strong><small>Journey stage</small></div>
        </div>
        <ol class="journey-steps">${stages.map(([label,description],index)=>`<li class="journey-step ${index+1<stage?'complete':index+1===stage?'current':'upcoming'}" ${index+1===stage?'aria-current="step"':''}><span class="journey-step-indicator">${index+1<stage?icon('check'):index+1}</span><span><strong>${label}</strong><small>${description}</small></span></li>`).join('')}</ol>
      </div>
    </section>
    <div class="section-head"><div><h2>At a glance</h2><p>Your current placement and programme activity</p></div></div>
    <div class="stats student-stats">
      ${stat('Placement status',badge(status),icons.file)}
      ${stat('Workplace host',E(organizationRecord?.name||'Not assigned'),icons.building)}
      ${stat('Workplace visits',visits.length,icons.pin)}
      ${stat('Assessments',assessments.length,icons.check)}
    </div>
    <div class="dashboard-grid student-dashboard-grid">
      <section class="panel"><div class="panel-header"><div><h2>Next step</h2><p class="panel-subtitle">A clear action to keep your placement moving.</p></div></div><div class="panel-body"><div class="next-step-card"><span>Recommended action</span><h3>${nextStep[0]}</h3><p>${nextStep[1]}</p>${btn(nextStep[2],'placement.html','primary')}</div></div></section>
      <section class="panel"><div class="panel-header"><div><h2>Feedback &amp; support</h2><p class="panel-subtitle">Review notes for your placement</p></div></div><div class="panel-body"><p class="feedback-copy">${E(feedback)}</p><a class="support-link" href="mailto:leap@limkokwing.edu.sl">Contact the LEAP office</a></div></section>
    </div>
    <section class="panel student-activity-panel"><div class="panel-header"><div><h2>Recent activity</h2><p class="panel-subtitle">Updates recorded for your placement</p></div><a class="text-link" href="placement.html">View placement</a></div><ol class="student-activity-list">${activityMarkup}</ol></section>`;
}
function render(){
  if(file==='login.html'||!appRoot)return;
  const activeFile=file==='index.html'?'dashboard.html':file;
  const title=pageTitles[activeFile]||'Home';
  let content;
  if(['index.html','dashboard.html'].includes(file)){content='<div id="student-account-root"><div class="empty" role="status">Loading your Supabase account…</div></div>'}
  else if(file==='placement.html')content=`${pageHeading('Placement information','Manage your internship placement details.')}<div id="placement-workflow-root"><div class="empty" role="status">Loading placement information…</div></div>`;
  else if(file==='placement-search.html')content=`${pageHeading('Placement search','Find placement records in Digital LEAP.')}<div id="placement-workflow-root"><div class="empty" role="status">Loading placements…</div></div>`;
  else if(file==='placement-management.html')content=`${pageHeading('Placement management','Review and manage student internship placements.')}<div id="placement-workflow-root"><div class="empty" role="status">Loading placements…</div></div>`;
  else if(file==='placement-details.html')content=`${pageHeading('Placement details','View your placement information.')}<div id="placement-workflow-root"><div class="empty" role="status">Loading placement details…</div></div>`;
  else if(file==='organizations.html')content=`${pageHeading('Organisations','Manage host organisations and their locations.')}<div id="organization-workflow-root"><div class="empty" role="status">Loading organisations…</div></div>`;
  else if(file==='live-tracking.html')content=`${pageHeading('Live Tracking','View locations shared by your assigned students.')}<div id="live-tracking-root"><div class="empty" role="status">Loading live locations…</div></div>`;
  else if(file==='change-requests.html')content=requestsPage();
  else if(['applications.html','visits.html','assessments.html','reports.html'].includes(file))content=file==='reports.html'?genericPage(file):studentModule(file);
  else content=genericPage(file);
  document.title=`${title} | Digital LEAP`;
  renderPortalShell({root:appRoot,content,role:'student',reveal:false});
  document.querySelectorAll('.content table').forEach(table=>{
    const labels=[...table.querySelectorAll('thead th')].map(cell=>cell.textContent.trim());
    table.querySelectorAll('tbody tr').forEach(row=>{
      [...row.children].forEach((cell,index)=>{if(cell.tagName==='TD')cell.setAttribute('data-label',labels[index]||'Details')});
    });
  });
}
render();
window.digitalLeapShowAuthError=message=>{
  const root=appRoot||document.getElementById('admin-app');
  if(!root)return;
  root.innerHTML=`<main class="content"><div class="notice warning" role="alert"></div></main>`;
  root.querySelector('[role="alert"]').textContent=message;
  root.hidden=false;
};
window.digitalLeapApplyRoleLayout=profile=>{
  const role=profile?.role;
  const roleNames={admin:'Administrator',coordinator:'LEAP coordinator',supervisor:'Workplace supervisor',student:'Student'};
  if(!roleNames[role]){
    window.digitalLeapShowAuthError('Your account role is not recognized. Contact the LEAP office.');
    return;
  }
  const shell=document.getElementById('app-shell');
  const sidebar=document.getElementById('sidebar');
  const nav=sidebar?.querySelector('.nav');
  const bottom=document.querySelector('.bottom-nav');
  const isStudent=role==='student';
  shell?.classList.toggle('is-student',isStudent);
  shell?.classList.toggle('is-admin',!isStudent);
  shell?.classList.toggle('is-supervisor',role==='supervisor');
  const navLabel=isStudent?'Student navigation':role==='supervisor'?'Supervisor navigation':role==='coordinator'?'Coordinator navigation':'Administration navigation';
  const portalLabel=isStudent?'Student portal':role==='supervisor'?'Supervisor portal':role==='coordinator'?'Coordinator portal':'Administration';
  sidebar?.setAttribute('aria-label',navLabel);
  if(nav){
    nav.setAttribute('aria-label',portalLabel);
    nav.innerHTML=navigationMarkup(role);
  }
  if(bottom){
    bottom.setAttribute('aria-label',role==='student'?'Quick navigation':role==='supervisor'?'Supervisor quick navigation':role==='coordinator'?'Coordinator quick navigation':'Administration quick navigation');
    bottom.innerHTML=navigationMarkup(role,true);
  }
  const fullName=profile.full_name||'Digital LEAP user';
  document.querySelectorAll('.side-user strong,.top-profile-name').forEach(node=>{node.textContent=fullName});
  document.querySelectorAll('.side-user small').forEach(node=>{node.textContent=roleNames[role]});
  const initials=fullName.split(/\s+/).filter(Boolean).slice(0,2).map(part=>part[0]).join('').toUpperCase();
  document.querySelectorAll('.side-user .avatar,.top-profile .avatar').forEach(node=>{
    node.textContent=initials||'DL';
    if(profile.profile_picture_url?.startsWith('https://res.cloudinary.com/')){
      const image=document.createElement('img');
      image.src=profile.profile_picture_url;
      image.alt='';
      node.replaceChildren(image);
    }
  });
  const profileLink=document.querySelector('.top-profile');
  if(profileLink){
    profileLink.href=isStudent?'./dashboard.html?view=profile':role==='supervisor'?'./supervisors.html':'./admin.html';
    profileLink.setAttribute('aria-label',isStudent?'Open profile':'Open account workspace');
  }
  const homeLink=isStudent?'./dashboard.html':role==='supervisor'?'./placement-search.html':'./admin.html#overview';
  document.querySelectorAll('.brand > a').forEach(home=>{home.href=homeLink});
  document.querySelectorAll('.breadcrumbs').forEach(node=>{
    node.textContent=portalLabel;
  });
  if(isStudent&&(location.pathname.split('/').filter(Boolean).pop()||'').replace(/\.html$/i,'')==='placement-search'){
    const heading=document.querySelector('.content .page-heading h1');
    const description=document.querySelector('.content .page-heading p');
    if(heading)heading.textContent='Find host organisations';
    if(description)description.textContent='Search active organisations registered with the LEAP office.';
  }
  if(sidebar)sidebar.setAttribute('aria-hidden',String(innerWidth<768));
  if(appRoot)appRoot.hidden=false;
};
document.addEventListener('click',event=>{
  const target=event.target.closest('button,a,.backdrop');
  if(!target)return;
  const sidebar=document.getElementById('sidebar')||document.getElementById('admin-sidebar');
  const backdrop=document.getElementById('backdrop')||document.getElementById('admin-backdrop');
  const shell=document.getElementById('app-shell')||document.getElementById('admin-shell');
  const menuToggle=document.getElementById('menu-toggle')||document.getElementById('admin-menu');
  if(target.id==='menu-toggle'){
    queueMicrotask(()=>{
      const open=sidebar.classList.contains('open');
      sidebar.setAttribute('aria-hidden',String(innerWidth<768&&!open));
      menuToggle?.setAttribute('aria-expanded',String(open));
      menuToggle?.setAttribute('aria-label',open?'Close navigation':'Open navigation');
      if(open)sidebar.querySelector('.nav a')?.focus();
    });
  }
  if(target.id==='admin-menu'){
    const open=sidebar.classList.toggle('open');
    backdrop.classList.toggle('open',open);
    sidebar.setAttribute('aria-hidden',String(innerWidth<768&&!open));
    menuToggle.setAttribute('aria-expanded',String(open));
    menuToggle.setAttribute('aria-label',open?'Close navigation':'Open navigation');
    if(open)sidebar.querySelector('.nav a')?.focus();
  }
  if(target.id==='sidebar-toggle'){
    const collapsed=shell.classList.toggle('is-collapsed');
    try{localStorage.setItem('leap-sidebar-collapsed',String(collapsed))}catch{}
    target.setAttribute('aria-label',collapsed?'Expand navigation':'Collapse navigation');
    target.setAttribute('title',collapsed?'Expand navigation':'Collapse navigation');
  }
  if(target.id==='backdrop'||target.id==='admin-backdrop'){
    sidebar.classList.remove('open');backdrop.classList.remove('open');sidebar.setAttribute('aria-hidden',String(innerWidth<768));
    menuToggle?.setAttribute('aria-expanded','false');
    menuToggle?.setAttribute('aria-label','Open navigation');
  }
  if(target.hasAttribute('data-signout')){event.preventDefault();window.digitalLeapSignOut?.()}
});
document.addEventListener('keydown',event=>{
  const sidebar=document.getElementById('sidebar')||document.getElementById('admin-sidebar');
  const backdrop=document.getElementById('backdrop')||document.getElementById('admin-backdrop');
  const menuToggle=document.getElementById('menu-toggle')||document.getElementById('admin-menu');
  if(!sidebar?.classList.contains('open'))return;
  if(event.key==='Escape'){sidebar.classList.remove('open');backdrop?.classList.remove('open');sidebar.setAttribute('aria-hidden',String(innerWidth<768));menuToggle?.setAttribute('aria-expanded','false');menuToggle?.setAttribute('aria-label','Open navigation');menuToggle?.focus()}
  if(event.key==='Tab'&&innerWidth<1024){
    const focusable=[...sidebar.querySelectorAll('a,button')].filter(item=>item.offsetParent!==null);
    const first=focusable[0],last=focusable.at(-1);
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}
  }
});
window.addEventListener('resize',()=>{
  const sidebar=document.getElementById('sidebar')||document.getElementById('admin-sidebar');
  const shell=document.getElementById('app-shell')||document.getElementById('admin-shell');
  const backdrop=document.getElementById('backdrop')||document.getElementById('admin-backdrop');
  if(!sidebar||!shell)return;
  if(innerWidth>=768&&sidebar.classList.contains('open')){
    sidebar.classList.remove('open');
    backdrop?.classList.remove('open');
    const menuToggle=document.getElementById('menu-toggle')||document.getElementById('admin-menu');
    menuToggle?.setAttribute('aria-expanded','false');
    menuToggle?.setAttribute('aria-label','Open navigation');
  }
  if(innerWidth>=1024){
    let collapsed=false;
    try{collapsed=localStorage.getItem('leap-sidebar-collapsed')==='true'}catch{}
    shell.classList.toggle('is-collapsed',collapsed);
  }else{
    shell.classList.remove('is-collapsed');
  }
  sidebar.setAttribute('aria-hidden',String(innerWidth<768&&!sidebar.classList.contains('open')));
});
document.addEventListener('click',event=>{const t=event.target.closest('button, a');if(!t)return;if(t.id==='admin-entry')setRole('Administrator');if(t.id==='menu-toggle'){const sidebar=document.getElementById('sidebar'),backdrop=document.getElementById('backdrop');sidebar.classList.toggle('open');backdrop.classList.toggle('open');t.setAttribute('aria-expanded',sidebar.classList.contains('open'))}if(t.hasAttribute('data-close-modal'))document.getElementById('modal').close();if(t.id==='save-draft')collectPlacement(document.getElementById('placement-form'),false);if(t.id==='clear-search'){document.getElementById('placement-query').value='';document.getElementById('search-results').innerHTML='<div class="empty">Search for a student or organization to see results here.</div>';document.getElementById('search-count').textContent='Enter a search term to find a placement.'}if(t.dataset.approve){modal('Approve placement','<p>Approve this placement? The record will be locked for the student.</p>',`<button class="btn" data-close-modal>Cancel</button><button class="btn primary" data-confirm-approve="${E(t.dataset.approve)}">Approve placement</button>`)}if(t.dataset.confirmApprove){document.getElementById('modal').close();changeStatus(t.dataset.confirmApprove,'Approved')}if(t.dataset.return){modal('Return for changes','<p>Explain what the student needs to correct.</p><label for="review-comments">Review comments</label><textarea id="review-comments" required></textarea>',`<button class="btn" data-close-modal>Cancel</button><button class="btn primary" data-confirm-return="${E(t.dataset.return)}">Return placement</button>`)}if(t.dataset.confirmReturn){const comments=document.getElementById('review-comments').value.trim();if(!comments){document.getElementById('review-comments').focus();return}document.getElementById('modal').close();changeStatus(t.dataset.confirmReturn,'Returned for Changes',comments)}if(t.dataset.requestChange)requestChange(t.dataset.requestChange);if(t.id==='submit-request'){const changes=document.getElementById('requestedChanges').value.trim(),reason=document.getElementById('changeReason').value.trim();if(!changes||!reason){notify('Please provide the requested changes and a reason.');return}db.requests.push({id:uid('r'),placementId:t.dataset.id,changes,reason,status:'Pending',createdAt:today()});saveData();document.getElementById('modal').close();notify('Change request sent for review.')}if(t.dataset.reviewRequest&&isReviewer()){const r=db.requests.find(x=>x.id===t.dataset.reviewRequest);if(r&&r.status==='Pending'){r.status=t.dataset.decision;const p=db.placements.find(x=>x.id===r.placementId);if(p){p.history.unshift({text:'Change request '+r.status.toLowerCase()+' by '+getRole()+': '+r.changes,date:today()});if(r.status==='Approved'){p.status='Returned for Changes';p.reviewComments='Your change request was approved. Please update and resubmit your placement.'}}saveData();render();notify('Change request '+r.status.toLowerCase()+'.')}}if(t.id==='add-organization')orgEditor();if(t.dataset.orgEdit)orgEditor(t.dataset.orgEdit);if(t.dataset.orgView)orgDetails(t.dataset.orgView);if(t.id==='reset-demo'&&confirm('Reset all demonstration data in this browser?')){db=structuredClone(seedData);saveData();render();notify('Demonstration data reset.')}});
document.addEventListener('change',event=>{const t=event.target;if(t.id==='role-switch'){setRole(t.value);if(t.value!=='Student'){location.href='admin.html';return}render();notify('Account role changed.')}if(t.id==='status-filter')document.getElementById('management-results').innerHTML=recordsTable(db.placements.filter(p=>!t.value||p.status===t.value));if(t.id==='existingOrg'){const o=organization(t.value),l=db.locations.find(x=>x.organizationId===t.value);document.getElementById('orgName').value=o?.name||'';document.getElementById('orgName').readOnly=!!o;document.getElementById('orgType').value=o?.type||'';['district','address','landmark','gps'].forEach(k=>document.getElementById(k).value=l?.[k]||'')}});
document.addEventListener('input',event=>{if(event.target.id==='org-search'){const q=event.target.value.trim().toLowerCase();document.getElementById('org-results').innerHTML=organizationTable(db.organizations.filter(o=>(o.name+' '+o.type).toLowerCase().includes(q)))}});
document.addEventListener('submit',event=>{event.preventDefault();const form=event.target;if(form.id==='login-form'){setRole(document.getElementById('login-role').value);location.href=getRole()==='Student'?'dashboard.html':'admin.html'}if(form.id==='placement-form')collectPlacement(form,true);if(form.id==='search-form'){const q=document.getElementById('placement-query').value.trim().toLowerCase();if(!q){document.getElementById('search-results').innerHTML='<div class="empty">Enter a search term to find a placement.</div>';return}const results=db.placements.filter(p=>[student(p.studentId)?.name,p.studentId,organization(p.organizationId)?.name,p.jobTitle].some(v=>(v||'').toLowerCase().includes(q)));document.getElementById('search-results').innerHTML=recordsTable(results);document.getElementById('search-count').textContent=`${results.length} matching placement${results.length===1?'':'s'}`};if(form.id==='org-form'){if(!form.reportValidity())return;const d=Object.fromEntries(new FormData(form)),id=document.querySelector('[data-org-id]').dataset.orgId;let o=organization(id);if(o){o.name=d.name;o.type=d.type;const l=db.locations.find(x=>x.organizationId===o.id);if(l)Object.assign(l,{district:d.district,address:d.address,landmark:d.landmark})}else{o={id:uid('o'),name:d.name,type:d.type};db.organizations.push(o);db.locations.push({id:uid('l'),organizationId:o.id,district:d.district,address:d.address,landmark:d.landmark,gps:''})}saveData();document.getElementById('modal').close();render();notify('Organization saved.')}});
