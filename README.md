# CareerPilot AI — AI Job Hunter

A private, single-user career workspace built with Next.js App Router and TypeScript.

## Implemented
- Password-protected workspace using signed, HTTP-only session cookies.
- Live remote-job ingestion from Jobicy (worldwide + APAC), Remote OK, and Arbeitnow, with source attribution and links to original postings.
- Direct employer careers feeds via Ashby for OpenAI, Cursor, Perplexity and Replit where their public job boards are available; unlisted jobs are excluded.
- Candidate profile-based matching, improved by text extracted from the uploaded master resume.
- Private PDF/DOCX storage in Vercel Blob, text extraction, secure download and replacement.
- Private application tracker with saved/applied/assessment/interview/rejected/offer/closed states.
- Activity Center with immutable private event records for job discovery, candidate actions, master resume changes, tailored resume versions, email delivery, approval decisions and application workflow outcomes.
- Automatic application workflow preference and queue audit; currently blocks unsupported employer portals rather than claiming a submission.
- Evidence-based ATS resume drafts with verified-skill matching and explicit skill-gap warnings.
- Role-aligned portfolio project plans with milestones, acceptance criteria, and test plans.
- Daily Vercel scheduled digest endpoint and private recipient preferences; Resend delivery activates after a verified sender and API key are configured.
- GitHub Actions for lint, tests and production build.
- Docker Compose for local PostgreSQL and Redis services.
- Mumbai-region Vercel Functions and private Blob storage, plus baseline security headers.

## Job-source compliance
- Jobicy feed is polled at most once per hour and its original listing URLs remain attached.
- Remote OK is credited on displayed listings and every job opens its original posting.
- Listings are not reposted to other job boards. Candidates apply on the source/employer site.

## Run locally
```bash
npm install
cp .env.example .env.local
npm run dev
```
Set `APP_ACCESS_PASSWORD`, `APP_SESSION_SECRET`, `BLOB_READ_WRITE_TOKEN`, and `CRON_SECRET` in `.env.local`. Email delivery additionally requires a Resend API key and verified `EMAIL_FROM` sender.

## Current limitations
- This initial release is a single-user private workspace, not a multi-user SaaS.
- Live feeds currently focus on remote roles. India-specific hybrid/on-site roles need additional compliant provider integrations.
- Email delivery requires Gmail OAuth or SMTP authorization.
- Employer application submission adapters are not configured yet. Automatic mode queues saved roles and records unsupported portals as blocked; it does not submit applications until a verified employer/provider adapter is added.
- Company research is not connected yet; portfolio project generation and evidence-based resume tailoring are available.
- Never auto-submit an application or claim experience/skills that are not supported by the master resume.

## Candidate truthfulness rules
- Do not claim a Computer Science degree or fabricate credentials.
- Keep academic branch out of the CV unless the employer explicitly requests it.
- If explicitly asked for the academic branch, state Chemical Engineering truthfully.
