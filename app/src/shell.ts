// The first script of every page of the package for browsers and of the program for the computer. It picks the language and
// tells the games where the list of games is. The phone app has the hall instead, see hall.ts.
import './pads';
import { pickLang } from './lang';

const root = document.documentElement;
root.lang = pickLang();
root.dataset.hall = 'index.html';
