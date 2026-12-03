# System architecture

```mermaid
flowchart LR
  Browser[Student or admin browser] -->|HTTPS| Vercel[Static Vercel site]
  Browser -->|Supabase JS| Auth[Supabase Auth]
  Browser -->|SQL over HTTPS| API[Supabase PostgREST]
  API --> RLS[Postgres RLS]
  RLS --> DB[(Postgres tables)]
  DB --> Audit[Audit trigger log]
```

The browser loads static HTML, CSS and JavaScript from Vercel. Supabase Auth creates and refreshes the session. PostgREST sends database requests. RLS decides whether each row may be read or changed.

## Submit placement

1. Student saves a draft.
2. Client validation checks dates, phone and email.
3. Postgres validates the row constraints.
4. Student submits the placement. RLS permits the transition only through an allowed update.
5. Coordinator opens the submitted row.
6. Approval or return changes status.
7. Return requires feedback.
8. Audit triggers record the old and new row.
