// These separate collections mirror the proposed relational entities. This is demo storage, not a database.
const STORAGE_KEY = 'digital-leap-demo-v1';
const backendPage = document.body?.dataset.backendPage === 'true';
const seedData = {
  students: [
    {id:'905001234',name:'Mamadu Kamara',email:'mamadu.kamara@limkokwing.edu.sl',phone:'+232 76 123 456'},
    {id:'905001235',name:'Hawa Bangura',email:'hawa.bangura@limkokwing.edu.sl',phone:'+232 76 234 567'},
    {id:'905001236',name:'Ibrahim Sesay',email:'ibrahim.sesay@limkokwing.edu.sl',phone:'+232 76 345 678'},
    {id:'905001237',name:'Mariama Koroma',email:'mariama.koroma@limkokwing.edu.sl',phone:'+232 76 456 789'},
    {id:'905001238',name:'Abdul Conteh',email:'abdul.conteh@limkokwing.edu.sl',phone:'+232 76 567 890'}
  ],
  organizations: [
    {id:'o1',name:'Orange SL',type:'Telecommunications'}, {id:'o2',name:'Sierra Leone Commercial Bank',type:'Banking and Finance'},
    {id:'o3',name:'Directorate of Science, Technology & Innovation',type:'Government'}, {id:'o4',name:'Africell Sierra Leone',type:'Telecommunications'}
  ],
  locations: [
    {id:'l1',organizationId:'o1',district:'Western Area Urban',address:'12 Wilkinson Road, Freetown',landmark:'Near Aberdeen Junction',gps:''},
    {id:'l2',organizationId:'o2',district:'Western Area Urban',address:'Siaka Stevens Street, Freetown',landmark:'Near the Cotton Tree',gps:''},
    {id:'l3',organizationId:'o3',district:'Western Area Urban',address:'Tower Hill, Freetown',landmark:'Near State House',gps:''},
    {id:'l4',organizationId:'o4',district:'Western Area Urban',address:'Wilberforce, Freetown',landmark:'Near Wilberforce Barracks',gps:''}
  ],
  placements: [
    {id:'p1',studentId:'905001234',organizationId:'o1',locationId:'l1',jobTitle:'IT Intern',department:'Information Technology',description:'Assist with technical support, network maintenance and day-to-day IT operations.',startDate:'2026-01-12',endDate:'2026-04-10',supervisorName:'Ibrahim Bah',supervisorPhone:'+232 76 123 456',supervisorEmail:'ibrahim.bah@orange.sl',status:'Approved',submittedAt:'2026-01-05',approvedAt:'2026-01-08',history:[{text:'Placement approved by coordinator',date:'2026-01-08'},{text:'Placement information submitted',date:'2026-01-05'}]},
    {id:'p2',studentId:'905001235',organizationId:'o2',locationId:'l2',jobTitle:'Finance Intern',department:'Finance',description:'Support financial reporting and account reconciliation.',startDate:'2026-02-02',endDate:'2026-05-01',supervisorName:'Fatmata Johnson',supervisorPhone:'+232 76 345 456',supervisorEmail:'fatmata@example.com',status:'Submitted',submittedAt:'2026-01-18',history:[{text:'Placement information submitted',date:'2026-01-18'}]},
    {id:'p3',studentId:'905001236',organizationId:'o3',locationId:'l3',jobTitle:'Research Assistant',department:'Innovation',description:'Help collect and analyze research data.',startDate:'2026-02-09',endDate:'2026-05-08',supervisorName:'Samuel Davies',supervisorPhone:'+232 76 345 678',supervisorEmail:'samuel@example.com',status:'Returned for Changes',submittedAt:'2026-01-15',reviewComments:'Please clarify your day-to-day responsibilities.',history:[{text:'Returned for changes: Please clarify your day-to-day responsibilities.',date:'2026-01-19'}]},
    {id:'p4',studentId:'905001237',organizationId:'o1',locationId:'l1',jobTitle:'Marketing Intern',department:'Marketing',description:'Assist with campaign planning and market research.',startDate:'2026-02-16',endDate:'2026-05-15',supervisorName:'Ibrahim Bah',supervisorPhone:'+232 76 123 456',supervisorEmail:'ibrahim.bah@orange.sl',status:'Approved',submittedAt:'2026-01-10',approvedAt:'2026-01-12',history:[{text:'Placement approved by coordinator',date:'2026-01-12'}]},
    {id:'p5',studentId:'905001238',organizationId:'o4',locationId:'l4',jobTitle:'Network Intern',department:'Technical Operations',description:'Assist the network support team.',startDate:'2026-03-02',endDate:'2026-06-01',supervisorName:'Isatu Conteh',supervisorPhone:'+232 76 567 890',supervisorEmail:'isatu@example.com',status:'Draft',history:[{text:'Placement draft saved',date:'2026-01-20'}]}
  ],
  requests: []
};
function loadData(){if(backendPage)return {students:[],organizations:[],locations:[],placements:[],requests:[]};try{return JSON.parse(localStorage.getItem(STORAGE_KEY)) || structuredClone(seedData)}catch{return structuredClone(seedData)}}
let db=loadData();
function saveData(){if(backendPage)throw new Error('Local demo storage is disabled on this page.');localStorage.setItem(STORAGE_KEY,JSON.stringify(db))}
function getRole(){return 'Student'}
function setRole(role){return}
function isReviewer(){return false}
function student(id){return db.students.find(x=>x.id===id)}
function organization(id){return db.organizations.find(x=>x.id===id)}
function locationFor(id){return db.locations.find(x=>x.id===id)}
function uid(prefix){return prefix+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
function today(){return new Date().toISOString().slice(0,10)}
function escapeHtml(value){return String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
