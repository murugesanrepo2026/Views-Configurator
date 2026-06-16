
import React, { useState, useEffect } from "react";
import { CssBaseline } from "@mui/material";
import {
  AppBar, Toolbar, Typography, Button, Tabs, Tab, Box, Select, MenuItem,
  IconButton, createTheme, ThemeProvider, Link
} from "@mui/material";
import Brightness4Icon from "@mui/icons-material/Brightness4";
import Brightness7Icon from "@mui/icons-material/Brightness7";
import io from "socket.io-client";

import Console from "./components/Console";
import Config from "./components/Config";
import useSerial from "./components/useSerial";
import TopBar from "./components/TopBar";
import Dashboard from "./components/Dashboard";

export default function App() {
  // ---------- DARK MODE STATE ----------
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem("darkMode");
    if (saved !== null) return saved === "true";
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  const theme = createTheme({
    palette: {
      mode: darkMode ? "dark" : "light",
      primary: { main: "#1976d2" },
      background: {
        default: darkMode ? "#2a3953ff" : "#f0f2f5",
        paper: darkMode ? "#344767" : "#ffffff",
      },
    },
  });

  //d5e9bbff
  const toggleDarkMode = () => {
    setDarkMode(prev => {
      const newMode = !prev;
      localStorage.setItem("darkMode", newMode);
      return newMode;
    });
  };


  // ---------- EXISTING STATE ----------
  const [logs, setLogs] = useState([]);
  const [baud, setBaud] = useState("9600");
  const [tab, setTab] = useState(0);

  const [sensitivity, setSensitivity] = useState("");
  const [range, setRange] = useState("");
  const [mult, setMult] = useState("");
  //const [manualVal, setManualVal] = useState("");
  // const [liveData, setLiveData] = useState("--");

  const [label, setLabel] = useState(() => localStorage.getItem("label") || "");
  const [unit, setUnit] = useState(() => localStorage.getItem("unit") || "");
  const [low, setLow] = useState(() => localStorage.getItem("low") || "");
  const [high, setHigh] = useState(() => localStorage.getItem("high") || "");

  const [manualVal, setManualVal] = useState(() => {
    const saved = localStorage.getItem("manualVal");
    return saved !== null ? saved : "";
  });

  const [sensorValues, setSensorValues] = useState({ s1: "--", s2: "--", avg: "--" });

  useEffect(() => {
    const handler = (e) => {
      const data = e.detail;
      setSensorValues({
        s1: data.s1 !== null ? data.s1 : "--",
        s2: data.s2 !== null ? data.s2 : "--",
        avg: data.avg !== null ? data.avg : "--"
      });
    };
    window.addEventListener("sensorData", handler);
    return () => window.removeEventListener("sensorData", handler);
  }, []);

  useEffect(() => {
    localStorage.setItem("manualVal", manualVal);
  }, [manualVal]);

  const [liveData, setLiveData] = useState({ value: "--", timestamp: 0 });

  const appendLog = (msg, color = "black") => {
    const time = new Date().toLocaleTimeString();
    setLogs(prev => [...prev, { msg: `[${time}] ${msg}`, color }]);
  };

  const { connect, disconnect, send, connected } = useSerial(appendLog, baud);

  // SOCKET (unchanged)
  // useEffect(() => {
  //   const socket = io(`http://${window.location.hostname}:84`, {
  //     transports: ["websocket"]
  //   });
  //   socket.on("log_update", log => {
  //     appendLog(`${log.time} ${log.msg}`, log.color);
  //   });
  //   return () => socket.disconnect();
  // }, []);

  useEffect(() => {
    const handler = (e) => {
      setLiveData(e.detail || "--");
    };9600
    window.addEventListener("liveData", handler);
    return () => window.removeEventListener("liveData", handler);
  }, []);

  //  useEffect(() => {
  //     if (tab === 2) {
  //       setLogs([]);
  //     }
  //   }, [tab]);


  const refresh = async () => {
    await disconnect({ manual: true });
    setLogs([]);
    // setSensitivity("");
    // setRange("");
    // setMult("");
    setManualVal("");
    //localStorage.removeItem("manualVal"); // ← also clear storage
    //setLiveData("--");
    setLiveData({ value: "--", timestamp: 0 });
    appendLog("✅ Application refreshed", "green");
    window.location.reload();
  };


  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ minHeight: "98vh", display: "flex", flexDirection: "column", bgcolor: "background.default" }}>
        <Box sx={{ flex: 1 }}>
          <TopBar
            baud={baud}
            setBaud={setBaud}
            connect={connect}
            disconnect={() => disconnect({ manual: true })}
            refresh={refresh}
            connected={connected}
            tab={tab}
            setTab={setTab}
            darkMode={darkMode}
            toggleDarkMode={toggleDarkMode}
          />

          {/* MAIN CONTENT AREA */}
          <Box sx={{ width: "100%", maxWidth: "1600px", margin: "0 auto", p: 2 }}>
            {tab === 0 && <Dashboard
              sensor1={sensorValues.s1}
              sensor2={sensorValues.s2}
              average={sensorValues.avg}
              connected={connected}
              send={send}
              label={label}
              setLabel={setLabel}
              unit={unit}
              setUnit={setUnit}
              low={low}
              setLow={setLow}
              high={high}
              setHigh={setHigh}
            />}
            {tab === 1 && (
              <Config
                sensitivity={sensitivity} setSensitivity={setSensitivity}
                range={range} setRange={setRange}
                mult={mult} setMult={setMult}
                manualVal={manualVal} setManualVal={setManualVal}
                liveData={liveData.value}
                send={send}
                logs={logs}
                connected={connected}
                setLabel={setLabel}
                setUnit={setUnit}
                setLow={setLow}
                setHigh={setHigh}
              />
            )}
            {/* Console tab is removed – you can add it later by extending the tabs array in TopBar */}

            {tab === 2 && (
              <Console
                logs={logs}
                connected={connected}
                send={send}
                clearLogs={() => setLogs([])}
              />
            )}

          </Box>
        </Box>



        {/* FOOTER (unchanged) */}
        {/* <Box sx={{ textAlign: "center", py: 2, borderTop: "1px solid", borderColor: "divider", bgcolor: "background.paper" }}>
        <Typography fontSize="1rem" fontWeight="bold" color="text.primary">
          © 2026, Made in 🇮🇳 by <b>SeethaRam Mechatronics Pvt Ltd</b>
        </Typography>
      </Box> */}

        {/* FOOTER */}
        <Box
          sx={{
            width: "100%",
            display: "flex",
            flexDirection: { xs: "column", lg: "row" },
            justifyContent: "center",
            alignItems: "center",
            py: 2,
            px: 1.5,
            borderTop: "1px solid",
            borderColor: "divider",
            bgcolor: "background.paper",
            gap: 18,
          }}
        >
          <Box
            sx={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              flexWrap: "wrap",
              color: "text.secondary",
              fontSize: "0.875rem",
            }}
          >
            &copy; {new Date().getFullYear()}, Made in 🇮🇳
            <Box component="span" sx={{ mx: 0.5 }}>by</Box>
            <Link
              href="https://www.seetharam.in/"
              target="_blank"
              rel="noopener noreferrer"
              sx={{
                fontWeight: "medium",
                color: "text.primary",
                textDecoration: "none",
                '&:hover': { textDecoration: "underline" },
              }}
            >
              SeethaRam Mechatronics Pvt Ltd
            </Link>
          </Box>

        {/* Download .exe button */}
        <Button
          variant="outlined"
          size="small"
          component="a"
          href="/SRMPLApp%20Setup%201.0.0.exe"   // adjust path to your .exe file
          download                                      // forces download, not navigation
          sx={{
            textTransform: "none",
            borderColor: "primary.main",
            color: "text.primary",
            '&:hover': { borderColor: "primary.dark", bgcolor: "action.hover" }
          }}
        >
          📥 Download .exe file
        </Button>     

        </Box>


      </Box>
    </ThemeProvider>
  );

}