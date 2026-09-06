<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

# Ports (registry: ~/Projects/dotfiles/PORTS.md)

This app owns the **3800 block**: dev + e2e on **:3800** (baked into `npm run dev` and playwright.config.ts), local prod-smoke (`npm start`) on **:3810**. Never run it on 3000, and don't grab ad-hoc ports — stay inside 3800–3899.
<!-- END:nextjs-agent-rules -->
