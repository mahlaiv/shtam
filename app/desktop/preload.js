const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('NAT', { desk: 1 });
