# Neural Escape — vertical slice

Install and run the development build:

```powershell
cd neural-escape
npm install
npm run dev
```

Create the bundled offline-capable release with `npm run build`, then serve `dist/` using any static web server. The optional web font falls back to local monospace fonts when offline.

Controls: WASD move, mouse look, Shift sprint, C crouch, Space jump, E interact/inspect, I inventory, H hint, P photo mode, Esc pause. Click the game to recapture the mouse.

Photo mode: WASD and mouse fly, Space/Control move vertically, Shift accelerates, U hides/shows controls, K captures a PNG, and P returns to the exact gameplay position.

The full 20-sector INITIATE campaign unlocks OPERATIVE. Completing each altered 20-sector campaign unlocks ARCHITECT and then SINGULARITY. Replay modes add new mandatory puzzle systems and altered evidence/layouts; they do not merely shorten timers.

Verification:

```powershell
npm run build
# Serve dist/ on port 8765, then:
node tests/runtime-smoke.mjs
npm audit
```

The browser test instantiates all 20 sectors plus each replay-variant system and fails on console errors, page exceptions, missing resources, or duplicate/missing sector identities.
