// The first script of the lobby in the program for the computer, where a list of games is the page before it. The phone app
// has hall.ts for this.
import './pads';

document.documentElement.dataset.home = '../index.html';
// The first time in the language of the list.
try { if (!localStorage.lobby && localStorage['app-lang']) localStorage.lobby = JSON.stringify({ lang: localStorage['app-lang'] }); } catch { /* Then in that of the device. */ }
