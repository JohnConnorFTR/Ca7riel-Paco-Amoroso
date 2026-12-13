/* MODO PAPOTA — ventana de escritorio (Electron) */
const { app, BrowserWindow } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 640,
    minHeight: 360,
    fullscreen: true,
    frame: false,
    autoHideMenuBar: true,
    backgroundColor: '#07050e',
    webPreferences: {
      backgroundThrottling: false,
      // el juego no usa Node: sólo canvas, WebAudio y WebRTC
      nodeIntegration: false,
      contextIsolation: true
    }
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, '..', 'jugar.html'));
  // F11 alterna pantalla completa, ESC sale del modo completo
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') win.setFullScreen(!win.isFullScreen());
  });
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
