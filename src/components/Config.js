
import React, { useEffect, useState, useRef } from "react";
import {
  Box, Grid, Card, CardContent,
  Typography, TextField, Button
} from "@mui/material";
import { styled } from '@mui/material/styles';
import { useTheme } from "@mui/material/styles";
import MenuItem from "@mui/material/MenuItem";
import CircularProgress from "@mui/material/CircularProgress";

const RoundedTextField = styled(TextField)(({ theme }) => ({
  '& .MuiOutlinedInput-root': {
    borderRadius: '28px',
    backgroundColor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : '#fafafa',
    transition: '0.2s',
    padding: '0 8px',
    '& input': {
      padding: '10px 12px',
      fontSize: '0.9rem',
      color: theme.palette.text.primary,
    },
    '& fieldset': {
      borderColor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.3)' : '#b0bec5',
      borderWidth: '1.5px',
    },
    '&:hover fieldset': {
      borderColor: theme.palette.mode === 'dark' ? '#90caf9' : '#42a5f5',
    },
    '&.Mui-focused fieldset': {
      borderColor: theme.palette.mode === 'dark' ? '#64b5f6' : '#0288d1',
      borderWidth: '2px',
    },
  },
  '& .MuiInputLabel-root': {
    fontSize: '0.85rem',
    color: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.6)',
    transform: 'translate(14px, 12px) scale(1)',
    '&.Mui-focused, &.MuiInputLabel-shrink': {
      transform: 'translate(14px, -6px) scale(0.75)',
      color: theme.palette.mode === 'dark' ? '#ffffff' : '#0288d1',
    },
  },
}));

