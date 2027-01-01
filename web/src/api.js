// Uses the Python server when config.js gives its address, and the same model in the browser when it does not answer.
export const SERVER = typeof window !== 'undefined' && typeof window.EQUALVIEW_API === 'string';
export const send = (path, body, signal) => fetch(window.EQUALVIEW_API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: signal || AbortSignal.timeout(2500) }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
export const post = async (path, body, fallback) => { if (!SERVER) return fallback(); try { return await send(path, body); } catch (e) { return fallback(); } };
// A free server sleeps when nobody visits. This first call wakes it before the visitor asks anything.
if (SERVER) fetch(window.EQUALVIEW_API + '/api/health').catch(() => {});
