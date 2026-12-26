// Місток до системи: вібрація, надійне збереження, кнопка «Назад», хмара гравця
import { registerPlugin } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { Haptics } from '@capacitor/haptics';
import { App } from '@capacitor/app';
import { StatusBar } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
const p = registerPlugin('ShtamCloud');
// проксі плагіна не можна повертати з async-функцій, тому лише потрібні дії
const Cloud = { info: () => p.info(), get: () => p.get(), put: o => p.put(o), googleToken: o => p.googleToken(o), googleOff: () => p.googleOff() };
window.NAT = { Preferences, Haptics, App, StatusBar, SplashScreen, Cloud };
