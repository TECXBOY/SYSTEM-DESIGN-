# SYSTEM-DESIGN-
# Digital LEAP Internship Management System
## Frontend Development README

### 1. Project Overview

The Digital LEAP Internship Management System is a web-based internship management platform designed to help students and administrators manage internship placement information.

This frontend project focuses on creating a professional, user-friendly interface through which students can submit their internship information and administrators can manage and review student placement records.

The frontend development was planned using **v0**, an AI-powered interface development tool, with the intention of using HTML, CSS and Vanilla JavaScript.

### 2. Frontend Development Objectives

The main objectives of the frontend development are to:

- Create a modern and professional web interface.
- Provide separate interfaces for students and administrators.
- Make internship placement submission easier for students.
- Provide administrators with an organised management dashboard.
- Display student placement information clearly.
- Create a responsive interface for different screen sizes.
- Make the application easy to navigate and use.
- Prepare the frontend project for GitHub version control.

### 3. Technologies and Tools

| Technology / Tool | Purpose |
|---|---|
| v0 | AI-assisted frontend design and development |
| HTML | Structure of the web pages |
| CSS | Styling, layouts and responsiveness |
| Vanilla JavaScript | Frontend interactions and functionality |
| Git | Tracking code changes |
| GitHub | Hosting and managing the source code |
| Web Browser | Viewing and testing the interface |

**Frontend technology requirement:** The project was instructed to use HTML, CSS and Vanilla JavaScript rather than React, Next.js, TypeScript or Tailwind CSS.

### 4. Frontend Planning and Requirements

Before generating the interface, the project brief was reviewed to understand the system's purpose and the information required by students and administrators.

The frontend requirements were organised around two main areas:

1. Student Portal.
2. Admin Portal.

### 5. Student Portal

The Student Portal is designed to provide students with access to their internship information.

The planned interface includes:

- Student login.
- Student dashboard.
- Internship placement form.
- Placement submission.
- Placement status.
- Administrator feedback.
- Student profile.

#### 5.1 Internship Placement Form

The placement form is designed to collect the following information.

**Organization Information**
- Organization name.
- Organization type or sector.

**Workplace Location**
- District.
- Street or area.
- Landmark.
- Optional GPS coordinates.

**Internship Role**
- Job title.
- Department.
- Description of responsibilities (What I Do).

**Internship Dates**
- Start date.
- Expected end date.

**Workplace Supervisor**
- Supervisor's name.
- Phone number.
- Email address.

### 6. Admin Portal

The Admin Portal is designed to provide administrators with a central interface for managing internship activities.

The planned administrative pages and features include:

- Admin dashboard.
- Student management.
- Student search.
- Placement management.
- Placement approval.
- Organization management.
- Supervisor management.
- Workplace visit management.
- Assessment management.
- Reports and analytics.
- User and role management.
- Audit and activity logs.

The Admin Portal should have a separate dashboard and navigation system from the Student Portal.

### 7. Placement Status Interface

The frontend requirements include a placement submission workflow.

The statuses are:

| Status | Meaning |
|---|---|
| Draft | Student is preparing placement information. |
| Submitted | Student has submitted information for review. |
| Approved | Administrator has approved the placement. |
| Returned for Changes | Administrator has requested corrections. |

The interface should make it easy for students to understand their placement status and view feedback.

### 8. v0 Frontend Development

v0 was selected as the AI-assisted tool for generating and improving the frontend interface.

The initial development prompt explained the project requirements and instructed v0 to create an interface based on the Digital LEAP internship management system.

A follow-up prompt was prepared to improve the existing interface and ensure that both the Student Portal and Admin Portal were included.

The instructions emphasised:

- Preserve the existing work and design.
- Improve the quality of the interface.
- Maintain a professional and human-designed appearance.
- Include both student and administrator interfaces.
- Provide separate dashboards and navigation.
- Follow the actual project requirements.
- Use realistic sample information.
- Make the interface responsive.
- Keep the code organised and maintainable.

The aim was to achieve a polished frontend suitable for an academic project presentation.

### 9. Frontend Pages

The following pages were identified for the frontend.

**Student Interface**

| Page | Purpose |
|---|---|
| Login | Student access to the platform |
| Dashboard | Overview of student internship information |
| Placement Form | Enter internship placement details |
| Placement Status | Monitor submission progress |
| Profile | View student information |

**Admin Interface**

| Page | Purpose |
|---|---|
| Admin Dashboard | Overview of internship management activities |
| Students | View and manage student records |
| Placements | View student placement submissions |
| Placement Approval | Review, approve or return submissions |
| Organizations | Manage organization information |
| Supervisors | Manage workplace supervisor information |
| Assessments | Manage internship assessments |
| Reports | View management reports and analytics |

Additional planned pages include workplace visits, user and role management, and audit logs.

### 10. Frontend Design Requirements

The interface should follow these design principles:

- Professional appearance.
- Consistent typography.
- Clear navigation.
- Well-organised dashboards.
- Readable tables and forms.
- Consistent buttons and form controls.
- Appropriate spacing and alignment.
- Responsive layouts.
- Clear feedback and status indicators.

The design should be suitable for students, administrators and university project demonstrations.

### 11. Proposed Frontend Folder Structure

