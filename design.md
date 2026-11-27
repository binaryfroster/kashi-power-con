# Design: Kashi Power Con

The locked system for the Kashi Power Con multi-page redesign. Every page shares these tokens and visual direction.

## System
- Genre: modern-minimal
- Shape of the first page: Workbench + Catalogue
- Theme: brand (white porcelain canvas anchored to KP Royal Cobalt #013B90, Deep Cobalt architectural field, and KP Crimson #CC0101 signal)
- Axes: light/grotesk-sans/cool
- Posture: committed

## Tokens
`tokens.css` is the source of truth:
- `--color-paper: oklch(99.5% 0.002 256)`
- `--color-paper-2: oklch(96.8% 0.006 256)`
- `--color-field: oklch(25% 0.13 262)` (Deep Cobalt contrast band & contact desk)
- `--color-ink: oklch(17.5% 0.032 262)`
- `--color-accent: oklch(37% 0.165 262)` (KP Royal Cobalt primary action)
- `--color-signal: oklch(49.5% 0.205 27)` (KP Crimson lightning mark & top datum bar)
- `--font-display: "Rethink Sans", system-ui, -apple-system, sans-serif`
- `--font-body: "IBM Plex Sans", system-ui, -apple-system, sans-serif`
- `--font-outlier: "JetBrains Mono", ui-monospace, monospace`

## Controls
- Primary: Single KP Royal Cobalt filled `.btn`, 6px radius, 48px height, tactile `translateY(1px)` on `:active`
- Secondary & CAD toolbar: Transparent background with hairline or bottom-rule indicator; never competes visually with `.btn`

## Motion
- Character: exponential ease-out (`--ease-out: cubic-bezier(0.22, 1, 0.36, 1)`), `transform` and `opacity` only, local Three.js PBR WebGL 3D switchgear twin with damped orbit, hinged door reveal, wireframe CAD overlay, and `prefers-reduced-motion` fallback.

## Exports
- `tokens.css`, `base.css`, `styles.css`, `assets/vendor/three.min.js`, `assets/panel-3d.js`, `assets/app.js` in `redesign/`.