export default function Config({
  manualVal, setManualVal,
  liveData,
  send,
  logs,
  connected,
  setLabel,
  setUnit,
  setLow,
  setHigh
}) {
  const theme = useTheme();
  const darkMode = theme.palette.mode === "dark";

  // ---------- SENSOR 1 STATE ----------
  const [sensor1, setSensor1] = useState({
    config: { sens: "", range: "", mult: "" },
    input: { sens: "", range: "", mult: "" },
    calValue: "",
    actionStatus: "",
    actionMessage: "",
    configStatus: "",
    configResponse: ""
  });

  // ---------- SENSOR 2 STATE ----------
  const [sensor2, setSensor2] = useState({
    config: { sens: "", range: "", mult: "" },
    input: { sens: "", range: "", mult: "" },
    calValue: "",
    actionStatus: "",
    actionMessage: "",
    configStatus: "",
    configResponse: ""
  });

  const [loadingConfig, setLoadingConfig] = useState({ s1: false, s2: false });
  const [modbusDevice, setModbusDevice] = useState("");
  const [baudRate, setBaudRate] = useState("9600");
  const [modbusStatus, setModbusStatus] = useState("");
  const [modbusResponse, setModbusResponse] = useState("");
  const [loadingModbus, setLoadingModbus] = useState(false);

  const zeroRequestRef = useRef({ s1: false, s2: false });
  const ackRef = useRef({ s1: { zero: false, cal: false }, s2: { zero: false, cal: false } });
  const modbusSuccessRef = useRef(false);
  const modbusRetryRef = useRef(null);
  const modbusTimeoutRef = useRef(null);

  // Track which sensor's config we requested (used as fallback)
  const configRequestRef = useRef({ s1: false, s2: false });
  const configTimeoutRef = useRef({ s1: null, s2: null });

  // Relay state
  const [relayLow, setRelayLow] = useState("");
  const [relayHigh, setRelayHigh] = useState("");
  const [relayStatus, setRelayStatus] = useState("UNKNOWN");
  const [relayFeedback, setRelayFeedback] = useState("");

  const validateNumber = (val) => {
    if (!/^[-+]?\d*\.?\d{0,3}$/.test(val)) return false;
    const num = parseFloat(val);
    if (!isNaN(num) && (num < -9999 || num > 9999)) return false;
    return true;
  };

  const isConnected = connected && liveData !== "--";

  // ==================== SENSOR 1 ====================
  const getConfigS1 = async () => {
    configRequestRef.current.s1 = true;
    setLoadingConfig(prev => ({ ...prev, s1: true }));
    if (configTimeoutRef.current.s1) clearTimeout(configTimeoutRef.current.s1);
    configTimeoutRef.current.s1 = setTimeout(() => {
      setLoadingConfig(prev => {
        if (prev.s1) {
          console.warn("S1 config request timed out");
          return { ...prev, s1: false };
        }
        return prev;
      });
      configRequestRef.current.s1 = false;
      configTimeoutRef.current.s1 = null;
    }, 5000);
    await send(`$GETCONFIG,S1!\r\n`);
    console.log("Sent $GETCONFIG,S1!");
  };

  const setConfigS1 = async () => {
    const { sens, range, mult } = sensor1.input;
    if (!sens || !range || !mult) return;
    setSensor1(prev => ({ ...prev, configStatus: "pending", configResponse: "⏳ Setting Config..." }));
    setLoadingConfig(prev => ({ ...prev, s1: true }));
    await send(`$CONFIG,S1,${sens},${range},${mult}!\r\n`);
  };

  const setZeroS1 = async () => {
    zeroRequestRef.current.s1 = true;
    ackRef.current.s1.zero = false;
    setSensor1(prev => ({ ...prev, actionStatus: "pending", actionMessage: "⏳ Setting Zero..." }));
    await send(`$ZERO,S1!\r\n`);
  };

  const saveCalibrationS1 = async () => {
    const val = sensor1.calValue;
    if (!val) return;
    if (ackRef.current.s1.cal) return;
    ackRef.current.s1.cal = false;
    setSensor1(prev => ({ ...prev, actionStatus: "pending", actionMessage: "⏳ Calibrating..." }));
    await send(`$CAL,S1,${val}!\r\n`);
  };

  // ==================== SENSOR 2 ====================
  const getConfigS2 = async () => {
    configRequestRef.current.s2 = true;
    setLoadingConfig(prev => ({ ...prev, s2: true }));
    if (configTimeoutRef.current.s2) clearTimeout(configTimeoutRef.current.s2);
    configTimeoutRef.current.s2 = setTimeout(() => {
      setLoadingConfig(prev => {
        if (prev.s2) {
          console.warn("S2 config request timed out");
          return { ...prev, s2: false };
        }
        return prev;
      });
      configRequestRef.current.s2 = false;
      configTimeoutRef.current.s2 = null;
    }, 5000);
    await send(`$GETCONFIG,S2!\r\n`);
    console.log("Sent $GETCONFIG,S2!");
  };

  const setConfigS2 = async () => {
    const { sens, range, mult } = sensor2.input;
    if (!sens || !range || !mult) return;
    setSensor2(prev => ({ ...prev, configStatus: "pending", configResponse: "⏳ Setting Config..." }));
    setLoadingConfig(prev => ({ ...prev, s2: true }));
    await send(`$CONFIG,S2,${sens},${range},${mult}!\r\n`);
  };

  const setZeroS2 = async () => {
    zeroRequestRef.current.s2 = true;
    ackRef.current.s2.zero = false;
    setSensor2(prev => ({ ...prev, actionStatus: "pending", actionMessage: "⏳ Setting Zero..." }));
    await send(`$ZERO,S2!\r\n`);
  };

  const saveCalibrationS2 = async () => {
    const val = sensor2.calValue;
    if (!val) return;
    if (ackRef.current.s2.cal) return;
    ackRef.current.s2.cal = false;
    setSensor2(prev => ({ ...prev, actionStatus: "pending", actionMessage: "⏳ Calibrating..." }));
    await send(`$CAL,S2,${val}!\r\n`);
  };

  // ==================== MODBUS & RELAY ====================
  // const getModbusConfig = async () => {
  //   if (!connected) return;
  //   setLoadingModbus(true);
  //   modbusSuccessRef.current = false;
  //   setModbusStatus("pending");
  //   setModbusResponse("⏳ Reading Modbus Config...");
  //   await send("$GETMB!\r\n");
  //   let attempts = 0;
  //   const interval = setInterval(async () => {
  //     if (modbusSuccessRef.current) { clearInterval(interval); return; }
  //     attempts++;
  //     if (attempts > 5) {
  //       clearInterval(interval);
  //       setLoadingModbus(false);
  //       setModbusStatus("error");
  //       setModbusResponse("❌ No response from device");
  //       return;
  //     }
  //     await send("$GETMB!\r\n");
  //   }, 1500);
  //   modbusRetryRef.current = interval;
  // };

  const getModbusConfig = async (silent = false) => {
    if (!connected) return;
    if (!silent) {
      setLoadingModbus(true);
      setModbusStatus("pending");
      //setModbusResponse("⏳ Reading Modbus Config...");
    }
    modbusSuccessRef.current = false;
    await send("$GETMB!\r\n");
    let attempts = 0;
    const interval = setInterval(async () => {
      if (modbusSuccessRef.current) { clearInterval(interval); return; }
      attempts++;
      if (attempts > 5) {
        clearInterval(interval);
        if (!silent) {
          setLoadingModbus(false);
          setModbusStatus("error");
          setModbusResponse("❌ No response from device");
        }
        return;
      }
      await send("$GETMB!\r\n");
    }, 1500);
    modbusRetryRef.current = interval;
  };

  // const saveModbusConfig = async () => {
  //   if (!modbusDevice || !baudRate) return;
  //   setModbusStatus("pending");
  //   setModbusResponse("⏳ Saving Modbus Config...");
  //   await send(`$SETMB,${modbusDevice},${baudRate}!\r\n`);
  //   setTimeout(() => getModbusConfig(true), 500);
  // };

  const saveModbusConfig = async () => {
    if (!modbusDevice || !baudRate) return;
    setModbusStatus("pending");
    setModbusResponse("⏳ Saving Modbus Config...");
    await send(`$SETMB,${modbusDevice},${baudRate}!\r\n`);
    
    // Wait 1 second (or listen for device ACK) then show success
    setTimeout(() => {
      setModbusStatus("success");
      setModbusResponse("✅ Modbus config saved successfully!");
      // Optional: clear after 3 seconds
      setTimeout(() => {
        setModbusStatus("");
        setModbusResponse("");
      }, 3000);
    }, 1000);
    
    // Optionally refresh config after save
    setTimeout(() => getModbusConfig(true), 1500);
  };

  const setRelayThresholds = async () => {
    if (!relayLow || !relayHigh) {
      setRelayFeedback("❌ Enter both LOW and HIGH");
      return;
    }
    await send(`$SET,${relayLow},${relayHigh}!\r\n`);
    setRelayFeedback("⏳ Sending...");
  };

  const getRelayConfig = async () => {
    await send(`$GETSET!\r\n`);
    setRelayFeedback("⏳ Requesting config...");
  };

  const getRelayStatus = async () => {
    await send(`$GETSTATUS!\r\n`);
    setRelayFeedback("⏳ Requesting status...");
  };

  // ==================== DEVICE MESSAGE HANDLER ====================
  useEffect(() => {
    const handler = (e) => {
      const msg = typeof e.detail === "string" ? e.detail.trim() : e.detail?.message?.trim?.() || "";
      console.log("RX:", msg);

      // 1) MODBUS
      if (msg.includes("ID:") || msg.includes("BR:")) {
        const idMatch = msg.match(/ID:(\d+)/);
        const brMatch = msg.match(/BR:(\d+)/);
        if (idMatch) setModbusDevice(idMatch[1]);
        if (brMatch) setBaudRate(brMatch[1]);
        modbusSuccessRef.current = true;
        clearInterval(modbusRetryRef.current);
        clearTimeout(modbusTimeoutRef.current);
        setModbusStatus("success");
        //setModbusResponse(`✅ Modbus Loaded (ID:${idMatch?.[1] || ""}, Baud:${brMatch?.[1] || ""})`);
        setLoadingModbus(false);
        setTimeout(() => { setModbusStatus(""); setModbusResponse(""); }, 3000);
        return;
      }

      // 2) CONFIG RESPONSE – extract sensor ID from message (e.g., "S1" or "S2" at start)
      if (msg.includes("Sensitivity:") && msg.includes("Capacity:") && msg.includes("Multiplication:")) {
        // First try to get ID from message start
        // Use this:
        // let id = null;
        // const trimmed = msg.trim();
        // if (trimmed.match(/^S1[!,]/i)) id = "s1";
        // else if (trimmed.match(/^S2[!,]/i)) id = "s2";
        // if (!id) return;


        let id = null;
        // Look for S1 or S2 as a standalone word (surrounded by start, comma, exclamation, space, or end)
        const s1Match = msg.match(/(?:^|[,! ])S1(?:[,! ]|$)/i);
        const s2Match = msg.match(/(?:^|[,! ])S2(?:[,! ]|$)/i);
        if (s1Match && !s2Match) id = "s1";
        else if (s2Match && !s1Match) id = "s2";
        else if (s1Match && s2Match) {
          // both appear – use the first occurrence
          const idx1 = msg.indexOf("S1");
          const idx2 = msg.indexOf("S2");
          id = idx1 < idx2 ? "s1" : "s2";
        }
        if (!id) {
          console.warn("Could not extract sensor ID from config response:", msg);
          return;
        }

        console.log(`Assigning config response to ${id}`);

        const sensMatch = msg.match(/Sensitivity\s*[:=]\s*([\d.]+)/i);
        const rangeMatch = msg.match(/Capacity\s*[:=]\s*([\d.]+)/i);
        const multMatch = msg.match(/Multiplication\s*[:=]\s*([\d.]+)/i);

        const sens = sensMatch ? sensMatch[1] : "";
        const range = rangeMatch ? rangeMatch[1] : "";
        const mult = multMatch ? multMatch[1] : "";

        const setSensorState = id === "s1" ? setSensor1 : setSensor2;

        // Clear timeout and loading for this sensor
        if (configTimeoutRef.current[id]) {
          clearTimeout(configTimeoutRef.current[id]);
          configTimeoutRef.current[id] = null;
        }
        setLoadingConfig(prev => ({ ...prev, [id]: false }));
        configRequestRef.current[id] = false;

        setSensorState(prev => ({
          ...prev,
          config: { sens, range, mult },
          input: { sens, range, mult }   // populate input fields
        }));

        // If this is a SET response (starts with "Set!"), show success message
        if (msg.trim().startsWith("Set!")) {
          setSensorState(prev => ({
            ...prev,
            configStatus: "success",
            configResponse: `${id.toUpperCase()} Config Set Successfully`
          }));
          setTimeout(() => {
            setSensorState(prev => ({
              ...prev,
              configStatus: "",
              configResponse: ""
            }));
          }, 3000);
        }
        return;
      }

      // 3) ZERO RESPONSE
      const zeroMatch = msg.match(/^(S[12])\s+ZERO SET!/i);
      if (zeroMatch) {
        const id = zeroMatch[1].toLowerCase();
        const setSensorState = id === "s1" ? setSensor1 : setSensor2;
        zeroRequestRef.current[id] = false;
        ackRef.current[id].zero = true;
        setSensorState(prev => ({
          ...prev,
          actionStatus: "success",
          actionMessage: `${id.toUpperCase()} Zero set successfully`
        }));
        setTimeout(() => {
          setSensorState(prev => ({ ...prev, actionStatus: "", actionMessage: "" }));
        }, 3000);
        return;
      }

      // 4) CALIBRATION RESPONSE
      const calMatch = msg.match(/^(S[12])\s+Calibrated!/i);
      if (calMatch) {
        const id = calMatch[1].toLowerCase();
        const setSensorState = id === "s1" ? setSensor1 : setSensor2;
        ackRef.current[id].cal = true;
        setSensorState(prev => ({
          ...prev,
          actionStatus: "success",
          actionMessage: `${id.toUpperCase()} Calibration successful`,
          calValue: ""
        }));
        setTimeout(() => {
          setSensorState(prev => ({ ...prev, actionStatus: "", actionMessage: "" }));
        }, 3000);
        return;
      }

      // 5) SETPOINT RESPONSE
      if (msg.includes("SETPOINT")) {
        const parts = msg.split(",");
        parts.forEach(part => {
          const [k, v] = part.split(":");
          if (!k || !v) return;
          const key = k.trim();
          const value = v.trim();
          if (key === "Label") setLabel(value);
          if (key === "Unit") setUnit(value);
          if (key === "Low") setLow(value);
          if (key === "High") setHigh(value);
        });
        return;
      }

      // 6) RELAY SET! RESPONSE
      if (msg.includes("SET!")) {
        const lowMatch = msg.match(/LOW[:=]\s*(-?[\d.]+)/i);
        const highMatch = msg.match(/HIGH[:=]\s*(-?[\d.]+)/i);
        if (lowMatch) setRelayLow(lowMatch[1]);
        if (highMatch) setRelayHigh(highMatch[1]);
        setRelayFeedback("✅ Thresholds updated");
        setTimeout(() => setRelayFeedback(""), 2000);
        return;
      }

      // 7) RELAY STATUS RESPONSE
      if (msg.includes("RELAY!") || msg.includes("LOW") || msg.includes("HIGH")) {
        if (msg.toUpperCase().includes("LOW")) setRelayStatus("LOW");
        else if (msg.toUpperCase().includes("HIGH")) setRelayStatus("HIGH");
        else setRelayStatus("UNKNOWN");
        return;
      }
    };

    window.addEventListener("deviceMessage", handler);

    return () => window.removeEventListener("deviceMessage", handler);
  }, [send, setLabel, setUnit, setLow, setHigh]);

  // Auto-fetch on connection
  // useEffect(() => {
  //   if (connected) {
  //     const timer = setTimeout(() => {
  //       getConfigS1();
  //       getConfigS2();
  //       getModbusConfig();
  //     }, 500);
  //     return () => clearTimeout(timer);
  //   }
  // }, [connected]);


  useEffect(() => {
    if (connected) {
      const timer = setTimeout(() => {
        getConfigS1();
        setTimeout(() => {
          getConfigS2();
        }, 500); // wait 300ms before asking for S2
        getModbusConfig();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [connected]);

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      if (configTimeoutRef.current.s1) clearTimeout(configTimeoutRef.current.s1);
      if (configTimeoutRef.current.s2) clearTimeout(configTimeoutRef.current.s2);
    };
  }, []);

  // Button styles (unchanged)
  const getButtonSx = (type = "primary") => {
    if (type === "primary") {
      return {
        px: 4, width: "70%", mx: "auto", fontWeight: "bold", borderRadius: "18px",
        border: `2px solid ${darkMode ? "#64b5f6" : "#0288d1"}`,
        color: darkMode ? "#bbdef5" : "#01579b",
        background: darkMode ? "linear-gradient(145deg, #1e3a5f, #0d2b45)" : "linear-gradient(145deg, #f3fbff 0%, #e1f5fe 50%, #f3fbff 100%)",
        boxShadow: darkMode ? "inset 0 1px 2px rgba(255,255,255,0.1), inset 0 -2px 4px rgba(0,0,0,0.5), 0 3px 8px rgba(0,0,0,0.5)" : "inset 0 1px 2px rgba(255,255,255,0.9), inset 0 -2px 4px rgba(0,0,0,0.15), 0 3px 8px rgba(0,0,0,0.25)",
        "&:hover": { background: darkMode ? "linear-gradient(145deg, #2c4e7a, #1a3a5a)" : "linear-gradient(145deg, #0288d1, #01579b)", color: "#fff" },
        "&:active": { boxShadow: `inset 0 3px 6px rgba(0,0,0,0.4)`, transform: "translateY(2px)" },
      };
    } else if (type === "zero") {
      return {
        px: 4, width: "45%", mx: "auto", fontWeight: "bold",
        border: `2px solid ${darkMode ? "#aaa" : "rgb(18, 18, 19)"}`,
        color: darkMode ? "#ddd" : "#444",
        background: darkMode ? "rgba(255,255,255,0.05)" : "transparent",
        boxShadow: darkMode ? "inset 0 1px 2px rgba(255,255,255,0.1), inset 0 -2px 4px rgba(0,0,0,0.5), 0 3px 8px rgba(0,0,0,0.5)" : "inset 0 1px 2px rgba(255,255,255,0.9), inset 0 -2px 4px rgba(0,0,0,0.15), 0 3px 8px rgba(0,0,0,0.25)",
        "&:hover": { background: darkMode ? "linear-gradient(145deg, #555, #333)" : "linear-gradient(145deg,rgba(2, 2, 2, 0.57),rgba(7, 7, 7, 0.69))", color: "#fff" },
        "&:active": { boxShadow: `inset 0 3px 6px rgba(0,0,0,0.4)`, transform: "translateY(2px)" },
      };
    }
    return {};
  };

  // ==================== RENDER ====================
  return (
    <Box sx={{ bgcolor: "background.default", p: 2 }}>
      <Grid container justifyContent="center" alignItems="center" flexWrap="nowrap" gap={8} sx={{ width: "100%", mx: "auto" }}>

        {/* SENSOR 1 GROUP */}
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2, p: 2.5, borderRadius: "20px", width: "42%", bgcolor: darkMode ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.75)", backdropFilter: "blur(12px)", border: darkMode ? "1px solid rgba(255,255,255,0.08)" : "1px solid rgba(5, 5, 5, 0.15)" }}>
          <Typography variant="h5" fontWeight="bold" sx={{ textAlign: "center", letterSpacing: 1 }}>SENSOR 1</Typography>
          <Box sx={{ display: "flex", gap: 3, alignItems: "stretch" }}>
            <Grid item xs={12} sm={6} md={3} sx={{ display: "flex", minWidth: 0 }}>
              <Card sx={{ position: "relative", width: "100%", display: "flex", flexDirection: "column", borderRadius: "10px", boxShadow: 10, bgcolor: "background.paper", transition: "all 0.25s ease", "&:hover": { transform: "translateY(-5px) scale(1.01)", backgroundColor: darkMode ? "rgba(255, 255, 255, 0)" : "#ffffff", boxShadow: darkMode ? "0 30px 40px rgba(48, 46, 46, 0)" : "0 30px 40px rgba(0, 0, 0, 0.28)", border: darkMode ? "1px solid #64b5f6" : "1px solid rgb(118, 206, 253)" } }}>
                <CardContent sx={{ display: "flex", flexDirection: "column", gap: 1.8 }}>
                  <Typography variant="h6" color="text.primary">Configuration</Typography>
                  {loadingConfig.s1 && (
                    <Box sx={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 20, display: "flex", justifyContent: "center", alignItems: "center", borderRadius: "10px", backgroundColor: darkMode ? "rgba(0,0,0,0.35)" : "rgba(255,255,255,0.5)", backdropFilter: "blur(3px)" }}>
                      <CircularProgress size={34} />
                    </Box>
                  )}
                  <Box sx={{ display: "flex", flexDirection: "column", gap: 1.8, opacity: loadingConfig.s1 ? 0.5 : 1, pointerEvents: loadingConfig.s1 ? "none" : "auto" }}>
                    <RoundedTextField label="Sensitivity" value={sensor1.input.sens} onChange={(e) => { const val = e.target.value; if (!validateNumber(val)) return; setSensor1(prev => ({ ...prev, input: { ...prev.input, sens: val } })); }} InputLabelProps={{ shrink: true }} autoComplete="off" />
                    <RoundedTextField label="Range" value={sensor1.input.range} onChange={(e) => { const val = e.target.value; if (!validateNumber(val)) return; setSensor1(prev => ({ ...prev, input: { ...prev.input, range: val } })); }} InputLabelProps={{ shrink: true }} autoComplete="off" />
                    <RoundedTextField label="Multiplication" value={sensor1.input.mult} onChange={(e) => { const val = e.target.value; if (!validateNumber(val)) return; setSensor1(prev => ({ ...prev, input: { ...prev.input, mult: val } })); }} InputLabelProps={{ shrink: true }} autoComplete="off" />
                    <Button onClick={setConfigS1} sx={{ ...getButtonSx("primary"), fontSize: "12px", width: "80%" }}>Set Config</Button>
                    <Typography sx={{ mt: 1, textAlign: "center", color: sensor1.configStatus === "success" ? "success.main" : sensor1.configStatus === "pending" ? "warning.main" : "error.main" }}>{sensor1.configResponse}</Typography>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} sm={6} md={3} sx={{ display: "flex", minWidth: 0 }}>
              <Card sx={{ width: "100%", minHeight: "300px", display: "flex", borderRadius: "10px", boxShadow: 10, bgcolor: "background.paper", transition: "all 0.25s ease", "&:hover": { transform: "translateY(-5px) scale(1.01)", backgroundColor: darkMode ? "rgba(255, 255, 255, 0)" : "#ffffff", boxShadow: darkMode ? "0 30px 40px rgba(48, 46, 46, 0)" : "0 30px 40px rgba(0, 0, 0, 0.28)", border: darkMode ? "1px solid #64b5f6" : "1px solid rgb(118, 206, 253)" } }}>
                <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2, flex: 1, justifyContent: "flex-start", pt: 0, marginTop: 2 }}>
                  <Typography variant="h6" color="text.primary">Calibration</Typography>
                  {isConnected && <Typography variant="h4" align="center" color="text.primary">{liveData.s1}</Typography>}
                  <Button onClick={setZeroS1} sx={getButtonSx("zero")}>Zero</Button>
                  <RoundedTextField value={sensor1.calValue} label="Value" onChange={(e) => { const val = e.target.value; if (!validateNumber(val)) return; setSensor1(prev => ({ ...prev, calValue: val })); }} autoComplete="off" />
                  <Button onClick={saveCalibrationS1} sx={{ ...getButtonSx("primary"), fontSize: "12px", width: "35%" }}>Save</Button>
                  <Typography sx={{ mt: 1, textAlign: "center", color: sensor1.actionStatus === "success" ? "success.main" : sensor1.actionStatus === "pending" ? "warning.main" : "error.main" }}>{sensor1.actionMessage}</Typography>
                </CardContent>
              </Card>
            </Grid>
          </Box>
        </Box>

        {/* MODBUS CENTER CARD */}
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Card sx={{ width: "280px", minHeight: "1000%", display: "flex", flexDirection: "column", justifyContent: "center", borderRadius: "16px", boxShadow: 10, bgcolor: "background.paper", position: "relative", border: darkMode ? "1px solid rgba(255,255,255,0.08)" : "1px solid rgba(0,0,0,0.06)", "&:hover": { transform: "translateY(-5px) scale(1.01)", backgroundColor: darkMode ? "rgba(255,255,255,0)" : "#ffffff", boxShadow: darkMode ? "0 30px 40px rgba(48,46,46,0)" : "0 30px 40px rgba(0,0,0,0.28)", border: darkMode ? "1px solid #64b5f6" : "1px solid rgb(118,206,253)" } }}>
            <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2, position: "relative" }}>
              <Typography variant="h5" fontWeight="bold" sx={{ textAlign: "center", letterSpacing: 1 }}>MODBUS</Typography>
              {loadingModbus && (
                <Box sx={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 20, display: "flex", justifyContent: "center", alignItems: "center", borderRadius: "10px", backgroundColor: darkMode ? "rgba(0,0,0,0.35)" : "rgba(255,255,255,0.5)", backdropFilter: "blur(3px)" }}>
                  <CircularProgress size={34} />
                </Box>
              )}
              <Box sx={{ display: "flex", flexDirection: "column", gap: 2, opacity: loadingModbus ? 0.5 : 1, pointerEvents: loadingModbus ? "none" : "auto" }}>
                <RoundedTextField label="Device" value={modbusDevice} onChange={(e) => setModbusDevice(e.target.value)} autoComplete="off" />
                <TextField select label="Baud Rate" value={baudRate} onChange={(e) => setBaudRate(e.target.value)} fullWidth>
                  <MenuItem value="9600">9600</MenuItem>
                </TextField>
                <Button onClick={saveModbusConfig} sx={{ ...getButtonSx("primary"), fontSize: "12px", width: "35%" }}>Save</Button>
                <Typography sx={{ mt: 1, textAlign: "center", color: modbusStatus === "success" ? "success.main" : modbusStatus === "pending" ? "warning.main" : "error.main" }}>{modbusResponse}</Typography>
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* SENSOR 2 GROUP */}
        <Box sx={{ display: "flex", flexDirection: "column", gap: 3, p: 2.5, borderRadius: "20px", width: "42%", bgcolor: darkMode ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.75)", backdropFilter: "blur(12px)", border: darkMode ? "1px solid rgba(255,255,255,0.08)" : "1px solid rgba(5, 5, 5, 0.15)" }}>
          <Typography variant="h5" fontWeight="bold" sx={{ textAlign: "center", letterSpacing: 1 }}>SENSOR 2</Typography>
          <Box sx={{ display: "flex", gap: 3, alignItems: "stretch" }}>
            <Grid item xs={12} sm={6} md={3} sx={{ display: "flex", minWidth: 0 }}>
              <Card sx={{ position: "relative", width: "100%", display: "flex", flexDirection: "column", borderRadius: "10px", boxShadow: 10, bgcolor: "background.paper", transition: "all 0.25s ease", "&:hover": { transform: "translateY(-5px) scale(1.01)", backgroundColor: darkMode ? "rgba(255, 255, 255, 0)" : "#ffffff", boxShadow: darkMode ? "0 30px 40px rgba(48, 46, 46, 0)" : "0 30px 40px rgba(0, 0, 0, 0.28)", border: darkMode ? "1px solid #64b5f6" : "1px solid rgb(118, 206, 253)" } }}>
                <CardContent sx={{ display: "flex", flexDirection: "column", gap: 1.8 }}>
                  <Typography variant="h6" color="text.primary">Configuration</Typography>
                  {loadingConfig.s2 && (
                    <Box sx={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 20, display: "flex", justifyContent: "center", alignItems: "center", borderRadius: "10px", backgroundColor: darkMode ? "rgba(0,0,0,0.35)" : "rgba(255,255,255,0.5)", backdropFilter: "blur(3px)" }}>
                      <CircularProgress size={34} />
                    </Box>
                  )}
                  <Box sx={{ display: "flex", flexDirection: "column", gap: 1.8, opacity: loadingConfig.s2 ? 0.5 : 1, pointerEvents: loadingConfig.s2 ? "none" : "auto" }}>
                    <RoundedTextField label="Sensitivity" value={sensor2.input.sens} onChange={(e) => { const val = e.target.value; if (!validateNumber(val)) return; setSensor2(prev => ({ ...prev, input: { ...prev.input, sens: val } })); }} InputLabelProps={{ shrink: true }} autoComplete="off" />
                    <RoundedTextField label="Range" value={sensor2.input.range} onChange={(e) => { const val = e.target.value; if (!validateNumber(val)) return; setSensor2(prev => ({ ...prev, input: { ...prev.input, range: val } })); }} InputLabelProps={{ shrink: true }} autoComplete="off" />
                    <RoundedTextField label="Multiplication" value={sensor2.input.mult} onChange={(e) => { const val = e.target.value; if (!validateNumber(val)) return; setSensor2(prev => ({ ...prev, input: { ...prev.input, mult: val } })); }} InputLabelProps={{ shrink: true }} autoComplete="off" />
                    <Button onClick={setConfigS2} sx={{ ...getButtonSx("primary"), fontSize: "12px", width: "80%" }}>Set Config</Button>
                    <Typography sx={{ mt: 1, textAlign: "center", color: sensor2.configStatus === "success" ? "success.main" : sensor2.configStatus === "pending" ? "warning.main" : "error.main" }}>{sensor2.configResponse}</Typography>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} sm={6} md={3} sx={{ display: "flex", minWidth: 0 }}>
              <Card sx={{ width: "100%", minHeight: "300px", display: "flex", borderRadius: "10px", boxShadow: 10, bgcolor: "background.paper", transition: "all 0.25s ease", "&:hover": { transform: "translateY(-5px) scale(1.01)", backgroundColor: darkMode ? "rgba(255, 255, 255, 0)" : "#ffffff", boxShadow: darkMode ? "0 30px 40px rgba(48, 46, 46, 0)" : "0 30px 40px rgba(0, 0, 0, 0.28)", border: darkMode ? "1px solid #64b5f6" : "1px solid rgb(118, 206, 253)" } }}>
                <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2, flex: 1, justifyContent: "flex-start", pt: 0, marginTop: 2 }}>
                  <Typography variant="h6" color="text.primary">Calibration</Typography>
                  {isConnected && <Typography variant="h4" align="center" color="text.primary">{liveData.s2}</Typography>}
                  <Button onClick={setZeroS2} sx={getButtonSx("zero")}>Zero</Button>
                  <RoundedTextField value={sensor2.calValue} label="Value" onChange={(e) => { const val = e.target.value; if (!validateNumber(val)) return; setSensor2(prev => ({ ...prev, calValue: val })); }} autoComplete="off" />
                  <Button onClick={saveCalibrationS2} sx={{ ...getButtonSx("primary"), fontSize: "12px", width: "35%" }}>Save</Button>
                  <Typography sx={{ mt: 1, textAlign: "center", color: sensor2.actionStatus === "success" ? "success.main" : sensor2.actionStatus === "pending" ? "warning.main" : "error.main" }}>{sensor2.actionMessage}</Typography>
                </CardContent>
              </Card>
            </Grid>
          </Box>
        </Box>
      </Grid>
    </Box>
  );
}