The following structure is a proposed way to organise the frontend files. It should be adjusted to match the actual files generated by v0.

```text
digital-leap-frontend/
│
├── index.html
├── README.md
│
├── student/
│   ├── dashboard.html
│   ├── placement-form.html
│   ├── placement-status.html
│   └── profile.html
│
├── admin/
│   ├── dashboard.html
│   ├── students.html
│   ├── placements.html
│   ├── organizations.html
│   ├── supervisors.html
│   ├── assessments.html
│   └── reports.html
│
├── css/
│   ├── style.css
│   ├── dashboard.css
│   └── responsive.css
│
├── js/
│   ├── main.js
│   ├── student.js
│   ├── admin.js
│   └── placement.js
│
└── assets/
    ├── images/
    └── icons/
```

### 12. GitHub Preparation

GitHub was explored as the platform for hosting and managing the frontend source code.

The planned process is:

1. Create a GitHub repository or choose an existing one.
2. Connect GitHub to v0 using its official integration.
3. Authorise access to the repository.
4. Connect the Digital LEAP frontend project.
5. Commit development changes.
6. Review changes before merging them into the main branch.

GitHub will provide a central location for storing the project and tracking future development.

**Security:** GitHub passwords and personal access tokens should never be pasted into prompts. Use the official GitHub authorisation process.

### 13. Frontend Testing Requirements

The frontend should be tested to ensure that its interface and interactions work correctly.

**Student Portal**
- Check navigation between student pages.
- Check placement form fields.
- Check required-field validation.
- Check placement status display.
- Check feedback display.

**Admin Portal**
- Check dashboard navigation.
- Check student record display.
- Check placement submission display.
- Check approval and return-for-changes interactions.
- Check organization and supervisor information displays.

**Responsive Design**
- Test desktop layouts.
- Test tablet layouts.
- Test mobile layouts.

### 14. Frontend Development Progress

| Activity | Progress |
|---|---|
| Review the project brief | Completed |
| Identify frontend requirements | Completed |
| Identify student portal requirements | Completed |
| Identify admin portal requirements | Completed |
| Plan placement form information | Completed |
| Define placement status workflow | Completed |
| Prepare initial v0 frontend prompt | Completed |
| Prepare UI improvement prompt | Completed |
| Request separate student and admin portals | Completed |
| Prepare frontend development requirements document | Completed |
| Prepare frontend README | Completed |
| Generate and review final frontend | Requires confirmation |
| Test all frontend interactions | Pending confirmation |
| Connect frontend to GitHub | Requires confirmation |

### 15. Next Frontend Development Steps

The next steps are:

1. Finalise the frontend interface in v0.
2. Review all generated pages.
3. Confirm that both portals are included.
4. Check that the frontend follows the HTML, CSS and Vanilla JavaScript requirement.
5. Test navigation, forms, buttons and other interactions.
6. Check responsiveness on desktop, tablet and mobile.
7. Connect the project to GitHub.
8. Organise the final frontend files.
9. Prepare the frontend for future backend integration.

### 16. Conclusion

The frontend development of the Digital LEAP Internship Management System focuses on creating a professional and accessible interface for managing internship placement activities.

The preparation work involved reviewing the project requirements, identifying the two main user portals, planning the student placement form, defining the placement status workflow, preparing v0 development prompts, specifying the frontend technologies and exploring GitHub integration.

The next objective is to finalise, test and organise the generated frontend so that it can serve as the user interface for the complete Digital LEAP Internship Management System.

---

**Project:** Digital LEAP Internship Management System  
**Development Area:** Frontend Development  
**Frontend Tool:** v0  
**Required Technologies:** HTML, CSS and Vanilla JavaScript  
**Version Control:** Git and GitHub  
**Institution:** Limkokwing University of Creative Technology, Sierra Leone  
**Module:** COMP 217 – System Analysis and Design
## Current implementation and setup

The static frontend is built with HTML, CSS and vanilla JavaScript. Supabase provides authentication, Postgres and row-level security.

1. Copy `js/config.example.js` to `js/config.js`.
2. Set the Supabase project URL and public anon key in `js/config.js`.
3. Run migrations from `supabase/migrations/` in order. Optionally run `supabase/seed.sql` for fictional data.
4. Run `pnpm dev` and open `http://localhost:4173/login.html`.
5. Follow [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for Supabase Auth and Vercel setup.

Never put a Supabase `service_role` key in browser code.

### Source structure

- `*.html`: portal pages
- `css/`: design tokens and shared student/admin styles
- `js/`: portal scripts, Supabase client, login and session guard
- `supabase/`: migrations and fictional seed data
- `docs/`: architecture, ERD, security, test plan and deployment
- `assets and images /`: supplied LEAP brand assets

### Roles

Students manage their own application, placement and reports. Coordinators and admins review programme records; supervisors access assigned placement information. Database RLS policies enforce data access. Client-side guards only guide navigation.

### Report documentation

- [ERD](docs/ERD.md)
- [Data dictionary](docs/DATA-DICTIONARY.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Security design](docs/SECURITY.md)
- [Test plan and results](docs/TEST-PLAN.md)
- [Digital Public Goods assessment](docs/DPG-ASSESSMENT.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Live demo script](docs/DEMO-SCRIPT.md)
