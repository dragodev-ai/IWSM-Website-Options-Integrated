/* IWSM Live Market Backend Configuration
 * Once you deploy `backend/aliceblue` (via render.yaml / Dockerfile / VPS) with:
 *   IWSM_ALLOWED_ORIGINS=https://dragodev-ai.github.io
 *   IWSM_PUBLIC_LIVE_NSE=1
 *   ALICEBLUE_REFRESH_SECONDS=1
 * paste its HTTPS URL below (no trailing slash) so every visitor gets automatic
 * 1-second live Heatmap, Option Chain, Builder & Portfolio updates on GitHub Pages.
 * Example: window.IWSM_API_BASE = 'https://iwsm-live-market-api.onrender.com';
 */
window.IWSM_API_BASE = window.IWSM_API_BASE || '';
