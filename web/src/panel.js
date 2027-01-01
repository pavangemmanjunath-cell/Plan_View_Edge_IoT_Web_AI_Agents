// Panel mode: ?panel=1 shows only the chat, for the EqualView button on other websites and the
// browser button. The rest of the page still runs underneath, so the agents' functions work as usual.
if (new URLSearchParams(location.search).has('panel')) {
  document.documentElement.classList.add('panel');
  document.title = 'EqualView agents';
}
