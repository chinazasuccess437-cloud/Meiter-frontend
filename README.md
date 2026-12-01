# Meiter Frontend

Meiter is an AI-powered app-potential evaluation and ranking platform designed to discover, evaluate, and rank promising applications through transparent evaluation criteria, evidence-based assessments, expert insights, and community feedback.

## Current frontend
This repository contains the responsive Meiter web interface, built with React, TypeScript and Vite. The visual direction follows the supplied Meiter reference: a purple identity, dark cosmic hero, ranking workspace, evaluation criteria, insights and responsive mobile navigation.

## Data integrity
- No demo founders, apps, scores, rankings, trends or platform statistics are seeded.
- Empty states are shown until genuine records are connected.
- Summary counters begin at zero.
- This frontend does not claim that AI evaluations or human verification have occurred.
- Production ranking decisions must be calculated and validated by the backend, not trusted to client-side values.

## Stack
- React + TypeScript
- Vite
- CSS
- Lucide icons

## Run locally
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
npm run preview
```

## Deployment
Import this repository into Vercel. Framework preset: Vite. Build command: `npm run build`. Output directory: `dist`.

## Current scope
This is the frontend foundation only. Authentication, database persistence, Gemini integration, evidence review and live ranking data will be connected through the backend in later stages. No API keys belong in frontend environment variables.
