# Digital Public Goods assessment

## Nine indicators

| Indicator | Status | Evidence or gap |
|---|---|---|
| SDG relevance | Partial | Supports quality education (SDG 4) and decent work (SDG 8) through internship placement records |
| Open licence | Yes | MIT licence in `LICENSE` |
| Ownership | Partial | Repository owner controls source; Supabase deployment owner controls data |
| Platform independence | Partial | Static browser code has no vendor build; Supabase API remains a service dependency |
| Documentation | Partial | ERD, dictionary, architecture, security and deployment docs are included |
| Data extraction | Partial | Supabase APIs and CSV export are the intended extraction path; CSV UI is not fully implemented |
| Privacy and applicable laws | Partial | RLS, audit logs and email consent are addressed; legal review and retention policy are not yet complete |
| Standards and best practices | Partial | Uses Postgres, RLS, HTTPS, CSP, accessibility labels and versioned migrations |
| Do no harm | Partial | Access restrictions and audit trails reduce harm; fairness and incident review need operational policy |

## Principles for Digital Development

The design addresses user-centred design through student and coordinator flows, open standards through HTML and SQL, data privacy through RLS and public/secret key separation, and reuse through shared CSS and JavaScript. The project should remain honest about gaps and require data protection and accessibility testing before a national deployment.
