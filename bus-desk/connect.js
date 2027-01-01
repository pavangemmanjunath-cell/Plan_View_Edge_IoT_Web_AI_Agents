// The "Connect your AI model" page. A visitor brings a key from any provider that speaks
// the OpenAI chat format. The key goes only to that provider, never to this site's server.
// By default it lives in this tab only (sessionStorage, through the runtime's own byok.js).
// If the visitor asks to keep it, only an AES-GCM encrypted copy is stored, locked with a
// passphrase through PBKDF2. The plain key is never written to localStorage or a cookie.
// The same file serves EqualView (web/) and the Arrival Bus Desk (bus-desk/).
import { deleteByokProfile, loadByokStore, saveTabByokSetup } from "./runtime/byok.js";

export const VAULT_ITEM = "equalview-key-vault-v1";
export const ROUNDS = 600000;

// Router addresses and default models, as in the runtime's own provider list.
export const PROVIDERS = [
  { id: "anthropic", name: "Anthropic (Claude)", router: "https://api.anthropic.com/v1", model: "claude-haiku-5-5",
    models: ["claude-haiku-5-5", "claude-sonnet-4-6", "claude-sonnet-5-5", "claude-opus-5-5"], prefixes: ["sk-ant-"],
    keyUrl: "https://console.anthropic.com/settings/keys", note: "Billing may be required. Haiku is fast, which helps calls to partner sites finish within the 90 seconds each message gets." },
  { id: "openai", name: "OpenAI", router: "https://api.openai.com/v1", model: "gpt-5.5",
    models: ["gpt-5.5", "gpt-5.5-mini"], prefixes: ["sk-proj-", "sk-svcacct-"],
    keyUrl: "https://platform.openai.com/api-keys", note: "Billing may be required." },
  { id: "google", name: "Google AI Studio (Gemini)", router: "https://generativelanguage.googleapis.com/v1beta/openai", model: "models/gemini-3.8-flash",
    models: ["models/gemini-3.8-flash"], prefixes: ["AIza", "AQ."],
    keyUrl: "https://aistudio.google.com/apikey", note: "Has a free tier." },
  { id: "groq", name: "Groq", router: "https://api.groq.com/openai/v1", model: "openai/gpt-oss-120b",
    models: ["openai/gpt-oss-120b"], prefixes: ["gsk_"],
    keyUrl: "https://console.groq.com/keys", note: "Has a free tier." },
  { id: "openrouter", name: "OpenRouter (many models)", router: "https://openrouter.ai/api/v1", model: "google/gemma-4-31b-it:free",
    models: ["google/gemma-4-31b-it:free", "anthropic/claude-sonnet-4.6", "openai/gpt-5.5"], prefixes: ["sk-or-"],
    keyUrl: "https://openrouter.ai/settings/keys", note: "Some models are free." },
  { id: "otari", name: "Otari", router: "https://api.otari.ai/api/v1", model: "alibaba/qwen3.8-flash",
    models: ["alibaba/qwen3.8-flash"], prefixes: ["otk_"],
    keyUrl: "https://otari.ai", note: "Billing may be required." },
  { id: "custom", name: "Other (any OpenAI-compatible address)", router: "", model: "",
    models: [], prefixes: [], keyUrl: "", note: "For example a local model: http://localhost:11434/v1" },
];

/** The provider whose longest key prefix matches, or null. */
export function providerForKey(key) {
  let best = null, length = 0;
  for (const p of PROVIDERS) for (const prefix of p.prefixes) {
    if (String(key).trim().startsWith(prefix) && prefix.length > length) { best = p; length = prefix.length; }
  }
  return best;
}

/** A router address must be https, or plain http only on this computer. */
export function routerProblem(router) {
  let url;
  try { url = new URL(router); } catch { return "Enter the provider's full address, starting with https://"; }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) return "The provider address must start with https:// (plain http only for a model on this computer).";
  if (url.username || url.password || url.search || url.hash) return "The provider address must not contain a password, a ? or a #.";
  return "";
}

const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

async function lockKey(passphrase, salt) {
  const base = await crypto.subtle.importKey("raw", enc.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ROUNDS }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

/** Encrypt the setup's key with the passphrase. Router and model are not secret. */
export async function sealSetup({ key, router, model, provider }, passphrase) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await lockKey(passphrase, salt), enc.encode(key));
  return { v: 1, kdf: "PBKDF2-SHA-256", rounds: ROUNDS, cipher: "AES-GCM-256", provider, router, model, salt: b64(salt), iv: b64(iv), data: b64(data) };
}

/** Decrypt a sealed setup. Throws if the passphrase is wrong. */
export async function openSetup(sealed, passphrase) {
  const lock = await lockKey(passphrase, unb64(sealed.salt));
  const key = dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(sealed.iv) }, lock, unb64(sealed.data)));
  return { key, router: sealed.router, model: sealed.model, provider: sealed.provider };
}

