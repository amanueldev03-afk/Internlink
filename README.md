# InternLink

AI-powered University Internship Management and Career Development Platform.

## Architecture

- **`apps/web`** — React, TypeScript, Vite, Refine Core, Tailwind CSS, shadcn/ui
- **`apps/api`** — Node.js, Express, TypeScript, Drizzle ORM, Neon (Serverless PostgreSQL), Better-Auth, Cloudinary, Arcjet
- **`apps/ai-service`** — Python, FastAPI, offline open-source NLP/ML (`pdfplumber`, `scikit-learn`, `sentence-transformers`)

## Roles (11 Actors)

`SYSTEM_ADMIN`, `DEPT_COORDINATOR`, `DEAN`, `INTERNSHIP_OFFICER`, `DORM_ADMIN`, `STUDENT_UNION`, `FINANCE_OFFICER`, `UNIV_ADVISOR`, `COMPANY_HR`, `COMPANY_ADVISOR`, `STUDENT`

> Note: `DEAN` approval is required only when a placement is flagged as escalated, special, or out-of-policy.

## Status

Workspace initialized cleanly from zero. Previous NestJS/Prisma baseline is preserved on local branch `archive/nestjs-prisma-baseline`.

