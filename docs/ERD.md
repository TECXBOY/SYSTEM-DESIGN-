# ERD and relationships

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : creates
  PROFILES ||--o{ INTERNSHIP_APPLICATIONS : submits
  INTERNSHIP_APPLICATIONS ||--o{ APPLICATION_STATUS_HISTORY : records
  INTERNSHIP_APPLICATIONS o|--o| PLACEMENTS : converts_to
  PROFILES ||--o{ NOTIFICATIONS : receives
  PROFILES ||--o{ PLACEMENTS : owns
  ORGANIZATIONS ||--o{ SUPERVISORS : employs
  ORGANIZATIONS ||--o{ PLACEMENTS : hosts
  SUPERVISORS o|--o{ PLACEMENTS : supervises
  PLACEMENTS ||--o{ PLACEMENT_FEEDBACK : receives
  PROFILES ||--o{ PLACEMENT_FEEDBACK : authors
  PLACEMENTS ||--o{ WORKPLACE_VISITS : has
  PROFILES ||--o{ WORKPLACE_VISITS : conducts
  PLACEMENTS ||--o{ ASSESSMENTS : has
  PROFILES ||--o{ ASSESSMENTS : conducts
  PLACEMENTS ||--o{ REPORTS : receives
  PLACEMENTS ||--o{ CHANGE_REQUESTS : receives
  PROFILES ||--o{ CHANGE_REQUESTS : requests
  PROFILES o|--o{ AUDIT_LOGS : performs
  PROFILES o|--o{ APPLICATION_STATUS_HISTORY : changes
```

| Relationship | Cardinality | Foreign key | Delete rule | Why |
|---|---|---|---|---|
| Auth user to profile | 1:1 | `profiles.id` → `auth.users.id` | Cascade | A profile has no meaning without authentication |
| Student to applications | 1:M | `student_id` | Cascade | Students submit multiple applications |
| Application to status history | 1:M | `application_id` | Cascade | Each application keeps its status decisions |
| Application to placement | 0:1 | `placement_id` | Set null | A shortlisted application can be converted once |
| Profile to notifications | 1:M | `user_id` | Cascade | Notifications belong to one account |
| Student to placements | 1:M | `student_id` | Cascade | A student record owns placement history |
| Organization to placements | 1:M | `organization_id` | Restrict | Placement history must not orphan a host |
| Organization to supervisors | 1:M | `organization_id` | Restrict | Supervisors belong to real workplaces |
| Placement to feedback | 1:M | `placement_id` | Cascade | Feedback belongs to one placement |
| Placement to visits | 1:M | `placement_id` | Cascade | A placement can have several visits |
| Placement to assessments | 1:M | `placement_id` | Cascade | Assessments are event records |
| Placement to reports | 1:M | `placement_id` | Cascade | Weekly and final reports belong to a placement |
| Placement to change requests | 1:M | `placement_id` | Cascade | A placement records its change history |
