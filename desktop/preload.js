const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('signspeakDesktop', {
  platform: process.platform,
  isDesktopApp: true,
});
