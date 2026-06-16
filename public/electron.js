// public/electron.js
const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1000,
    height: 800,
    icon: path.join(__dirname, '../build/Crop.png'), 
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });



// Inside electron.js, in createWindow(), after mainWindow is created:

mainWindow.webContents.session.on('select-serial-port', (event, portList, webContents, callback) => {
  event.preventDefault();

  if (!portList.length) {
    callback('');
    dialog.showErrorBox('No Serial Ports', 'No serial ports found.');
    return;
  }

  const selectionWindow = new BrowserWindow({
    parent: mainWindow,
    modal: true,
    width: 400,
    height: 300,
    show: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  selectionWindow.loadURL(`data:text/html,
    <!DOCTYPE html>
    <html>
    <head><title>Select Serial Port</title></head>
    <body>
      <h3>Choose a serial port</h3>
      <select id="portSelect" size="5" style="width:100%">
        ${portList.map(port => `<option value="${port.portId}">${port.displayName || port.portName || port.portId}</option>`).join('')}
      </select>
      <br><br>
      <button id="connectBtn">Connect</button>
      <button id="cancelBtn">Cancel</button>
      <script>
        const { ipcRenderer } = require('electron');
        document.getElementById('connectBtn').onclick = () => {
          const select = document.getElementById('portSelect');
          const selectedId = select.value;
          ipcRenderer.send('serial-port-selected', selectedId);
        };
        document.getElementById('cancelBtn').onclick = () => {
          ipcRenderer.send('serial-port-selected', '');
        };
      </script>
    </body>
    </html>
  `);

  selectionWindow.once('ready-to-show', () => {
    selectionWindow.show();
  });

  ipcMain.once('serial-port-selected', (_, selectedPortId) => {
    selectionWindow.close();
    callback(selectedPortId || '');
  });
});

 
// Grant automatic permission for all serial ports
mainWindow.webContents.session.setDevicePermissionHandler((details) => {
  if (details.deviceType === 'serial') {
    return true;  // Always allow
  }
  return false;
});

  // Optional: listen for newly added ports (for auto-reconnect)
  mainWindow.webContents.session.on('serial-port-added', (event, port) => {
    console.log('Serial port added:', port);
    // You can forward this to the renderer to update a UI list
  });

  mainWindow.loadFile(path.join(__dirname, '../build/index.html'));
  // mainWindow.webContents.openDevTools(); // optional
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});