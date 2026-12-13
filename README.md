# CareerPilot AI — AI Job Hunter

A Next.js starter for a personal software-job discovery and application workspace.

## Current status

This repository contains a working UI foundation and a sample-data API route. The job cards are illustrative; no live job provider is connected yet. Resume upload currently updates the browser session UI only and does not persist or parse the file. GitHub, Gmail, LLM, authentication, persistent storage, scheduled discovery, resume generation and application submission still require implementation and OAuth/API configuration.

## Stack
- Next.js App Router + TypeScript
- PostgreSQL + Redis via Docker Compose
- GitHub Actions CI
- Docker production container

## Run locally
```bash
npm install
cp .env.example .env.local
docker compose up -d
npm run dev
```
Open http://localhost:3000.

## Milestones
1. Authentication and PostgreSQL schema/migrations.
2. Private resume storage, PDF/DOCX parsing and candidate profile.
3. Compliant job-source adapters and deduplication.
4. LLM-backed job analysis, evidence-based matching and company research.
5. Tailored resumes from verified candidate facts only.
6. GitHub OAuth, isolated project workspaces, license checks and test gates.
7. Gmail OAuth and scheduled digest delivery.
8. Application tracking and permitted application workflows.

## Candidate truthfulness
- Omit academic branch from resumes unless a form explicitly asks.
- Never claim a Computer Science degree or invent credentials.
- If explicitly asked for academic branch, answer truthfully: Chemical Engineering.
- Do not claim a generated project as completed until implemented, tested and published.

## Security
Never commit environment files, OAuth tokens, API keys, resume files or personal application data. Use encrypted secret storage and least-privilege OAuth scopes in production.
