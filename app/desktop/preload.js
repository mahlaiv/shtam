// Гра отримує лише ці кілька дій, а не доступ до системи
const { contextBridge, ipcRenderer: r } = require('electron');
contextBridge.exposeInMainWorld('NAT', {
  desk: 1,
  cloud: { info: () => r.invoke('cloud:info'), get: () => r.invoke('cloud:get'), put: s => r.invoke('cloud:put', String(s)) },
  google: { token: ask => r.invoke('google:token', !!ask), off: () => r.invoke('google:off') },
});
