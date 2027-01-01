// Fills in this site's own address in the code to copy, and copies it.
(() => {
  const base = new URL('./', location.href).href.replace(/\/$/, '');
  const snippet = `<script src="${base}/embed.js" defer></script>`;
  document.getElementById('snippet').textContent = snippet;
  document.getElementById('link').textContent = `${base}/?panel=1#assistant`;
  document.getElementById('copy').addEventListener('click', async () => {
    const say = document.getElementById('copied');
    try { await navigator.clipboard.writeText(snippet); say.textContent = 'Copied.'; } catch { say.textContent = 'Select the line above and copy it.'; }
  });
})();
