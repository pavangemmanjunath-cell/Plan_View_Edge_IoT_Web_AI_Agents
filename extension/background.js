// The browser button: one click opens EqualView's agents in a small window of their own.
// The extension asks for no permissions. It cannot read or change the pages you visit.
import { EQUALVIEW } from './config.js';

chrome.action.onClicked.addListener(() => {
  chrome.windows.create({ url: `${EQUALVIEW}/?panel=1#assistant`, type: 'popup', width: 480, height: 860 });
});
