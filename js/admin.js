const esc = escapeHtml;
const adminApp = document.getElementById('admin-app');
if (adminApp) adminApp.hidden = true;
const adminIcon=name=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="./assets/icons/sprite.svg#${name}"></use></svg>`;
const adminSections=[
  ['overview','Dashboard','home','OVERVIEW'],
  ['students','Students','students','PEOPLE'],
  ['applications','Applications','applications','PEOPLE'],
  ['placements','Placements','placement','PLACEMENTS'],
  ['organizations','Organisations','organization','PLACEMENTS'],
  ['supervisors','Supervisors','supervisor','PLACEMENTS'],
  ['visits','Workplace visits','visits','OVERSIGHT'],
  ['assessments','Assessments','assessments','OVERSIGHT'],
  ['reports','Reports and analytics','reports','OVERSIGHT'],
  ['change-requests','Change requests','requests','SYSTEM'],
  ['users','Users & roles','users','SYSTEM'],
  ['activity','Audit log','audit','SYSTEM']
];
const sectionCopy={
  overview:'Review the programme workload and placement activity.',
  students:'Find and maintain student records.',
  applications:'Track student internship applications.',
  placements:'Review submitted placements and decisions.',
  organizations:'Maintain organizations hosting students.',
  supervisors:'Manage workplace supervisors.',
  visits:'Coordinate workplace visits.',
  assessments:'Review placement assessments.',
  reports:'Explore placement and assessment records.',
  'change-requests':'Review requests to update approved placements.',
  users:'Manage institutional roles and access.',
  activity:'Review changes recorded in the audit history.'
};
const sample = {
  applications:[{id:'a1',studentId:'905001235',organizationId:'o2',status:'Under review',date:'2026-01-16',notes:'Finance internship application submitted.'},{id:'a2',studentId:'905001237',organizationId:'o1',status:'Accepted',date:'2026-01-08',notes:'Accepted for marketing placement.'}],
  supervisors:[{id:'s1',name:'Ibrahim Bah',organizationId:'o1',phone:'+232 76 123 456',email:'ibrahim.bah@orange.sl'},{id:'s2',name:'Fatmata Johnson',organizationId:'o2',phone:'+232 76 345 456',email:'fatmata@example.com'}],
  visits:[{id:'v1',studentId:'905001234',organizationId:'o1',academicSupervisor:'Dr. Mariama Davies',date:'2026-03-12',status:'Completed',notes:'Student is progressing well with the IT support team.'},{id:'v2',studentId:'905001235',organizationId:'o2',academicSupervisor:'Mr. Abdul Turay',date:'2026-04-03',status:'Scheduled',notes:'Initial workplace visit.'}],
  assessments:[{id:'as1',studentId:'905001234',academicSupervisor:'Dr. Mariama Davies',status:'Completed',result:'Pass',notes:'All required assessment components completed.'},{id:'as2',studentId:'905001235',academicSupervisor:'Mr. Abdul Turay',status:'Pending',result:'Not yet available',notes:'Awaiting workplace assessment.'}],
  users:[{id:'u1',name:'LEAP Office',email:'leap@limkokwing.edu.sl',role:'Administrator',status:'Active'},{id:'u2',name:'Mariama Davies',email:'mariama.davies@limkokwing.edu.sl',role:'LEAP Coordinator',status:'Active'},{id:'u3',name:'Abdul Conteh',email:'abdul.conteh@limkokwing.edu.sl',role:'Student',status:'Active'}],
  activity:[{id:'log1',actor:'LEAP Coordinator',action:'Placement approved',record:'Mamadu Kamara',date:'2026-01-08',description:'Approved the student’s placement with Orange SL.'},{id:'log2',actor:'Hawa Bangura',action:'Placement submitted',record:'905001235',date:'2026-01-18',description:'Submitted placement information for review.'},{id:'log3',actor:'LEAP Coordinator',action:'Placement returned',record:'Ibrahim Sesay',date:'2026-01-19',description:'Requested clarification of day-to-day responsibilities.'}],
  settings:{university:'Limkokwing University of Creative Technology',session:'2025 / 2026',applicationDeadline:'2026-04-30',notifications:'Enabled',contact:'leap@limkokwing.edu.sl'}
};
for (const [key,value] of Object.entries(sample)) if (db[key] == null) db[key]=structuredClone(value);
saveData();
const studentName=id=>student(id)?.name || 'Unknown student';
const orgName=id=>organization(id)?.name || 'Not assigned';
const placementFor=id=>db.placements.find(p=>p.studentId===id);
const status=s=>`<span class="admin-status ${esc(String(s||'Pending').toLowerCase().replaceAll(' ','-'))}">${esc(s||'Pending')}</span>`;
const fmtDate=d=>{if(!d)return '—';const date=new Date(d.length===10?d+'T12:00:00':d);return isNaN(date)?esc(d):date.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',...(d.length>10?{hour:'2-digit',minute:'2-digit'}:{})})};
const currentSection=()=>{const name=location.hash.slice(1)||'overview';return adminSections.some(x=>x[0]===name)?name:'overview'};
function log(action,record,description){db.activity.unshift({id:uid('log'),actor:getRole()==='Student'?'Administrator':getRole(),action,record,date:new Date().toISOString(),description});saveData()}
function toast(message){const el=document.getElementById('toast');el.textContent=message;el.classList.add('show');clearTimeout(window.adminToast);window.adminToast=setTimeout(()=>el.classList.remove('show'),3500)}
function dialog(title,body,footer='<button class="btn" type="button" data-close>Close</button>'){document.getElementById('dialog-content').innerHTML=`<div class="modal-header"><h2 id="dialog-title">${esc(title)}</h2><button class="icon-button" type="button" data-close aria-label="Close">×</button></div><div class="modal-body admin-dialog-body">${body}</div><div class="modal-actions">${footer}</div>`;document.getElementById('admin-dialog').showModal()}
const title=(name,action='')=>`<div class="admin-title"><div><div class="admin-kicker">Digital LEAP / Administration</div><h1>${esc(name)}</h1><p>${esc(sectionCopy[currentSection()]||'')}</p></div>${action}</div>`;
const panel=(heading,sub,body,action='')=>`<section class="admin-panel"><div class="admin-panel-head"><div><h2>${esc(heading)}</h2><p>${esc(sub)}</p></div>${action}</div>${body}</section>`;
const table=(heads,rows)=>`<div class="table-wrap"><table><thead><tr>${heads.map(h=>`<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.join(''):`<tr><td colspan="${heads.length}"><div class="admin-empty">No records found. Try another search or add a record.</div></td></tr>`}</tbody></table></div>`;
const actions=(type,id)=>`<div class="admin-row-actions"><button data-view="${type}" data-id="${esc(id)}">View</button><button data-edit="${type}" data-id="${esc(id)}">Edit</button></div>`;
const bar=(name,count,max)=>`<div class="admin-bar-row"><span>${esc(name)}</span><div class="admin-track"><div class="admin-bar" style="width:${max?Math.round(count/max*100):0}%"></div></div><strong>${count}</strong></div>`;
function metrics(){const now=today();return [ ['Registered students',db.students.length,'Student records'],['Internship placements',db.placements.length,'All placement records'],['Organizations',db.organizations.length,'Registered hosts'],['Pending approvals',db.placements.filter(p=>p.status==='Submitted').length,'Awaiting review'],['Approved placements',db.placements.filter(p=>p.status==='Approved').length,'Approved by the LEAP office'],['Returned placements',db.placements.filter(p=>p.status==='Returned for Changes').length,'Corrections requested'],['Active internships',db.placements.filter(p=>p.status==='Approved'&&p.startDate<=now&&p.endDate>=now).length,'Within placement dates'],['Completed internships',db.placements.filter(p=>p.status==='Approved'&&p.endDate&&p.endDate<now).length,'Past placement end date'] ]}
function overview(){const m=metrics(), counts=['Draft','Submitted','Approved','Returned for Changes'].map(s=>[s,db.placements.filter(p=>p.status===s).length]), max=Math.max(1,...counts.map(x=>x[1]));const recent=db.placements.slice(0,5).map(p=>`<tr><td><strong>${esc(studentName(p.studentId))}</strong><small>${esc(p.studentId)}</small></td><td>${esc(orgName(p.organizationId))}</td><td>${esc(p.jobTitle||'—')}</td><td>${status(p.status)}</td><td><button class="admin-link" data-placement="${esc(p.id)}">Review</button></td></tr>`);return `${title('Programme overview',`<span class="date">${new Date().toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'})}</span>`)}<div class="admin-banner"><strong>Welcome to the LEAP office.</strong> Review placement submissions and keep the internship programme moving.</div><div class="admin-stats">${m.map(([label,n,note])=>`<div class="admin-stat"><span>${esc(label)}</span><strong>${n}</strong><small>${esc(note)}</small></div>`).join('')}</div><div class="admin-grid">${panel('Recent placements','Latest student placement records',table(['Student','Organization','Role','Status',''],recent),'<a class="admin-link" href="#placements">View all →</a>')}${panel('Placement status','Distribution across all placement records',`<div class="admin-panel-body">${counts.map(([s,n])=>bar(s,n,max)).join('')}<p class="admin-note">Counts update as placements are reviewed.</p></div>`)}</div>${panel('Recent activity','Updates from the demonstration programme',`<div class="admin-panel-body">${db.activity.slice(0,4).map(a=>`<div class="admin-activity"><span class="admin-activity-dot"></span><div><p><strong>${esc(a.action)}</strong> · ${esc(a.record)}</p><small>${esc(a.actor)} · ${fmtDate(a.date)}</small></div></div>`).join('')||'<div class="admin-empty">No activity yet.</div>'}</div>`,'<a class="admin-link" href="#activity">View activity →</a>')}`}
const fields = {
 students:[['id','Student ID','text'],['name','Full name','text'],['email','Email','email'],['phone','Phone','tel'],['department','Department','text'],['accountStatus','Account status','select',['Active','Inactive']]],
 organizations:[['name','Organization name','text'],['type','Sector','text'],['district','District','text'],['address','Street address','text'],['landmark','Landmark','text']],
 supervisors:[['name','Supervisor name','text'],['organizationId','Organization','organization'],['phone','Phone','tel'],['email','Email','email']],
 applications:[['studentId','Student','student'],['organizationId','Organization','organization'],['status','Application status','select',['Submitted','Under review','Accepted','Rejected']],['date','Application date','date'],['notes','Application notes','textarea']],
 visits:[['studentId','Student','student'],['organizationId','Organization','organization'],['academicSupervisor','Academic supervisor','text'],['date','Visit date','date'],['status','Visit status','select',['Scheduled','Completed','Cancelled']],['notes','Visit notes','textarea']],
 assessments:[['studentId','Student','student'],['academicSupervisor','Academic supervisor','text'],['status','Assessment status','select',['Pending','In progress','Completed']],['result','Final result','text'],['notes','Assessment notes','textarea']],
 users:[['name','Full name','text'],['email','Email','email'],['role','Role','select',['Administrator','LEAP Coordinator','HOD','Academic Supervisor','Student']],['status','Account status','select',['Active','Inactive']]]
};
const singular={students:'student',organizations:'organization',supervisors:'supervisor',applications:'application',visits:'visit',assessments:'assessment',users:'user'};
function optionsFor(type){return type==='student'?db.students.map(s=>[s.id,`${s.name} · ${s.id}`]):db.organizations.map(o=>[o.id,o.name])}
function inputField([key,label,type,choices],record,isEditing=false){let value=record?.[key]||'';if(key==='accountStatus'&&!value)value='Active';const attr=`id="field-${esc(key)}" name="${esc(key)}"`;if(type==='select'||type==='student'||type==='organization'){const opts=type==='select'?choices.map(c=>[c,c]):optionsFor(type);return `<div><label for="field-${esc(key)}">${esc(label)}</label><select ${attr} required><option value="">Select ${esc(label.toLowerCase())}</option>${opts.map(([v,l])=>`<option value="${esc(v)}" ${String(v)===String(value)?'selected':''}>${esc(l)}</option>`).join('')}</select></div>`}if(type==='textarea')return `<div class="wide"><label for="field-${esc(key)}">${esc(label)}</label><textarea ${attr}>${esc(value)}</textarea></div>`;return `<div><label for="field-${esc(key)}">${esc(label)}</label><input ${attr} type="${type}" value="${esc(value)}" ${['phone','department','landmark','notes','result'].includes(key)?'':'required'} ${key==='id'&&isEditing?'readonly':''}></div>`}
function editor(type,id=''){const record=id?db[type].find(x=>x.id===id):undefined;let data=record?{...record}:{};if(type==='organizations'&&record){const loc=db.locations.find(x=>x.organizationId===record.id);Object.assign(data,{district:loc?.district||'',address:loc?.address||'',landmark:loc?.landmark||''})}dialog(`${record?'Edit':'Add'} ${singular[type]}`,`<form id="record-form" data-type="${type}" data-id="${esc(id)}"><div class="admin-form-grid">${fields[type].map(f=>inputField(f,data,Boolean(record))).join('')}</div></form>`,`<button class="btn" type="button" data-close>Cancel</button><button class="btn primary" type="submit" form="record-form">Save ${singular[type]}</button>`)}
function showRecord(type,id){const r=db[type].find(x=>x.id===id);if(!r)return;let html=fields[type].map(([key,label])=>{let value=r[key];if(key==='studentId')value=`${studentName(value)} (${value})`;if(key==='organizationId')value=orgName(value);if(type==='organizations'&&['district','address','landmark'].includes(key))value=db.locations.find(l=>l.organizationId===r.id)?.[key];return `<div class="detail-item"><small>${esc(label)}</small><strong>${esc(value||'—')}</strong></div>`}).join('');if(type==='students'){const p=placementFor(id);html+=`<div class="detail-item"><small>Placement</small><strong>${esc(p?`${orgName(p.organizationId)} · ${p.status}`:'Not yet placed')}</strong></div>`}if(type==='organizations'){html+=`<div class="detail-item"><small>Students placed</small><strong>${esc(db.placements.filter(p=>p.organizationId===id).map(p=>studentName(p.studentId)).join(', ')||'None')}</strong></div><div class="detail-item"><small>Supervisors</small><strong>${esc(db.supervisors.filter(s=>s.organizationId===id).map(s=>s.name).join(', ')||'None')}</strong></div>`}if(type==='supervisors')html+=`<div class="detail-item"><small>Assigned students</small><strong>${esc(db.placements.filter(p=>p.supervisorEmail&&p.supervisorEmail===r.email).map(p=>studentName(p.studentId)).join(', ')||'None')}</strong></div>`;if(type==='applications')html+=`<div class="detail-item"><small>Application history</small><strong>${esc((r.history||[]).map(h=>`${h.status} · ${fmtDate(h.date)}`).join(' / ')||`${r.status} · ${fmtDate(r.date)}`)}</strong></div>`;dialog(`${singular[type][0].toUpperCase()+singular[type].slice(1)} details`,`<div class="detail-grid">${html}</div>`,`<button class="btn" data-close>Close</button><button class="btn primary" data-edit="${type}" data-id="${esc(id)}">Edit record</button>`)}
function rowsFor(type,query=''){const q=query.toLowerCase();return db[type].filter(r=>JSON.stringify(r).toLowerCase().includes(q)||orgName(r.organizationId).toLowerCase().includes(q)||studentName(r.studentId).toLowerCase().includes(q)).map(r=>{if(type==='students'){const p=placementFor(r.id);return `<tr><td>${esc(r.id)}</td><td><strong>${esc(r.name)}</strong></td><td>${esc(r.email)}</td><td>${esc(r.department||'Not specified')}</td><td>${status(p?.status||'Not placed')}</td><td>${actions(type,r.id)}</td></tr>`}if(type==='organizations'){const loc=db.locations.find(l=>l.organizationId===r.id);return `<tr><td><strong>${esc(r.name)}</strong></td><td>${esc(r.type)}</td><td>${esc(loc?.district||'—')}</td><td>${db.placements.filter(p=>p.organizationId===r.id).length}</td><td>${actions(type,r.id)}</td></tr>`}if(type==='supervisors')return `<tr><td><strong>${esc(r.name)}</strong></td><td>${esc(orgName(r.organizationId))}</td><td>${esc(r.phone)}</td><td>${esc(r.email)}</td><td>${db.placements.filter(p=>p.supervisorEmail&&p.supervisorEmail===r.email).length}</td><td>${actions(type,r.id)}</td></tr>`;if(type==='applications')return `<tr><td><strong>${esc(studentName(r.studentId))}</strong></td><td>${esc(orgName(r.organizationId))}</td><td>${fmtDate(r.date)}</td><td>${status(r.status)}</td><td>${actions(type,r.id)}</td></tr>`;if(type==='visits')return `<tr><td><strong>${esc(studentName(r.studentId))}</strong></td><td>${esc(orgName(r.organizationId))}</td><td>${esc(r.academicSupervisor)}</td><td>${fmtDate(r.date)}</td><td>${status(r.status)}</td><td>${actions(type,r.id)}</td></tr>`;if(type==='assessments')return `<tr><td><strong>${esc(studentName(r.studentId))}</strong></td><td>${esc(r.academicSupervisor)}</td><td>${status(r.status)}</td><td>${esc(r.result||'—')}</td><td>${actions(type,r.id)}</td></tr>`;return `<tr><td><strong>${esc(r.name)}</strong></td><td>${esc(r.email)}</td><td>${esc(r.role)}</td><td>${status(r.status)}</td><td>${actions(type,r.id)}</td></tr>`})}
const heads={students:['Student ID','Full name','Email','Department','Placement status','Actions'],organizations:['Organization','Sector','District','Students','Actions'],supervisors:['Supervisor','Organization','Phone','Email','Assigned students','Actions'],applications:['Applicant','Organization','Date','Status','Actions'],visits:['Student','Organization','Academic supervisor','Visit date','Status','Actions'],assessments:['Student','Academic supervisor','Status','Final result','Actions'],users:['Name','Email','Role','Account status','Actions']};
function collection(type){const name=adminSections.find(x=>x[0]===type)[1];return `${title(name,`<button class="btn primary" data-add="${type}">+ Add ${singular[type]}</button>`)}${panel(name,`${db[type].length} record${db[type].length===1?'':'s'} in the demonstration`,`<div id="collection-results">${table(heads[type],rowsFor(type))}</div>`,`<div class="admin-tools"><label class="sr-only" for="collection-search">Search ${esc(name)}</label><input id="collection-search" type="search" placeholder="Search ${esc(name.toLowerCase())}"></div>`)}`}
function placementRows(query='',filter=''){return db.placements.filter(p=>[studentName(p.studentId),p.studentId,orgName(p.organizationId),p.jobTitle].some(v=>String(v||'').toLowerCase().includes(query.toLowerCase()))&&(!filter||p.status===filter)).map(p=>`<tr><td><strong>${esc(studentName(p.studentId))}</strong><small>${esc(p.studentId)}</small></td><td>${esc(orgName(p.organizationId))}</td><td>${esc(p.jobTitle||'—')}</td><td>${fmtDate(p.startDate)}</td><td>${status(p.status)}</td><td><button class="admin-link" data-placement="${esc(p.id)}">View & review</button></td></tr>`)}
function placements(){return `${title('Placement management')}${panel('Placement records','Search and review all submitted placements',`<div id="placement-results">${table(['Student','Organization','Role','Start date','Status','Actions'],placementRows())}</div>`,`<div class="admin-tools"><label class="sr-only" for="placement-search-admin">Search placements</label><input id="placement-search-admin" type="search" placeholder="Search placements"><label class="sr-only" for="placement-filter-admin">Filter by status</label><select id="placement-filter-admin"><option value="">All statuses</option>${['Draft','Submitted','Approved','Returned for Changes'].map(s=>`<option>${s}</option>`).join('')}</select></div>`)}`;}
function placementDetails(id){const p=db.placements.find(x=>x.id===id);if(!p)return;const loc=locationFor(p.locationId),history=p.history||[];dialog('Placement details',`<div class="detail-grid">${[['Student',studentName(p.studentId)],['Student ID',p.studentId],['Organization',orgName(p.organizationId)],['Location',loc?.address],['District',loc?.district],['Job title',p.jobTitle],['Department',p.department],['Dates',`${fmtDate(p.startDate)} – ${fmtDate(p.endDate)}`],['Supervisor',p.supervisorName],['Status',p.status],['Responsibilities',p.description],['Review comments',p.reviewComments]].map(([k,v])=>`<div class="detail-item"><small>${esc(k)}</small><strong>${esc(v||'—')}</strong></div>`).join('')}</div><h3>Approval history</h3>${history.length?history.map(h=>`<p>${esc(h.text)} <small>· ${fmtDate(h.date)}</small></p>`).join(''):'<p>No history recorded.</p>'}`,p.status==='Submitted'?`<button class="btn" data-close>Close</button><button class="btn" data-return-placement="${esc(p.id)}">Return for changes</button><button class="btn primary" data-approve-placement="${esc(p.id)}">Approve placement</button>`:'<button class="btn" data-close>Close</button>')}
function reviewPlacement(id,newStatus,comments=''){const p=db.placements.find(x=>x.id===id);if(!p||p.status!=='Submitted')return;p.status=newStatus;p.reviewComments=comments;if(newStatus==='Approved')p.approvedAt=today();p.history=p.history||[];p.history.unshift({text:newStatus==='Approved'?`Placement approved by ${getRole()}`:`Returned for changes: ${comments}`,date:today()});log(newStatus==='Approved'?'Placement approved':'Placement returned',studentName(p.studentId),comments||`Placement at ${orgName(p.organizationId)} approved.`);document.getElementById('admin-dialog').close();renderAdmin();toast(newStatus==='Approved'?'Placement approved.':'Placement returned for corrections.')}
function reports(){const orgs=db.organizations.map(o=>[o.name,db.placements.filter(p=>p.organizationId===o.id).length]).filter(x=>x[1]), districts=[...new Set(db.locations.map(l=>l.district).filter(Boolean))].map(d=>[d,db.placements.filter(p=>locationFor(p.locationId)?.district===d).length]).filter(x=>x[1]),m=metrics();return `${title('Reports and analytics','<button class="btn primary" id="export-report">Export placements CSV</button>')}<div class="admin-stats">${[m[1],m[3],m[6],m[7]].map(([label,n,note])=>`<div class="admin-stat"><span>${esc(label)}</span><strong>${n}</strong><small>${esc(note)}</small></div>`).join('')}</div><div class="admin-grid">${panel('Placements by organization','All recorded placements',`<div class="admin-panel-body">${orgs.map(([n,c])=>bar(n,c,Math.max(1,...orgs.map(x=>x[1])))).join('')||'<p>No placement records.</p>'}</div>`)}${panel('Placements by district','Based on organization locations',`<div class="admin-panel-body">${districts.map(([n,c])=>bar(n,c,Math.max(1,...districts.map(x=>x[1])))).join('')||'<p>No district records.</p>'}</div>`)}</div><div class="admin-grid">${panel('Approval statistics','Current placement review status',`<div class="admin-panel-body admin-report-list">${['Submitted','Approved','Returned for Changes','Draft'].map(s=>`<div class="admin-report-item"><span>${esc(s)}</span><strong>${db.placements.filter(p=>p.status===s).length}</strong></div>`).join('')}</div>`)}${panel('Assessment summary','Assessment outcomes recorded',`<div class="admin-panel-body admin-report-list">${['Pending','In progress','Completed'].map(s=>`<div class="admin-report-item"><span>${esc(s)}</span><strong>${db.assessments.filter(a=>a.status===s).length}</strong></div>`).join('')}</div>`)}</div>`}
function activity(){return `${title('System activity')}${panel('Activity log','Actions recorded in this browser',`<div id="activity-results">${activityTable('')}</div>`,`<div class="admin-tools"><label class="sr-only" for="activity-search">Search activity</label><input id="activity-search" type="search" placeholder="Search activity"></div>`)}`}
function activityTable(q){return table(['User','Action','Related record','Date and time','Description'],db.activity.filter(a=>JSON.stringify(a).toLowerCase().includes(q.toLowerCase())).map(a=>`<tr><td>${esc(a.actor)}</td><td><strong>${esc(a.action)}</strong></td><td>${esc(a.record)}</td><td>${fmtDate(a.date)}</td><td>${esc(a.description)}</td></tr>`))}
function settingsPage(){const s=db.settings;return `${title('System settings')}<div class="admin-settings">${panel('Programme settings','University and internship information',`<div class="admin-panel-body"><form id="settings-form"><div class="admin-form-grid">${[['university','University information','text'],['session','Academic session','text'],['applicationDeadline','Application deadline','date'],['contact','LEAP office email','email']].map(f=>inputField(f,s)).join('')}${inputField(['notifications','Notifications','select',['Enabled','Disabled']],s)}</div><button class="btn primary" type="submit">Save settings</button></form></div>`)}${panel('Demonstration data','Data is saved in this browser only',`<div class="admin-panel-body"><p class="admin-note">Roles and account controls are illustrative only. A real system must enforce authentication and permissions on the server.</p><button class="btn danger" id="reset-admin">Reset demonstration data</button></div>`)}</div>`}
function changeRequests(){const requests=db.requests||[];const rows=requests.map(r=>{const p=db.placements.find(item=>item.id===r.placementId);return `<tr><td>${esc(studentName(p?.studentId))}</td><td>${esc(r.changes)}</td><td>${esc(r.reason)}</td><td>${status(r.status)}</td><td>${r.status==='Pending'?`<div class="admin-row-actions"><button data-request="${esc(r.id)}" data-decision="Approved">Approve</button><button data-request="${esc(r.id)}" data-decision="Rejected">Reject</button></div>`:'—'}</td></tr>`});return `${title('Change requests')}${panel('Placement change requests','Requests to amend approved placement details',table(['Student','Requested changes','Reason','Status','Actions'],rows))}`}

function applyTableLabels(tableElement){
  const labels=[...tableElement.querySelectorAll('thead th')].map(cell=>cell.textContent.trim());
  tableElement.querySelectorAll('tbody tr').forEach(row=>[...row.children].forEach((cell,index)=>{if(cell.tagName==='TD')cell.setAttribute('data-label',labels[index]||'Details')}));
}
function searchResults(query){
  const q=query.trim().toLowerCase();
  const results=[];
  if(q){
    db.students.filter(student=>[student.id,student.name,student.email].some(value=>String(value||'').toLowerCase().includes(q))).slice(0,4).forEach(student=>results.push({type:'students',id:student.id,title:student.name,detail:`Student · ${student.id}`}));
    db.placements.filter(placement=>[placement.jobTitle,placement.status,studentName(placement.studentId),orgName(placement.organizationId)].some(value=>String(value||'').toLowerCase().includes(q))).slice(0,4).forEach(placement=>results.push({type:'placements',id:placement.id,title:placement.jobTitle||'Placement',detail:`Placement · ${studentName(placement.studentId)} · ${orgName(placement.organizationId)}`}));
    db.organizations.filter(org=>[org.name,org.type].some(value=>String(value||'').toLowerCase().includes(q))).slice(0,4).forEach(org=>results.push({type:'organizations',id:org.id,title:org.name,detail:`Organisation · ${org.type}`}));
  }
  if(!q)return '<p class="admin-search-hint">Search students, placements and organisations.</p>';
  if(!results.length)return '<p class="admin-search-hint">No matching records found.</p>';
  return `<div class="admin-search-results">${results.map(result=>`<button class="admin-search-result" type="button" data-search-result="${result.type}" data-id="${esc(result.id)}"><strong>${esc(result.title)}</strong><small>${esc(result.detail)}</small></button>`).join('')}</div>`;
}
function openGlobalSearch(query=''){
  const modal=document.getElementById('admin-dialog');
  if(modal.open){
    document.getElementById('admin-global-query')?.focus();
    return;
  }
  dialog('Search workspace',`<label class="sr-only" for="admin-global-query">Search records</label><input id="admin-global-query" type="search" value="${esc(query)}" placeholder="Search records..." autocomplete="off"><div id="admin-global-results">${searchResults(query)}</div>`);
  document.getElementById('admin-global-query').focus();
}
function renderAdmin(){
  const section=currentSection();
  const current=adminSections.find(item=>item[0]===section)||adminSections[0];
  const name=current[1];
  const content=section==='overview'?overview():fields[section]?collection(section):section==='placements'?placements():section==='change-requests'?changeRequests():section==='reports'?reports():section==='activity'?activity():settingsPage();
  const groups=['OVERVIEW','PEOPLE','PLACEMENTS','OVERSIGHT','SYSTEM'];
  const navigation=groups.map(group=>`<div class="nav-group"><div class="nav-group-label">${group}</div>${adminSections.filter(item=>item[3]===group).map(([id,label,symbol])=>`<a href="#${id}" class="${id===section?'active':''}" ${id===section?'aria-current="page"':''} title="${esc(label)}"><span class="nav-icon">${adminIcon(symbol)}</span><span class="nav-label">${esc(label)}</span></a>`).join('')}</div>`).join('')+`<div class="nav-group"><div class="nav-group-label">LOCATION</div><a href="./live-tracking.html"><span class="nav-icon">${adminIcon('visits')}</span><span class="nav-label">Live Tracking</span></a></div>`;
  document.title=`${name} | Digital LEAP`;
  document.getElementById('admin-app').innerHTML=`<div class="shell is-admin admin-shell" id="admin-shell"><div class="admin-backdrop backdrop" id="admin-backdrop"></div><aside class="sidebar admin-sidebar" id="admin-sidebar" aria-label="Administration navigation" aria-hidden="false"><div class="brand"><a href="#overview" aria-label="Digital LEAP dashboard"><img class="brand-logo" src="./assets/brand/04-logo-light.svg" width="112" height="48" alt="Digital LEAP"></a><a class="brand-mark-wrap" href="#overview" aria-label="Digital LEAP dashboard"><img class="brand-mark" src="./assets/brand/03-logo-mark.svg" width="32" height="32" alt=""></a><button class="icon-button sidebar-toggle" id="sidebar-toggle" type="button" aria-label="Collapse navigation" title="Collapse navigation">${adminIcon('chevron')}</button></div><nav class="nav admin-nav" aria-label="Admin portal">${navigation}</nav><div class="sidebar-footer"><div class="help"><strong>LEAP office</strong>Need help with the programme?<a href="mailto:leap@limkokwing.edu.sl">leap@limkokwing.edu.sl</a></div><div class="side-user"><span class="avatar">LO</span><span class="side-user-copy"><strong>LEAP Office</strong><small>Administrator</small></span><button class="icon-button" type="button" data-signout aria-label="Sign out" title="Sign out">${adminIcon('logout')}</button></div></div></aside><div class="main-wrap admin-main"><header class="topbar admin-top"><div class="topbar-left"><button class="icon-button mobile-toggle admin-mobile" id="admin-menu" type="button" aria-label="Open navigation" aria-controls="admin-sidebar" aria-expanded="false">${adminIcon('menu')}</button><img class="topbar-brand" src="./assets/brand/03-logo-mark.svg" width="24" height="24" alt=""><span class="breadcrumbs">Administration</span></div><div class="top-actions admin-top-right"><button class="top-search" type="button" id="admin-global-search" aria-label="Search students, placements and organisations">${adminIcon('search')}<span>Search students, placements, organisations</span><kbd>⌘ K</kbd></button><button class="icon-button" type="button" aria-label="Notifications">${adminIcon('bell')}</button><span class="avatar" aria-label="LEAP Office">LO</span></div></header><main class="content admin-content">${content}<p class="admin-footnote">For programme support, contact the LEAP office.</p></main></div><nav class="bottom-nav" aria-label="Admin quick navigation"><a href="#overview" ${section==='overview'?'aria-current="page"':''}>${adminIcon('home')}<span>Overview</span></a><a href="#placements" ${section==='placements'?'aria-current="page"':''}>${adminIcon('placement')}<span>Placements</span></a><a href="#students" ${section==='students'?'aria-current="page"':''}>${adminIcon('students')}<span>Students</span></a><a href="#activity" ${!['overview','placements','students'].includes(section)?'aria-current="page"':''}>${adminIcon('audit')}<span>More</span></a></nav></div>`;
  const shell=document.getElementById('admin-shell');
  let collapsed=false;
  try{collapsed=localStorage.getItem('leap-sidebar-collapsed')==='true'}catch{}
  shell.classList.toggle('is-collapsed',collapsed&&innerWidth>=1024);
  const sidebar=document.getElementById('admin-sidebar');
  sidebar.setAttribute('aria-hidden',String(innerWidth<768));
  document.querySelectorAll('.admin-content table').forEach(applyTableLabels);
}
window.addEventListener('hashchange',renderAdmin);
document.addEventListener('input',e=>{if(e.target.id==='collection-search'){const results=document.getElementById('collection-results');results.innerHTML=table(heads[currentSection()],rowsFor(currentSection(),e.target.value));results.querySelectorAll('table').forEach(applyTableLabels)}if(e.target.id==='activity-search'){const results=document.getElementById('activity-results');results.innerHTML=activityTable(e.target.value);results.querySelectorAll('table').forEach(applyTableLabels)}if(e.target.id==='placement-search-admin')updatePlacements();if(e.target.id==='admin-global-query')document.getElementById('admin-global-results').innerHTML=searchResults(e.target.value)});
document.addEventListener('change',e=>{if(e.target.id==='placement-filter-admin')updatePlacements()});
function updatePlacements(){const results=document.getElementById('placement-results');results.innerHTML=table(['Student','Organization','Role','Start date','Status','Actions'],placementRows(document.getElementById('placement-search-admin').value,document.getElementById('placement-filter-admin').value));results.querySelectorAll('table').forEach(applyTableLabels)}
function setSidebarOpen(open){
  const sidebar=document.getElementById('admin-sidebar'),backdrop=document.getElementById('admin-backdrop'),toggle=document.getElementById('admin-menu');
  sidebar.classList.toggle('open',open);
  backdrop.classList.toggle('open',open);
  sidebar.setAttribute('aria-hidden',String(innerWidth<768&&!open));
  toggle.setAttribute('aria-expanded',String(open));
  toggle.setAttribute('aria-label',open?'Close navigation':'Open navigation');
}
document.addEventListener('click',e=>{
  if(e.target.id==='admin-backdrop'){setSidebarOpen(false);return}
  const t=e.target.closest('button,a');
  if(!t)return;
  const workflowPages={
    applications:'applications.html',
    placements:'placement-search.html',
    organizations:'organizations.html',
    supervisors:'supervisors.html'
  };
  if(t.matches('.admin-nav a')&&workflowPages[t.hash.slice(1)]){
    e.preventDefault();
    location.href=workflowPages[t.hash.slice(1)];
    return;
  }
  const d=document.getElementById('admin-dialog');
  if(t.id==='admin-menu')setSidebarOpen(!document.getElementById('admin-sidebar').classList.contains('open'));
  if(t.id==='sidebar-toggle'){
    const shell=document.getElementById('admin-shell'),collapsed=!shell.classList.contains('is-collapsed');
    shell.classList.toggle('is-collapsed',collapsed);
    try{localStorage.setItem('leap-sidebar-collapsed',String(collapsed))}catch{}
    t.setAttribute('aria-label',collapsed?'Expand navigation':'Collapse navigation');
    t.setAttribute('title',collapsed?'Expand navigation':'Collapse navigation');
  }
  if(t.id==='admin-global-search')openGlobalSearch();
  if(t.hasAttribute('data-signout'))window.digitalLeapSignOut?.();
  if(t.dataset.searchResult){
    d.close();
    if(t.dataset.searchResult==='placements')placementDetails(t.dataset.id);
    else showRecord(t.dataset.searchResult,t.dataset.id);
  }
  if(t.hasAttribute('data-close'))d.close();
  if(t.dataset.add)editor(t.dataset.add);
  if(t.dataset.edit){if(d.open)d.close();editor(t.dataset.edit,t.dataset.id)}
  if(t.dataset.view)showRecord(t.dataset.view,t.dataset.id);
  if(t.dataset.placement)placementDetails(t.dataset.placement);
  if(t.dataset.approvePlacement)reviewPlacement(t.dataset.approvePlacement,'Approved');
  if(t.dataset.returnPlacement){
    const id=t.dataset.returnPlacement;
    d.close();
    dialog('Return placement for changes','<p>Tell the student what needs to be corrected.</p><form id="return-form" data-id="'+esc(id)+'"><label for="return-comments">Review comments</label><textarea id="return-comments" required></textarea></form>','<button class="btn" data-close>Cancel</button><button class="btn primary" type="submit" form="return-form">Return placement</button>');
  }
  if(t.dataset.request){
    const r=db.requests.find(x=>x.id===t.dataset.request);
    if(r&&r.status==='Pending'){
      r.status=t.dataset.decision;
      const p=db.placements.find(x=>x.id===r.placementId);
      if(p){
        p.history=p.history||[];
        p.history.unshift({text:'Change request '+r.status.toLowerCase()+': '+r.changes,date:today()});
        if(r.status==='Approved'){p.status='Returned for Changes';p.reviewComments='Your change request was approved. Please update and resubmit your placement.'}
      }
      log('Change request '+r.status.toLowerCase(),p?studentName(p.studentId):r.id,r.changes);
      renderAdmin();
      toast('Change request '+r.status.toLowerCase()+'.');
    }
  }
  if(t.id==='reset-admin'&&confirm('Reset all demonstration records in this browser?')){
    db=structuredClone(seedData);
    for(const [key,value] of Object.entries(sample))db[key]=structuredClone(value);
    saveData();renderAdmin();toast('Demonstration records reset.');
  }
  if(t.id==='export-report'){
    const rows=[['Student ID','Student','Organization','District','Job title','Status','Start date','End date'],...db.placements.map(p=>[p.studentId,studentName(p.studentId),orgName(p.organizationId),locationFor(p.locationId)?.district||'',p.jobTitle,p.status,p.startDate,p.endDate])];
    const csv=rows.map(row=>row.map(v=>'"'+String(v??'').replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='digital-leap-placements.csv';a.click();URL.revokeObjectURL(a.href);toast('Placement report exported.');
  }
});
document.addEventListener('keydown',e=>{
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openGlobalSearch()}
  if(e.key==='Escape'&&document.getElementById('admin-sidebar').classList.contains('open'))setSidebarOpen(false);
});
window.addEventListener('resize',()=>{
  const sidebar=document.getElementById('admin-sidebar'),shell=document.getElementById('admin-shell');
  if(innerWidth>=768&&sidebar.classList.contains('open'))setSidebarOpen(false);
  if(innerWidth<1024)shell.classList.remove('is-collapsed');
  sidebar.setAttribute('aria-hidden',String(innerWidth<768&&!sidebar.classList.contains('open')));
});
document.addEventListener('submit',e=>{if(e.target.getAttribute('id')==='record-form'){e.preventDefault();const form=e.target,type=form.dataset.type,id=form.dataset.id,data=Object.fromEntries(new FormData(form));if(type==='students'&&!id&&db.students.some(s=>s.id===data.id)){document.getElementById('field-id').setCustomValidity('This student ID already exists.');document.getElementById('field-id').reportValidity();document.getElementById('field-id').addEventListener('input',e=>e.target.setCustomValidity(''),{once:true});return}let record=id?db[type].find(x=>x.id===id):undefined;const previousStatus=record?.status;if(type==='organizations'){const {district,address,landmark,...orgData}=data;if(record)Object.assign(record,orgData);else{record={id:uid('o'),...orgData};db.organizations.push(record)}let loc=db.locations.find(x=>x.organizationId===record.id);if(loc)Object.assign(loc,{district,address,landmark});else db.locations.push({id:uid('l'),organizationId:record.id,district,address,landmark,gps:''})}else if(record)Object.assign(record,data);else{record={id:type==='students'?data.id:uid(type.slice(0,2)),...data};db[type].push(record)}if(type==='applications'&&(!id||previousStatus!==record.status)){record.history=record.history||[];record.history.unshift({status:record.status,date:today()})}log(`${id?'Updated':'Added'} ${singular[type]}`,record.name||studentName(record.studentId)||record.id,`${id?'Updated':'Created'} ${singular[type]} record.`);document.getElementById('admin-dialog').close();renderAdmin();toast(`${singular[type][0].toUpperCase()+singular[type].slice(1)} saved.`)}if(e.target.id==='return-form'){e.preventDefault();reviewPlacement(e.target.dataset.id,'Returned for Changes',document.getElementById('return-comments').value.trim())}if(e.target.id==='settings-form'){e.preventDefault();Object.assign(db.settings,Object.fromEntries(new FormData(e.target)));log('Settings updated','Programme settings','Updated university and internship settings.');toast('Settings saved.')}});
renderAdmin();
