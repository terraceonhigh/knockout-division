# Knockout Division

Open **Knockout.html** directly in a desktop browser with WebGL 2. The standalone build includes Three.js r179 and needs no network connection. Select a mode, palette and seed. Click Play Match to capture the mouse.

- DM puts you against nine bots. Reach 30 knockouts or lead after eight minutes. Press Z for radar, X to drop a jack trap and C to call a glove down the corridor ahead. The rewards unlock at 3, 5 and 7 consecutive knockouts.
- DE puts you on blue with four bots. Buy with 1–3 during the first seven seconds. Hold E on A or B for four seconds to plant. Defenders have 35 seconds to reach the armed site and complete a seven-second defuse. Both teams switch roles after round six. First to seven wins.

Move with WASD, sprint with left Shift and jump with Space. Aim with the mouse, fire with left click and zoom with right click. If mouse capture is denied, drag to look and use F to fire. Arrow keys also turn the camera. Use 1–3 for repeater, shotgun and pistol, R to reload, V to punch, Tab for scores and Escape to pause.

Run `node build.js` after changing the source to regenerate the standalone file. Run `npm test` for simulation and packaging checks. Optionally use `npm start` to serve the source at http://127.0.0.1:4190. Third-party runtime licenses are in vendor/LICENSE.
