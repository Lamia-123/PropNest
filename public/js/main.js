import { state, api, render, toast, go } from './core.js';
import './public.js';
import './workspace.js';
import './workspace2.js';
import './market.js';

// Save / unsave from any listing card or detail page.
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-save]');
  if (!btn) return;
  e.preventDefault();
  if (!state.user) return go(`#/login?next=${encodeURIComponent(location.hash)}`);
  try {
    const r = await api(`/api/saved/${btn.dataset.save}`, { method: 'POST', body: {} });
    document.querySelectorAll(`[data-save="${btn.dataset.save}"]`).forEach((b) => {
      b.setAttribute('aria-pressed', r.saved);
      b.setAttribute('aria-label', r.saved ? 'Remove from saved' : 'Save property');
      const span = b.querySelector('span'); if (span) span.textContent = r.saved ? 'Saved' : 'Save';
    });
    toast(r.saved ? 'Saved to your workspace' : 'Removed from saved');
  } catch (err) { toast(err.message, 'error'); }
});

async function boot() {
  const [meta, me] = await Promise.all([api('/api/meta'), api('/api/me')]);
  state.meta = meta;
  state.user = me.user;
  state.unread = me.unread || 0;
  window.addEventListener('hashchange', async () => {
    // keep the unread count fresh on navigation inside the workspace
    if (state.user && location.hash.startsWith('#/app')) {
      try { const m = await api('/api/me'); state.user = m.user; state.unread = m.unread || 0; } catch { /* ignore */ }
    }
    render();
  });
  render();
}
boot().catch((e) => {
  document.getElementById('app').innerHTML = `<main id="main" style="padding:64px 24px;max-width:640px;margin:auto"><h1>PropNest could not start</h1><p>${e.message}</p><p>Make sure the server is running (<code>npm start</code>) and reload the page.</p></main>`;
});
