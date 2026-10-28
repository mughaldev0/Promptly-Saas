# Agent rules

- The app is frontend-only: prompt generation, ideas and AI-stack search run client-side from `src/lib/prompts.ts`; login/signup use browser-only demo accounts in `src/contexts/AuthContext.tsx`. Why: the user asked to remove the backend entirely.
- Keep the original Cloudly visual design (colours, hero, layout); only change text/content unless asked. Why: the user explicitly rejected redesigns.
