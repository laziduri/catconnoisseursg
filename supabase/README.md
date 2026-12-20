# Connecting the Cat Connoisseur website editor (/admin)

The editor lives at `/admin/`. Until these steps are done it runs in **draft mode**: everything works, but changes
(including cats) stay in that one browser and nothing reaches other visitors.

Built on the HexaHessman editor. Two differences: the two server functions run in Supabase (this site is on GitHub
Pages, which has no server), and there is a **Cats** screen whose changes go live at once, with no Publish.

GitHub repository: `laziduri/catconnoisseursg`.

## 1. Supabase: create the project and the tables
1. Create a project at supabase.com (region: Singapore).
2. Open `supabase/schema.sql`, replace `OWNER_EMAIL_HERE` (one place) with the owner's sign-in email.
3. Supabase > **SQL Editor** > **New query** > paste the whole file > **Run**. It is safe to run again.

## 2. Supabase: the owner's sign-in
1. **Authentication > Users > Add user > Create new user**: the same owner email, a strong password, tick **Auto Confirm User**.
2. **Authentication > URL Configuration**: set Site URL to the website's address, and add `<website address>/admin/` to the Redirect URLs (for "Forgot your password?").
3. Everyone else is added later by the owner inside the editor: **Editors > Add a person**.

## 3. The two public values
**Project Settings > API**: copy the **Project URL** and the **anon public** key (Legacy API keys tab) into `js/config.js`
(`supabaseUrl`, `supabaseAnonKey`). Both are public and safe in the page. Commit and push.
From then on the kitten cards on the website come from the `cats` table.

## 4. The two server functions
With the Supabase CLI, signed in (`supabase login`), from the project folder:

```bash
supabase link --project-ref <project ref>
supabase functions deploy publish
supabase functions deploy users
supabase secrets set GITHUB_REPO=laziduri/catconnoisseursg GITHUB_TOKEN=<token>
```

`GITHUB_TOKEN`: GitHub > Settings > Developer settings > Personal access tokens > Fine-grained tokens. Repository access:
only this repository. Permissions: **Contents: Read and write**, **Actions: Read and write**. It is only ever stored in Supabase.

## 5. GitHub: two repository secrets
The repository > **Settings > Secrets and variables > Actions > New repository secret**:

| Name | Value |
|---|---|
| `SUPABASE_URL` | the Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | the **service_role** key (SECRET: only here, never in a file) |

## 6. First sign-in
Open `<website address>/admin/` and sign in with the owner email and password.

## How it works
- **Cats**: adding, editing, reordering or removing a cat writes to the `cats` table, and the website reads that table
  when a page with kitten cards opens. Live at once. Photos are made smaller in the browser and kept in the `media` bucket.
- **Words and photos on pages**: typing in a box saves the change in Supabase. Nothing on the website changes until
  **Publish to website**, which calls the `publish` function; it checks the person is on the team and starts the GitHub
  workflow **Publish from CMS** (`.github/workflows/cms-publish.yml`). That pulls the changes (`tools/cms/pull.py`),
  writes them into the pages (`tools/cms/cms.py`), commits and pushes. About three minutes.
- The site stays plain static pages, so it stays fast and the words are visible to Google.

## For the developer
- After changing any page by hand, run `python3 tools/cms/cms.py seed` and commit `admin/seed.json`, so the editor lists the new words.
- A change matches whole runs of words only (a heading, a paragraph, a button), never part of a sentence.
- Do not change one run of words into words that another, unedited run on the site already uses: undoing it later would change both.
- A changes file downloaded in draft mode can be applied by hand: `python3 tools/cms/cms.py apply catconnoisseur-changes.json`.
- If `js/kittens.js` is still loaded it is only the fallback list, used when Supabase does not answer within 3.5 seconds.
- The functions have not been run against a real project yet: check Publish and Editors once after step 4.
