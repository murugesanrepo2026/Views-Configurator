import React, { useEffect, useRef, useState } from "react";
import io from "socket.io-client";
import {
  AppBar, Toolbar, Typography, Button,
  Select, MenuItem, Box, Tabs, Tab,
  Card, CardContent, Grid, TextField
} from "@mui/material";

const Console = ({ logs }) => (
  <Card sx={{ height: 400, overflow: "auto" }}>
    <CardContent>
      {logs.map((l, i) => (
        <div key={i} style={{ color: l.color }}>{l.msg}</div>
      ))}
    </CardContent>
  </Card>
);

const Config = ({
  sensitivity, setSensitivity,
  range, setRange,
  mult, setMult,
  manualVal, setManualVal,
  liveData,
  onSetConfig,
  onSave,
  onZero
}) => (
  <Grid container spacing={2}>
    <Grid item xs={6}>
      <Card><CardContent>
        <Typography variant="h6">I/P Config</Typography>

        <TextField fullWidth label="Sensitivity" value={sensitivity}
          onChange={e => setSensitivity(e.target.value)} sx={{ my:1 }}/>

        <TextField fullWidth label="Range" value={range}
          onChange={e => setRange(e.target.value)} sx={{ my:1 }}/>

        <TextField fullWidth label="Multiplication" value={mult}
          onChange={e => setMult(e.target.value)} sx={{ my:1 }}/>

        <Button variant="contained" onClick={onSetConfig}>
          Set Config
        </Button>
      </CardContent></Card>
    </Grid>

    <Grid item xs={6}>
      <Card><CardContent>
        <Typography variant="h6">Calibration</Typography>

        <Typography variant="h4" align="center" sx={{ my:2 }}>
          {liveData}
        </Typography>

        <Button variant="outlined" onClick={onZero}>Zero</Button>

        <TextField fullWidth label="Set Value" value={manualVal}
          onChange={e => setManualVal(e.target.value)} sx={{ my:1 }}/>

        <Button variant="contained" onClick={onSave}>
          Save
        </Button>
      </CardContent></Card>
    </Grid>
  </Grid>
);

export default function SerialDashboard() {
  const [baud, setBaud] = useState("115200");
  const [connected, setConnected] = useState(false);
  const [logs, setLogs] = useState([]);
  const [tab, setTab] = useState(0);

  const [sensitivity, setSensitivity] = useState("");
  const [range, setRange] = useState("");
  const [mult, setMult] = useState("");
  const [manualVal, setManualVal] = useState("");
  const [liveData, setLiveData] = useState("--");

  const portRef = useRef(null);
  const readerRef = useRef(null);
  const keepReading = useRef(false);

  const appendLog = (msg, color="black") => {
    const time = new Date().toLocaleTimeString();
    setLogs(prev => [...prev, { msg:`[${time}] ${msg}`, color }]);
  };



  // SERIAL
  const connect = async () => {
    try {
      const port = await navigator.serial.requestPort();
      await port.open({ baudRate: parseInt(baud) });

      portRef.current = port;
      setConnected(true);
      appendLog("Connected", "green");

      startReading();
    } catch(e) {
      appendLog(e.message, "red");
    }
  };

  const disconnect = async () => {
    keepReading.current = false;

    if (readerRef.current) {
      await readerRef.current.cancel();
      readerRef.current.releaseLock();
    }

    if (portRef.current) {
      await portRef.current.close();
    }

    setConnected(false);
  };

  const startReading = async () => {
    const decoder = new TextDecoderStream();
    portRef.current.readable.pipeTo(decoder.writable);

    const reader = decoder.readable.getReader();
    readerRef.current = reader;
    keepReading.current = true;

    while (keepReading.current) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) appendLog(value.trim(), "blue");
    }
  };

  // AUTO RECONNECT
  useEffect(() => {
    const handler = async () => {
      appendLog("Device disconnected", "red");
      setConnected(false);

      const ports = await navigator.serial.getPorts();
      if (ports.length) {
        try {
          await ports[0].open({ baudRate: parseInt(baud) });
          portRef.current = ports[0];
          setConnected(true);
          appendLog("Auto reconnected", "green");
          startReading();
        } catch {}
      }
    };

    navigator.serial.addEventListener("disconnect", handler);
    return () => navigator.serial.removeEventListener("disconnect", handler);
  }, [baud]);

  const send = async (cmd) => {
    const writer = portRef.current.writable.getWriter();
    await writer.write(new TextEncoder().encode(cmd));
    writer.releaseLock();
    appendLog(cmd, "blue");
  };

  return (
    <Box>
      <AppBar position="static">
        <Toolbar>
          <Typography sx={{ flexGrow:1 }}>
            Serial Dashboard
          </Typography>

          <Select value={baud}
            onChange={e => setBaud(e.target.value)}
            size="small"
            sx={{ mr:2, color:"white" }}
          >
            <MenuItem value="115200">115200</MenuItem>
            <MenuItem value="9600">9600</MenuItem>
          </Select>

          <Button color="inherit" onClick={connect} disabled={connected}>
            Connect
          </Button>

          <Button color="inherit" onClick={disconnect} disabled={!connected}>
            Disconnect
          </Button>
        </Toolbar>
      </AppBar>

      <Tabs value={tab} onChange={(e,v)=>setTab(v)}>
        <Tab label="Console"/>
        <Tab label="Config"/>
      </Tabs>

      <Box p={2}>
        {tab===0 && <Console logs={logs}/>}
        {tab===1 && (
          <Config
            sensitivity={sensitivity} setSensitivity={setSensitivity}
            range={range} setRange={setRange}
            mult={mult} setMult={setMult}
            manualVal={manualVal} setManualVal={setManualVal}
            liveData={liveData}
            onSetConfig={()=>send(`$CONFIG, ${sensitivity}, ${range}, ${mult}!\r\n`)}
            onSave={()=>send(`$CAL,${manualVal}!\r\n`)}
            onZero={()=>send(`$ZERO!\r\n`)}
          />
        )}
      </Box>
    </Box>
  );
}