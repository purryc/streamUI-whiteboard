# streamUI whiteboard

## Scope and structure
- Independent source repository for the voice-driven flowchart and meeting whiteboard.
- `canvas/`: application, server adapters, checks and QA. Read canvas/AGENTS.md before editing.
- `components/` and `catalog.json`: eight editable chart-family SVG source assets and catalog.
- Root: project overview, repository rules and ignore rules. Keep generated archives outside version control.
- Do not commit .env files (except the credential-free .env.example), credentials, browser projects, recordings, node_modules or dist.
- Use direct implementation unless the user explicitly selects a specification framework.
- Validate scoped behavior and build before delivery; keep mock tests, real-provider tests and human microphone reports distinct.
- 2026-12-08: user authorized initial GitHub source publication to purryc/streamUI-whiteboard. Default private visibility; no deployment. Future push or deployment requires user instructions.
