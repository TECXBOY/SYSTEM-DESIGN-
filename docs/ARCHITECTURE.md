# System architecture

```mermaid
flowchart LR
  Browser[Student, coordinator, admin browser] -->|HTML, CSS, vanilla JS| Vercel[Vercel static site]
  Browser -->|Supabase JS, user JWT| Auth[Supabase Auth]
  Browser -->|Direct database requests, user JWT| PostgREST[Supabase PostgREST]
  PostgREST --> RLS[Postgres RLS]
  RLS --> DB[(Supabase Postgres)]
  DB --> Audit[Audit log]
  Browser -->|Bearer JWT, HTTPS and WebSocket| FastAPI[FastAPI on Render]
  FastAPI -->|Verify JWT and read role| Auth
  FastAPI -->|Service role, server environment only| DB
  FastAPI -->|Create signed upload parameters| Cloudinary[Cloudinary]
  Browser -->|Direct signed file upload| Cloudinary
  Browser -->|Leaflet and OpenStreetMap tiles| OSM[OpenStreetMap]
```

The browser remains a static HTML, CSS, and vanilla-JavaScript application. Supabase Auth issues the user's JWT. Normal browser database operations use that JWT and are restricted by Postgres RLS. Location, coordinator tracking, and media-signature operations go through FastAPI. The API verifies the JWT against Supabase Auth and reads the role from `profiles`; its Supabase service-role key and Cloudinary API secret exist only in the Render environment. Because service-role requests bypass RLS, the API separately checks role, active placement, student assignments, and requested data scope.

Leaflet displays OpenStreetMap tiles. A student's browser sends a location only after explicit opt-in and while the dashboard remains open. Coordinators/admins load permitted pings over HTTPS and receive subsequent assignment-scoped changes over an authenticated WebSocket. The browser uploads media directly to Cloudinary using purpose-specific signed upload parameters returned by the API; only the resulting HTTPS URL is stored in Supabase.

## Live-location and media flow

1. A student leaves sharing off by default. After opting in, the browser requests geolocation and sends validated updates at most once every 10 seconds.
2. FastAPI verifies student role, consent, active internship dates, coordinates, accuracy, timestamp, and rate limit, saves the ping, then broadcasts it only to assigned coordinators and admins.
3. Staff tracking requests are scoped to assigned students for coordinators and all students for admins. Each live view and history request is audit-logged.
4. A workplace check-in sends one location only after the student presses the check-in button. The API compares it with the placement's registered coordinates using a 200-metre threshold.
5. For media, the browser requests a purpose-specific signature (`checkin_photo`, `report_attachment`, or `profile_picture`), uploads directly to Cloudinary, and saves the returned secure URL in the related row.

## Submit placement

1. Student saves a draft.
2. Client validation checks dates, phone and email.
3. Postgres validates the row constraints.
4. Student submits the placement. RLS permits the transition only through an allowed update.
5. Coordinator opens the submitted row.
6. Approval or return changes status.
7. Return requires feedback.
8. Audit triggers record the old and new row.
