// Місток до системи: вібрація, надійне збереження, кнопка «Назад»
import { Preferences } from '@capacitor/preferences';
import { Haptics } from '@capacitor/haptics';
import { App } from '@capacitor/app';
import { StatusBar } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
window.NAT = { Preferences, Haptics, App, StatusBar, SplashScreen };