/** Ask the provider for a tiny answer, so a wrong key, model or address shows now. */
export async function testSetup({ key, router, model }) {
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${key}` };
  if (new URL(router).hostname === "api.anthropic.com") headers["anthropic-dangerous-direct-browser-access"] = "true";
  let reply;
  try {
    reply = await fetch(`${router.replace(/\/$/, "")}/chat/completions`, {
      method: "POST", headers, referrerPolicy: "no-referrer", credentials: "omit",
      body: JSON.stringify({ model, max_tokens: 16, messages: [{ role: "user", content: "Reply with the word OK." }] }),
    });
  } catch {
    return { ok: false, reason: "The provider could not be reached. Check the address and your connection." };
  }
  if (reply.ok) {
    const body = await reply.json().catch(() => ({}));
    return { ok: true, model: body.model || model };
  }
  const why = { 400: "The provider refused the request. Check the model name.", 401: "The key was not accepted. Check that you pasted all of it.",
    403: "The key has no access to this model or service.", 404: "The address or the model was not found.",
    429: "The provider says you have reached a limit or have no credit left." }[reply.status] || "The provider answered with an error.";
  return { ok: false, reason: `${why} (HTTP ${reply.status})` };
}

function readVault() {
  try { const v = JSON.parse(localStorage.getItem(VAULT_ITEM) || "null"); return v && v.v === 1 && v.data ? v : null; } catch { return null; }
}

function start() {
  const $ = id => document.getElementById(id);
  const form = $("key-form"), provider = $("provider"), router = $("router"), model = $("model"), key = $("key"), result = $("result");
  const say = (el, text, good) => { el.textContent = text; el.className = good === undefined ? "" : good ? "ok" : "bad"; };
  for (const p of PROVIDERS) provider.append(new Option(p.name, p.id));
  const chosen = () => PROVIDERS.find(p => p.id === provider.value);

  const showProvider = (keepModel = false) => {
    const p = chosen();
    $("router-row").hidden = p.id !== "custom";
    if (p.id !== "custom") router.value = p.router;
    if (!keepModel || !model.value) model.value = p.model;
    $("model-list").replaceChildren(...p.models.map(m => new Option(m, m)));
    $("provider-note").textContent = p.note;
    const link = $("key-link");
    link.hidden = !p.keyUrl;
    if (p.keyUrl) link.href = p.keyUrl;
  };
  provider.addEventListener("change", () => showProvider());
  key.addEventListener("input", () => {
    const p = providerForKey(key.value);
    if (p && p.id !== provider.value) { provider.value = p.id; showProvider(); }
  });
  $("show").addEventListener("click", e => {
    const showing = key.type === "text";
    key.type = showing ? "password" : "text";
    e.currentTarget.textContent = showing ? "Show" : "Hide";
    e.currentTarget.setAttribute("aria-pressed", String(!showing));
  });
  for (const r of form.elements.keep) r.addEventListener("change", () => { $("pass-row").hidden = form.elements.keep.value !== "vault"; });
  showProvider();

  const setup = () => {
    const s = { key: key.value.trim(), router: router.value.trim().replace(/\/$/, ""), model: model.value.trim(), provider: provider.value };
    const problem = !s.key ? "Paste your API key." : routerProblem(s.router) || (!s.model ? "Enter a model name." : "");
    return { s, problem };
  };
  const go = s => {
    saveTabByokSetup({ key: s.key, router: s.router, model: s.model });
    location.assign("./#assistant");
  };

  $("test").addEventListener("click", async e => {
    const button = e.currentTarget; // currentTarget is gone after the first await
    const { s, problem } = setup();
    if (problem) return say(result, problem, false);
    button.disabled = true; say(result, "Asking the provider…");
    const t = await testSetup(s);
    button.disabled = false;
    say(result, t.ok ? `It works: ${t.model} answered. Now choose Save and start the agents.` : t.reason, t.ok);
  });

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const { s, problem } = setup();
    if (problem) return say(result, problem, false);
    if (form.elements.keep.value === "vault") {
      const pass = $("pass").value, again = $("pass2").value;
      if (pass.length < 8) return say(result, "Choose a passphrase of at least 8 characters.", false);
      if (pass !== again) return say(result, "The two passphrases are not the same.", false);
      say(result, "Locking your key…");
      localStorage.setItem(VAULT_ITEM, JSON.stringify(await sealSetup(s, pass)));
    }
    go(s);
  });

  const vault = readVault();
  if (vault) {
    $("unlock").hidden = false;
    const p = PROVIDERS.find(x => x.id === vault.provider);
    $("unlock-what").textContent = `A locked key for ${p ? p.name : "your provider"}, model ${vault.model}, is saved on this device.`;
    $("unlock-form").addEventListener("submit", async e => {
      e.preventDefault();
      try { go(await openSetup(vault, $("unlock-pass").value)); }
      catch { say(result, "That passphrase does not open the saved key.", false); $("unlock-pass").select(); }
    });
    $("forget-saved").addEventListener("click", () => { localStorage.removeItem(VAULT_ITEM); $("unlock").hidden = true; });
  }

  $("forget-all").addEventListener("click", () => {
    localStorage.removeItem(VAULT_ITEM);
    saveTabByokSetup(null);
    // Keys saved earlier in the chat panel's own settings go too.
    for (const profile of loadByokStore().profiles) deleteByokProfile(profile.id);
    $("unlock").hidden = true;
    key.value = "";
    say($("forgot"), "Your key is gone from this tab and this device.", true);
  });
}

if (typeof document !== "undefined" && document.getElementById("key-form")) start();
