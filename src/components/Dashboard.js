import { Card, CardContent, Typography, Box } from "@mui/material";
import { useEffect, useState, useRef } from "react";
import {
  IconButton, Dialog, DialogTitle,
  DialogContent, TextField, Button,
  Table, TableHead, TableRow, TableCell, TableBody, Paper,
  Select, MenuItem, FormControl, Divider, Snackbar, Alert
} from "@mui/material";
import { Grid } from "@mui/material";
import SettingsIcon from "@mui/icons-material/Settings";
import ThermostatIcon from "@mui/icons-material/Thermostat";
import SpeedIcon from "@mui/icons-material/Speed";
import OpacityIcon from "@mui/icons-material/Opacity";
import FlashOnIcon from "@mui/icons-material/FlashOn";
import PowerIcon from "@mui/icons-material/Power";
import SensorsIcon from "@mui/icons-material/Sensors";
import InsightsIcon from "@mui/icons-material/Insights";
import ClearIcon from "@mui/icons-material/Clear";
import * as am5 from "@amcharts/amcharts5";
import * as am5xy from "@amcharts/amcharts5/xy";
import am5themes_Animated from "@amcharts/amcharts5/themes/Animated";
import { useTheme } from "@mui/material/styles";
import { InputAdornment } from "@mui/material";

