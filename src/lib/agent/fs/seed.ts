/** Starter project seeded into the virtual FS so the demo has files to edit. */
export const seedFiles: Record<string, string> = {
  "README.md": `# Promptly Demo Project

A small starter app the agent can edit, rename and extend.

## Scripts

- \`npm run dev\` — start the dev server
- \`npm run build\` — production build

## Structure

- \`src/App.tsx\` — root component
- \`src/index.css\` — global styles
`,
  "src/App.tsx": `import "./index.css";

export default function App() {
  return (
    <main className="app">
      <h1>Promptly Demo</h1>
      <p>Edit me with the agent's file tools.</p>
    </main>
  );
}
`,
  "src/index.css": `:root {
  color-scheme: light dark;
  font-family: system-ui, sans-serif;
}

.app {
  max-width: 42rem;
  margin: 4rem auto;
  padding: 0 1rem;
}
`,
  "package.json": `{
  "name": "promptly-demo",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build"
  }
}
`,
};
