import { defineConfig } from 'astro/config'; import preact from '@astrojs/preact';
const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? '/').split('/');
const userSite = repo?.endsWith('.github.io');
export default defineConfig({ site: owner ? `https://${owner}.github.io` : 'http://localhost:4321', base: owner && !userSite ? `/${repo}` : '/', integrations: [preact()], vite: { worker: { format: 'es' }, server: { fs: { allow: ['..'] } }, build: { target: 'es2022' } } });
