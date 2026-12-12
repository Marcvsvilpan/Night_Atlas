# Documentation & Hygiene Ledger

## Files removed

- `.DS_Store` from the repository root, `backend/`, and `outputs/`.
- Empty `backend/` and `outputs/` directories after removing their Finder metadata.

No source, test, historical research, or scientific input files were removed. Generated `dist/` remains ignored and is recreated by `npm run build`.

## Files moved

- `NGC.csv`, `addendum.csv`, and `openngc_messier.csv` → `data/catalogues/`. These are preserved source inputs and are not fetched by the browser application.

## Files added or updated

- `README.md`: rewritten for a two-minute evaluator setup, walkthrough, methodology, data sources, commands, structure map, limitations, and links.
- `package.json` / `package-lock.json`: added accurate description and Node 20 engine; removed the unused npm Astronomy Engine dependency because the app imports the vendored module; added `dev`, `preview`, and `lint`.
- `scripts/serve.mjs`: dependency-free local static server for development and generated preview output.
- `scripts/lint.mjs`: recursive JavaScript syntax check.
- `.env.example`: documents that no variables are required and records the optional KaTeX module override.
- `data/catalogues/README.md`: explains the preserved input files and derived browser catalogue.
- `docs/catalogues/README.md`: corrected the moved Messier input path.
- `.gitignore`: ignores local `.env` files while retaining `.env.example`.

## Command verification

| Command | Result | Evidence |
|---|---|---|
| `npm ci` | PASS | Clean lockfile install; zero vulnerabilities reported. |
| `npm run lint` | PASS | 62 JavaScript files passed `node --check`. |
| `npm test` | PASS | Maths synchronization plus all 12 verification groups passed. |
| `npm run build` | PASS | 39 deployable files copied; `dist/asset-sizes.json` generated. |
| `npm run replay -- docs/examples/synthetic-reflection.json` | PASS | Existing synthetic replay command completed. |
| `npm run field -- docs/examples/synthetic-session.json` | PASS | Existing paired-field command completed. |
| `npm run dev` | BLOCKED BY SANDBOX | The process is syntactically valid, but this environment rejects local socket binding with `EPERM` before HTTP requests can be made. |
| `npm run preview` | BLOCKED BY SANDBOX | Same socket restriction; the command uses the same verified server implementation against `dist/`. |

The documented commands are deterministic and require no external service for installation, linting, build, replay, field analysis, or tests. The dev and preview servers require the host OS to permit a loopback listener.
