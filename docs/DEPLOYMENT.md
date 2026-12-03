# Deployment

## 1. Create Supabase

1. Create a Supabase project.
2. Open the SQL editor.
3. Run `supabase/migrations/202612030001_initial_schema.sql`.
4. Run `supabase/migrations/202612030002_security.sql`.
5. Optionally run `supabase/seed.sql` to create fictional demo users and records.

The signup trigger creates every new profile with the `student` role. Supabase admin and coordinator accounts must be created manually.

## 2. Configure authentication

In Supabase **Authentication > URL Configuration**:

- Site URL: `http://localhost:4173`
- Redirect URLs: `http://localhost:4173/**` and `https://YOUR-VERCEL-DOMAIN/**`

Turn email confirmation on for normal use. Copy the project URL and public anon key into `js/config.js`.

Admin and coordinator accounts:

```sql
update public.profiles
set role = 'admin'
where id = 'AUTH_USER_UUID';
```

Never put a `service_role` key in `js/config.js`, a HTML page or Vercel environment variables used by the browser.

## 3. Run locally

```sh
pnpm dev
```

Open `http://localhost:4173/login.html`.

## 4. Deploy on Vercel

1. Push the repository to GitHub.
2. Import the repository in Vercel.
3. Set Framework Preset to Other.
4. Leave Build Command empty and set Output Directory to `.`.
5. Deploy.
6. Add the Vercel URL to Supabase redirect URLs.

`vercel.json` provides clean URLs and security headers. CSP currently allows self, jsDelivr, Google Fonts and `*.supabase.co`.