export default function Dashboard({ 
  sensor1, sensor2, average, connected, send,
  label, setLabel, unit, setUnit
}) {
  const theme = useTheme();
  const darkMode = theme.palette.mode === "dark";

  const isUserSavingRef = useRef(false);

  const [dateTime, setDateTime] = useState("");
  const [open, setOpen] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });

  // Relay state (physical thresholds)
  const [relayLow, setRelayLow] = useState("");
  const [relayHigh, setRelayHigh] = useState("");
  const [relayStatus, setRelayStatus] = useState("UNKNOWN");

  // Table & chart state (unchanged)
  const [dataHistory, setDataHistory] = useState([]);
  const [pageSize, setPageSize] = useState(5);
  const [blink, setBlink] = useState(false);
  const MAX_HISTORY = 200;

  // Chart refs (unchanged, keep as original)
  const chartDivRef = useRef(null);
  const rootRef = useRef(null);
  const chartRef = useRef(null);
  const xAxisRef = useRef(null);
  const yAxisRef = useRef(null);
  const legendRef = useRef(null);
  const seriesMapRef = useRef({});
  const userZoomingRef = useRef(false);
  const visibleRangeMsRef = useRef(2 * 60 * 1000);
  const MAX_POINTS = 500;
  const chartDataRef = useRef([]);
  const cursorRef = useRef(null);

  const [dialogLow, setDialogLow] = useState("");
  const [dialogHigh, setDialogHigh] = useState("");

  // const CHART_COLORS = { 
  //   sensor1: "#4363d8", 
  //   sensor2: "#e6194b", 
  //   average: "#3cb44b" 
  // };

  const CHART_COLORS = {
  sensor1: "#4caf50", // Green
  sensor2: "#2196f3", // Blue
  average: "#f44336" // Red
};

  // ----- Relay commands -----
  const getRelayConfig = async () => {
    try {
      await send(`$GETSET!\r\n`);
      console.log("$GETSET! sent");
    } catch (err) {
      console.error("Failed to send $GETSET!", err);
    }
  };


  const getRelayStatus = async () => {
    await send(`$GETSTATUS!\r\n`);
  };

  // ----- Fetch on connection -----
  // 2. Then send commands, but wait a moment to ensure the listener is active
  useEffect(() => {
    if (!connected) return;
    
    let attempts = 0;
    const maxAttempts = 5;
    const interval = setInterval(() => {
      if (attempts >= maxAttempts) {
        clearInterval(interval);
        return;
      }
      getRelayConfig();
      getRelayStatus();
      attempts++;
    }, 1000); // try every second, up to 5 times
    
    return () => clearInterval(interval);
  }, [connected]);

  // ----- Poll relay status every 3 seconds (ensures UI stays in sync) -----
  useEffect(() => {
    if (!connected) return;
    const interval = setInterval(() => {
      getRelayStatus();
    }, 1000);
    return () => clearInterval(interval);
  }, [connected]);

  // ----- Date formatter (unchanged) -----
  const formatDateTime = (dateStr) => {
    if (!dateStr) return "--";
    let d;
    if (dateStr.includes("Z") || dateStr.includes("+") || dateStr.match(/[+-]\d{2}:?\d{2}$/)) {
      d = new Date(dateStr);
    } else {
      d = new Date(dateStr + "Z");
    }
    if (isNaN(d.getTime())) return "--";
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, "0");
    const seconds = String(d.getSeconds()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    hours = hours ? hours : 12;
    const hoursFormatted = String(hours).padStart(2, "0");
    return `${year}-${month}-${day} ${hoursFormatted}:${minutes}:${seconds} ${ampm}`;
  };

  useEffect(() => {
    const interval = setInterval(() => {
      setDateTime(formatDateTime(new Date().toISOString()));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // ----- Table history update (unchanged) -----
  useEffect(() => {
    if (connected && sensor1 !== "--" && sensor2 !== "--" && average !== "--") {
      const newEntry = {
        id: Date.now(),
        timestamp: formatDateTime(new Date().toISOString()),
        // sensor1: sensor1,
        // sensor2: sensor2,
        sensor1: formatValue(sensor1),
        sensor2: formatValue(sensor2),
        average: typeof average === 'number' ? average.toFixed(2) : average,
        // average:
        //       typeof average === 'number'
        //         ? (average * 2).toFixed(2)
        //         : (parseFloat(average) * 2).toFixed(2),
      };
      setDataHistory(prev => [newEntry, ...prev].slice(0, MAX_HISTORY));
      setBlink(true);
      setTimeout(() => setBlink(false), 1200);
    }
  }, [sensor1, sensor2, average, connected]);

  // ----- Chart initialization (unchanged, keep as original) -----
  useEffect(() => {
    if (!chartDivRef.current) return;
    const root = am5.Root.new(chartDivRef.current);
    rootRef.current = root;
    root._logo?.dispose();
    root.setThemes([am5themes_Animated.new(root)]);
    root.dateFormatter.setAll({ dateFormat: "hh:mm:ss a", dateFields: ["valueX"] });
    const chart = root.container.children.push(
      am5xy.XYChart.new(root, { panX: true, panY: false, wheelX: "panX", wheelY: "zoomX", pinchZoomX: true, paddingLeft: 0 })
    );
    chartRef.current = chart;
    const xRenderer = am5xy.AxisRendererX.new(root, { minGridDistance: 60 });
    xRenderer.labels.template.setAll({ fill: am5.color(darkMode ? 0xffffff : 0x000000), fontSize: 11, rotation: -45, centerY: am5.p50, centerX: am5.p100 });
    xRenderer.grid.template.setAll({ stroke: am5.color(darkMode ? 0xffffff : 0x000000), strokeOpacity: 0.3 });
    const xAxis = chart.xAxes.push(am5xy.DateAxis.new(root, { baseInterval: { timeUnit: "millisecond", count: 1 }, renderer: xRenderer, maxDeviation: 0.5, groupData: false }));
    xAxisRef.current = xAxis;
    const yRenderer = am5xy.AxisRendererY.new(root, {});
    yRenderer.labels.template.setAll({ fill: am5.color(darkMode ? 0xffffff : 0x000000), fontSize: 11 });
    yRenderer.grid.template.setAll({ stroke: am5.color(darkMode ? 0xffffff : 0x000000), strokeOpacity: 0.3 });
    const yAxis = chart.yAxes.push(am5xy.ValueAxis.new(root, { renderer: yRenderer }));
    yAxisRef.current = yAxis;
    const cursor = chart.set("cursor", am5xy.XYCursor.new(root, { xAxis: xAxis, behavior: "zoomX" }));
    cursor.lineX.set("visible", false);
    cursor.lineY.set("visible", false);
    cursorRef.current = cursor;
    const legend = chart.rightAxesContainer.children.push(am5.Legend.new(root, { width: 150, paddingLeft: 15, height: am5.percent(100) }));
    legendRef.current = legend;
    legend.markers.template.setAll({ width: 14, height: 14 });
    legend.labels.template.setAll({ fill: am5.color(darkMode ? 0xffffff : 0x000000), fontSize: 12 });
    legend.valueLabels.template.setAll({ fill: am5.color(darkMode ? 0xffffff : 0x000000) });
    const createSeries = (name, color, valueField) => {
      const series = chart.series.push(am5xy.LineSeries.new(root, { name, xAxis, yAxis, valueXField: "date", valueYField: valueField, legendValueText: "{valueY}", tooltip: am5.Tooltip.new(root, { pointerOrientation: "vertical", labelText: "[bold]{name}[/]\nTime: {valueX}\nValue: {valueY}" }) }));
      //series.strokes.template.setAll({ strokeWidth: 2, stroke: am5.color(color) });

      series.setAll({
        stroke: am5.color(color),
        fill: am5.color(color)
      });

      series.strokes.template.setAll({
        strokeWidth: 3,
        stroke: am5.color(color)
      });

      series.fills.template.setAll({
        fill: am5.color(color),
        fillOpacity: 0.2
      });

      series.bullets.push((root, series, dataItem) => {
        if (dataItem.index === series.dataItems.length - 1 && series.dataItems.length > 0) {
          const container = am5.Container.new(root, {});

          container.children.push(am5.Circle.new(root, { 
            radius: 5, 
            //fill: series.get("stroke") 
             fill: am5.color(color)
          }));

          const pulse = container.children.push(am5.Circle.new(root, { 
            radius: 5, 
            //fill: series.get("stroke") 
             fill: am5.color(color)
          }));

          pulse.animate({ key: "radius", to: 18, duration: 1000, easing: am5.ease.out(am5.ease.cubic), loops: Infinity });
          pulse.animate({ key: "opacity", from: 1, to: 0, duration: 1000, easing: am5.ease.out(am5.ease.cubic), loops: Infinity });
          return am5.Bullet.new(root, { sprite: container });
        }
        return undefined;
      });
      legend.data.push(series);

      const legendItem = legend.dataItems[legend.dataItems.length - 1];

      if (legendItem) {
        const itemContainer = legendItem.get("itemContainer");

        itemContainer.events.on("pointerover", () => {
          Object.values(seriesMapRef.current).forEach((s) => {
            if (!s || s.isDisposed()) return;

            if (s === series) {
              s.strokes.template.setAll({
                strokeWidth: 5,
                strokeOpacity: 1
              });

              s.bulletsContainer.set("opacity", 1);
            } else {
              s.strokes.template.setAll({
                strokeOpacity: 0.15
              });

              s.bulletsContainer.set("opacity", 0.15);
            }
          });
        });

        itemContainer.events.on("pointerout", () => {
          Object.values(seriesMapRef.current).forEach((s) => {
            if (!s || s.isDisposed()) return;

            s.strokes.template.setAll({
              strokeWidth: 3,
              strokeOpacity: 1
            });

            s.bulletsContainer.set("opacity", 1);
          });
        });
      }
      return series;
    };
    seriesMapRef.current.sensor1 = createSeries("Sensor 1", CHART_COLORS.sensor1, "sensor1");
    seriesMapRef.current.sensor2 = createSeries("Sensor 2", CHART_COLORS.sensor2, "sensor2");
    seriesMapRef.current.average = createSeries("Combined Value", CHART_COLORS.average, "average");
    xAxis.events.on("rangechanged", () => {
      const axis = xAxisRef.current;
      if (!axis) return;
      const sel = axis.getPrivate("selection");
      if (!sel || sel.end <= sel.start) return;
      const min = axis.positionToDate(sel.start);
      const max = axis.positionToDate(sel.end);
      const diff = max - min;
      if (diff > 0) visibleRangeMsRef.current = diff;
      if (sel.end - sel.start >= 0.99) userZoomingRef.current = false;
    });
    chart.events.on("wheelended", () => { userZoomingRef.current = true; });
    chart.events.on("panended", () => { userZoomingRef.current = true; });
    chart.appear(1000, 100);
    return () => root.dispose();
  }, []);

  // ----- Update chart data (unchanged) -----
  useEffect(() => {
    if (!connected || average === "--") return;
    if (!chartRef.current || !xAxisRef.current) return;
    const now = Date.now();
    // const avgVal = typeof average === 'number' ? average : parseFloat(average);
    const avgVal =
  (typeof average === 'number' ? average : parseFloat(average)) * 2;
    const s1Val = typeof sensor1 === 'number' ? sensor1 : parseFloat(sensor1);
    const s2Val = typeof sensor2 === 'number' ? sensor2 : parseFloat(sensor2);
    if (isNaN(avgVal)) return;
    const newPoint = { date: now, sensor1: s1Val, sensor2: s2Val, average: avgVal };
    chartDataRef.current = [...chartDataRef.current, newPoint].slice(-MAX_POINTS);
    Object.entries(seriesMapRef.current).forEach(([key, series]) => {
      if (!series || series.isDisposed()) return;
      const seriesData = chartDataRef.current.map(point => ({ date: point.date, [key]: point[key] }));
      series.data.setAll(seriesData);
    });
    if (cursorRef.current && chartRef.current) cursorRef.current.set("snapToSeries", chartRef.current.series.values);
    const axis = xAxisRef.current;
    if (axis && !userZoomingRef.current) {
      const range = visibleRangeMsRef.current;
      const start = new Date(now - range);
      const end = new Date(now);
      axis.zoomToDates(start, end, 0);
    }
  }, [sensor1, sensor2, average, connected]);

  // ----- Dark mode chart updates (unchanged) -----
  useEffect(() => {
    if (!chartRef.current || !xAxisRef.current || !yAxisRef.current || !legendRef.current) return;
    const textColor = am5.color(darkMode ? 0xffffff : 0x000000);
    const gridColor = am5.color(darkMode ? 0xffffff : 0x000000);
    const xRenderer = xAxisRef.current.get("renderer");
    if (xRenderer?.labels) xRenderer.labels.template.set("fill", textColor);
    if (xRenderer?.grid) xRenderer.grid.template.setAll({ stroke: gridColor, strokeOpacity: 0.3 });
    const yRenderer = yAxisRef.current.get("renderer");
    if (yRenderer?.labels) yRenderer.labels.template.set("fill", textColor);
    if (yRenderer?.grid) yRenderer.grid.template.setAll({ stroke: gridColor, strokeOpacity: 0.3 });
    const legend = legendRef.current;
    legend.labels.template.set("fill", textColor);
    legend.valueLabels.template.set("fill", textColor);
    Object.values(seriesMapRef.current).forEach(series => {
      if (!series || series.isDisposed()) return;
      const tooltip = series.get("tooltip");
      if (tooltip) {
        tooltip.get("background")?.setAll({ fill: am5.color(darkMode ? 0x2c2c2c : 0xffffff), stroke: am5.color(darkMode ? 0x888888 : 0x000000) });
        tooltip.label?.set("fill", am5.color(darkMode ? 0xffffff : 0x000000));
      }
    });
  }, [darkMode]);

  // ========== SERIAL DATA HANDLER (updates relay thresholds and status) ==========
// 1. Listen for serial data (runs once, immediately after mount)
useEffect(() => {
  const handler = (e) => {
    let msg = e.detail;
    if (typeof msg !== 'string') return;
    msg = msg.trim();
    console.log("[Dashboard] RAW RX:", JSON.stringify(msg));

    // Parse SET! response (thresholds)
    if (msg.includes("SET!")) {
      const lowMatch = msg.match(/LOW:\s*(-?[\d.]+)/i);
      const highMatch = msg.match(/HIGH:\s*(-?[\d.]+)/i);
      if (lowMatch) setRelayLow(lowMatch[1]);
      if (highMatch) setRelayHigh(highMatch[1]);

      if (isUserSavingRef.current) {
        setSnackbar({ open: true, message: "✅ Relay thresholds saved successfully!", severity: "success" });
        setTimeout(() => setSnackbar(prev => ({ ...prev, open: false })), 3000);
        isUserSavingRef.current = false;
      }
    }
    // Parse RELAY! response (status)
    else if (msg.includes("RELAY!")) {
      const match = msg.match(/RELAY!\s*(\w+)/i);
      setRelayStatus(match ? match[1].toUpperCase() : "UNKNOWN");
    }
  };

  // CHANGE: listen to "deviceMessage" instead of "serialData"
  window.addEventListener("deviceMessage", handler);
  return () => window.removeEventListener("deviceMessage", handler);
}, []);

  // ----- Helper values for display -----
  const isConnected = connected && sensor1 !== "--" && sensor2 !== "--" && average !== "--";

  const formatValue = (val) => {
          const num = parseFloat(val);
          return isNaN(num) ? "--" : num.toFixed(2);
        };

  // const displaySensor1 = isConnected ? sensor1 : "-";
  // const displaySensor2 = isConnected ? sensor2 : "-";

  const displaySensor1 = isConnected ? formatValue(sensor1) : "-";
  const displaySensor2 = isConnected ? formatValue(sensor2) : "-";

  const avgValue = isConnected ? (typeof average === 'number' ? average : parseFloat(average)) : 0;
  
  // const avgValue = isConnected
  // ? ((typeof average === 'number' ? average : parseFloat(average)) * 2)
  // : 0;
  const avgDisplay = isConnected ? avgValue.toFixed(2) : "-";
  // No visual alert thresholds anymore, so average color is plain
  const avgColor = theme.palette.text.primary;

  const clearHistory = () => setDataHistory([]);
  const visibleRows = dataHistory.slice(0, pageSize);
  const cardBg = darkMode ? "rgba(255, 255, 255, 0.05)" : "#ffffff";

  const ICON_MAP = {
    temperature: { icon: <ThermostatIcon sx={{ fontSize: 32 }} /> },
    rpm: { icon: <SpeedIcon sx={{ fontSize: 32 }} /> },
    humidity: { icon: <OpacityIcon sx={{ fontSize: 32 }} /> },
    pressure: { icon: <OpacityIcon sx={{ fontSize: 32 }} /> },
    current: { icon: <PowerIcon sx={{ fontSize: 32 }} /> },
    voltage: { icon: <FlashOnIcon sx={{ fontSize: 32 }} /> },
    strain: { icon: <SensorsIcon sx={{ fontSize: 32 }} /> },
    analog: { icon: <SensorsIcon sx={{ fontSize: 32 }} /> },
  };
  const DEFAULT_ICON = { icon: <InsightsIcon sx={{ fontSize: 32 }} /> };
  const sensor1Icon = ICON_MAP["strain"] || DEFAULT_ICON;
  const sensor2Icon = ICON_MAP["strain"] || DEFAULT_ICON;

const avgTextColor =
  isConnected &&
  !isNaN(avgValue) &&
  relayLow !== "" &&
  relayHigh !== "" &&
  avgValue >= parseFloat(relayLow) &&
  avgValue <= parseFloat(relayHigh)
    ? "#4caf50" // Green
    : "#f44336"; // Red

  return (
    <Box sx={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", mt: 3 }}>
      {/* CARDS ROW */}
      <Box sx={{ display: "flex", gap: 5, justifyContent: "center", width: "100%", mb: 5 }}>
        {/* Sensor 1 Card */}
        <Card sx={{ width: "30%", height: 275, position: "relative", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "12px", background: cardBg, boxShadow: darkMode ? "0 8px 20px rgba(0,0,0,0.5)" : 8, transition: "all 0.25s ease", "&:hover": { transform: "translateY(-5px) scale(1.01)" } }}>
          <CardContent sx={{ textAlign: "center", width: "100%" }}>
            <Typography variant="h6" sx={{ fontWeight: "bold", mb: 1, color: darkMode ? "#fff" : "#000" }}>Sensor 1</Typography>
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 2, mb: 1 }}>
              <Box>{sensor1Icon.icon}</Box>
              <Typography variant="h2" sx={{ fontWeight: "bold", color: isConnected ? (darkMode ? "#90caf9" : "#1976d2") : "#bdbdbd" }}>{displaySensor1}</Typography>
              <Typography sx={{ fontSize: "1.8rem", color: theme.palette.text.primary, fontWeight: "bold" }}></Typography>
            </Box>
            <Typography sx={{ mt: 1, fontSize: "0.9rem", fontWeight: "bolder", color: darkMode ? "#ccc" : "gray", visibility: "hidden" }}>—</Typography>
            {isConnected && (
              <Typography sx={{ mt: 2, fontSize: "1rem", fontWeight: "bolder", border: `2px solid ${darkMode ? "#4a90e2" : "#0288d1"}`, borderRadius: "24px", py: 0.5, px: 2, display: "inline-block", color: darkMode ? "#bbdef5" : "#01579b", background: darkMode ? "rgba(74,144,226,0.1)" : "linear-gradient(145deg, #f3fbff 0%, #e1f5fe 50%, #f3fbff 100%)" }}>
                {dateTime}
              </Typography>
            )}
          </CardContent>
        </Card>

        {/* Sensor 2 Card */}
        <Card sx={{ width: "30%", height: 275, position: "relative", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "12px", background: cardBg, boxShadow: darkMode ? "0 8px 20px rgba(0,0,0,0.5)" : 8, transition: "all 0.25s ease", "&:hover": { transform: "translateY(-5px) scale(1.01)" } }}>
          <CardContent sx={{ textAlign: "center", width: "100%" }}>
            <Typography variant="h6" sx={{ fontWeight: "bold", mb: 1, color: darkMode ? "#fff" : "#000" }}>Sensor 2</Typography>
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 2, mb: 1 }}>
              <Box>{sensor2Icon.icon}</Box>
              <Typography variant="h2" sx={{ fontWeight: "bold", color: isConnected ? (darkMode ? "#90caf9" : "#1976d2") : "#bdbdbd" }}>{displaySensor2}</Typography>
              <Typography sx={{ fontSize: "1.8rem", color: theme.palette.text.primary, fontWeight: "bold" }}></Typography>
            </Box>
            <Typography sx={{ mt: 1, fontSize: "0.9rem", fontWeight: "bolder", color: darkMode ? "#ccc" : "gray", visibility: "hidden" }}>—</Typography>
            {isConnected && (
              <Typography sx={{ mt: 2, fontSize: "1rem", fontWeight: "bolder", border: `2px solid ${darkMode ? "#4a90e2" : "#0288d1"}`, borderRadius: "24px", py: 0.5, px: 2, display: "inline-block", color: darkMode ? "#bbdef5" : "#01579b", background: darkMode ? "rgba(74,144,226,0.1)" : "linear-gradient(145deg, #f3fbff 0%, #e1f5fe 50%, #f3fbff 100%)" }}>
                {dateTime}
              </Typography>
            )}
          </CardContent>
        </Card>

        {/* Average Card with Relay Status */}
        <Card sx={{ width: "30%", height: 275, position: "relative", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "12px", background: cardBg, boxShadow: darkMode ? "0 8px 20px rgba(0,0,0,0.5)" : 8, transition: "all 0.25s ease", "&:hover": { transform: "translateY(-5px) scale(1.01)" } }}>
          <IconButton onClick={() => {
            setDialogLow(relayLow);
            setDialogHigh(relayHigh);
            setOpen(true)
          }}
             sx={{ position: "absolute", top: 8, right: 8, transition: 'transform 0.3s ease-in-out', color: "#ffb74d", '&:hover': { transform: 'rotate(-90deg)' } }}>
            <SettingsIcon />
          </IconButton>
          <CardContent sx={{ textAlign: "center", width: "100%" }}>
            <Typography variant="h6" sx={{ fontWeight: "bold", mb: 1, color: darkMode ? "#fff" : "#000" }}>{label || "Combined Value"}</Typography>
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 2, mb: 1 }}>
              <Box><InsightsIcon sx={{ fontSize: 32, color: theme.palette.text.primary }} /></Box>
              <Typography variant="h2" sx={{ fontWeight: "bold", color: !isConnected? "#bdbdbd": avgTextColor }}>{avgDisplay}</Typography>

              <Typography sx={{ fontSize: "1.8rem", color: theme.palette.text.primary, fontWeight: "bold" }}>{unit}</Typography>
            </Box>
            {/* Display relay thresholds (optional) */}
            {isConnected &&  (
              <Typography sx={{ mt: 1, fontSize: "0.9rem", fontWeight: "bolder", color: darkMode ? "#ccc" : "gray", marginTop: "0px" }}>
              <Typography>Relay: {relayLow || "?"} - {relayHigh || "?"}</Typography>
              </Typography>
            )}
            {isConnected && (
              <>
                <Typography sx={{ mt: 2, fontSize: "1rem", fontWeight: "bolder", border: `2px solid ${darkMode ? "#4a90e2" : "#0288d1"}`, borderRadius: "24px", py: 0.5, px: 2, display: "inline-block", color: darkMode ? "#bbdef5" : "#01579b", background: darkMode ? "rgba(74,144,226,0.1)" : "linear-gradient(145deg, #f3fbff 0%, #e1f5fe 50%, #f3fbff 100%)" }}>
                  {dateTime}
                </Typography>
                {/* Relay Status Display */}
                <Typography
                  sx={{
                    mt: 1,
                    fontSize: "0.9rem",
                    fontWeight: "bold",
                    color: relayStatus === "LOW" ? "#f44336" : relayStatus === "HIGH" ? "#4caf50" : "text.secondary",
                  }}
                >
                  Relay Status :{" "}
                  {relayStatus === "LOW"
                    ? "OFF"
                    : relayStatus === "HIGH"
                    ? "ON"
                    : "UNKNOWN"}
                </Typography>
              </>
            )}
          </CardContent>
        </Card>
      </Box>

      {/* Live Table (unchanged) */}
      <Paper sx={{ width: "100%", overflowX: "auto", mb: 4, p: 2, borderRadius: "16px", boxShadow: darkMode ? 2 : 4, backgroundColor: darkMode ? "rgba(0,0,0,0.3)" : "#fff" }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2, flexWrap: "wrap", gap: 1 }}>
          <Typography variant="h6" sx={{ fontWeight: "bold" }}>📊 Live Data Log</Typography>
          <Box sx={{ display: "flex", gap: 2, alignItems: "center" }}>
            <FormControl size="small" sx={{ minWidth: 70 }}>
              <Select value={pageSize} onChange={(e) => setPageSize(e.target.value)}>
                <MenuItem value={5}>5</MenuItem>
                <MenuItem value={10}>10</MenuItem>
                <MenuItem value={20}>20</MenuItem>
                <MenuItem value={50}>50</MenuItem>
              </Select>
            </FormControl>
            <Button variant="outlined" color="error" startIcon={<ClearIcon />} onClick={clearHistory} size="small">Clear</Button>
          </Box>
        </Box>
        <Table>
          <TableHead>
            <TableRow sx={{ backgroundColor: darkMode ? "rgba(0,0,0,0.3)" : "#f5f5f5" }}>
              <TableCell align="center" sx={{ color: darkMode ? "#fff" : "#000" }}><strong>Sensor 1</strong></TableCell>
              <TableCell align="center" sx={{ color: darkMode ? "#fff" : "#000" }}><strong>Sensor 2</strong></TableCell>
              <TableCell align="center" sx={{ color: darkMode ? "#fff" : "#000" }}><strong>Combined Value</strong></TableCell>
              <TableCell align="center" sx={{ color: darkMode ? "#fff" : "#000" }}><strong>Timestamp</strong></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {visibleRows.length === 0 ? (
              <TableRow><TableCell colSpan={4} align="center" sx={{ color: darkMode ? "#fff" : "#000" }}>No data yet. Waiting for live sensor readings...</TableCell></TableRow>
            ) : (
              visibleRows.map((row, idx) => (
                <TableRow key={row.id} hover sx={{ ...(blink && idx === 0 && { backgroundColor: darkMode ? "rgba(33,150,243,0.3)" : "rgba(33,150,243,0.18)", animation: "blinkBg 1.2s ease-in-out" }) }}>
                  <TableCell align="center">{row.sensor1}</TableCell>
                  <TableCell align="center">{row.sensor2}</TableCell>
                  <TableCell align="center">{row.average}</TableCell>
                  <TableCell align="center">{row.timestamp}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <Box sx={{ mt: 1, textAlign: "right" }}>
          <Typography variant="caption" color="text.secondary">Showing last {visibleRows.length} of {dataHistory.length} records (max {MAX_HISTORY})</Typography>
        </Box>
      </Paper>

      {/* Live Chart (unchanged) */}
      <Paper sx={{ width: "100%", overflowX: "auto", overflowY: "visible", mb: 4, p: 2, borderRadius: "16px", boxShadow: darkMode ? 2 : 4, backgroundColor: darkMode ? "rgba(0,0,0,0.3)" : "#fff" }}>
        <Typography variant="h6" sx={{ fontWeight: "bold", mb: 2 }}>📈 Live Sensor Trends</Typography>
        <div ref={chartDivRef} style={{ width: "100%", height: "400px", marginTop: "2.8rem" }} />
      </Paper>

      {/* Settings Dialog – only Relay Thresholds */}
      <Dialog open={open}  maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 4, background: darkMode ? "#344767" : "#ffffff", borderTop: `4px solid ${theme.palette.primary.main}` } }}>
        <IconButton onClick={() => setOpen(false)} sx={{ position: "absolute", top: 12, right: 12, color: darkMode ? "#ffb74d" : "#1976d2", zIndex: 1 }}>✕</IconButton>
        <DialogTitle sx={{ textAlign: "center", fontWeight: 700, fontSize: "1.5rem", pb: 1, borderBottom: `1px solid ${darkMode ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)"}`, pr: 5 }}>
          ⚙️ Relay Thresholds Configuration
        </DialogTitle>
        <DialogContent sx={{ pt: 3 }}>
          <Grid container spacing={3} sx={{ mt: 2 }}>
            <Grid item xs={6}>
              <TextField
                label="Display Label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                fullWidth size="medium"
                InputProps={{ startAdornment: <InputAdornment position="start">🏷️</InputAdornment> }}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                label="Unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                fullWidth size="medium"
                InputProps={{ startAdornment: <InputAdornment position="start">📐</InputAdornment> }}
              />
            </Grid>
            <Grid item xs={12}>
              <Divider sx={{ my: 1 }} />
              <Typography variant="subtitle2" gutterBottom sx={{ opacity: 0.7, ml: 1 }}>
                🔌 Relay Thresholds (physical output)
              </Typography>
              <Box sx={{ display: "flex", gap: 2, alignItems: "center", mb: 2 }}>
                <TextField
                  label="Low Threshold"
                  value={dialogLow}
                  onChange={(e) => setDialogLow(e.target.value)}
                  type="number"
                  fullWidth
                  size="medium"
                />
                <Typography variant="h6">–</Typography>
                <TextField
                  label="High Threshold"
                  value={dialogHigh}
                  onChange={(e) => setDialogHigh(e.target.value)}
                  type="number"
                  fullWidth
                  size="medium"
                />
              </Box>
              {/* <Typography variant="caption" sx={{ display: "block", mt: 0 }}>
                Current relay state:{" "}
                <strong style={{ color: relayStatus === "LOW" ? "#4caf50" : relayStatus === "HIGH" ? "#f44336" : "orange" }}>
                  {relayStatus === "LOW" ? "ON" : relayStatus === "HIGH" ? "OFF" : "UNKNOWN"}
                </strong>
              </Typography> */}
            </Grid>
          </Grid>
          <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 4 }}>
            <Button
                variant="contained"
                onClick={async () => {

                  // SAVE TO LOCAL STORAGE
                  localStorage.setItem("label", label);
                  localStorage.setItem("unit", unit);

                  isUserSavingRef.current = true;

                  // Send relay thresholds to device
                  await send(`$SET,LOW,${dialogLow},HIGH,${dialogHigh}!\r\n`);

                   // Update global state immediately (optional, but keeps UI consistent)
                  setRelayLow(dialogLow);
                  setRelayHigh(dialogHigh);

                  setSnackbar({
                    open: true,
                    message: "✅ Settings saved successfully!",
                    severity: "success"
                  });

                  setTimeout(() => setSnackbar(prev => ({
                    ...prev,
                    open: false
                  })), 2000);

                  setOpen(false);
                }}

                sx={{ borderRadius: 2, px: 4, background: `linear-gradient(95deg, ${theme.palette.primary.main}, ${theme.palette.secondary.main})` }}
              >
                Save Settings
              </Button>
          </Box>
        </DialogContent>
      </Dialog>

      {/* Snackbar for feedback */}
      <Snackbar open={snackbar.open} autoHideDuration={3000} onClose={() => setSnackbar(prev => ({ ...prev, open: false }))} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        <Alert severity={snackbar.severity} sx={{ width: "100%" }}>{snackbar.message}</Alert>
      </Snackbar>

      <style>{`
        @keyframes blinkBg {
          0% { opacity: 1; }
          50% { opacity: 0.4; }
          100% { opacity: 1; }
        }
      `}</style>
    </Box>
  );
}