
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Box,
  Tabs,
  Tab,
  IconButton
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import Brightness4Icon from "@mui/icons-material/Brightness4";
import Brightness7Icon from "@mui/icons-material/Brightness7";

export default function TopBar({
  baud, setBaud,
  connect, disconnect, refresh,
  connected,
  tab, setTab,          // new props
  darkMode, toggleDarkMode  // new props
}) {
  const theme = useTheme();
  const darkModeFlag = theme.palette.mode === "dark";

   // Helper to generate button styles based on type
  const getButtonSx = (type) => {
    const base = {
      px: 4,
      fontWeight: "bold",
      borderRadius: "15px",
      transition: "all 0.2s ease",
      "&:active": {
        transform: "translateY(2px)"
      }
    };

    if (type === "connect") {
      return {
        ...base,
        border: `2px solid ${darkMode ? "#4caf50" : "#2e7d32"}`,
        color: darkMode
          ? (connected ? "#aaa" : "#a5d6a7")
          : (connected ? "#9e9e9e" : "#1b5e20"),
        background: darkMode
          ? "linear-gradient(145deg, #1e2a1e, #0d1a0d)"
          : "linear-gradient(145deg, #f1f8f4 0%, #e8f5e9 50%, #f1f8f4 100%)",
        boxShadow: darkMode
          ? "inset 0 1px 2px rgba(255,255,255,0.1), inset 0 -2px 4px rgba(0,0,0,0.5), 0 3px 8px rgba(0,0,0,0.5)"
          : "inset 0 1px 2px rgba(255,255,255,0.9), inset 0 -2px 4px rgba(0,0,0,0.15), 0 3px 8px rgba(0,0,0,0.25)",
        "&:hover": {
          background: darkMode
            ? "linear-gradient(145deg, #2e7d32, #1b5e20)"
            : "linear-gradient(145deg, #2e7d32, #1b5e20)",
          color: "#fff",
        },
        "&:active": {
          boxShadow: "inset 0 3px 6px rgba(0,0,0,0.4)",
        },
      };
    }

    if (type === "disconnect") {
      return {
        ...base,
        border: `2px solid ${darkMode ? "#f44336" : "#d32f2f"}`,
        color: darkMode
          ? (connected ? "#ef9a9a" : "#aaa")
          : (connected ? "#b71c1c" : "#9e9e9e"),
        background: darkMode
          ? "linear-gradient(145deg, #2a1e1e, #1a0d0d)"
          : "linear-gradient(145deg, #fff5f5 0%, #fdecea 50%, #fff5f5 100%)",
        boxShadow: darkMode
          ? "inset 0 1px 2px rgba(255,255,255,0.1), inset 0 -2px 4px rgba(0,0,0,0.5), 0 3px 8px rgba(0,0,0,0.5)"
          : "inset 0 1px 2px rgba(255,255,255,0.9), inset 0 -2px 4px rgba(0,0,0,0.15), 0 3px 8px rgba(0,0,0,0.25)",
        "&:hover": {
          background: darkMode
            ? "linear-gradient(145deg, #d32f2f, #9a0007)"
            : "linear-gradient(145deg, #d32f2f, #9a0007)",
          color: "#fff",
        },
        "&:active": {
          boxShadow: "inset 0 3px 6px rgba(0,0,0,0.4)",
        },
      };
    }

    if (type === "refresh") {
      return {
        ...base,
        border: `2px solid ${darkMode ? "#64b5f6" : "#0288d1"}`,
        color: darkMode ? "#bbdef5" : "#01579b",
        background: darkMode
          ? "linear-gradient(145deg, #1e3a5f, #0d2b45)"
          : "linear-gradient(145deg, #f3fbff 0%, #e1f5fe 50%, #f3fbff 100%)",
        boxShadow: darkMode
          ? "inset 0 1px 2px rgba(255,255,255,0.1), inset 0 -2px 4px rgba(0,0,0,0.5), 0 3px 8px rgba(0,0,0,0.5)"
          : "inset 0 1px 2px rgba(255,255,255,0.9), inset 0 -2px 4px rgba(0,0,0,0.15), 0 3px 8px rgba(0,0,0,0.25)",
        "&:hover": {
          background: darkMode
            ? "linear-gradient(145deg, #2c4e7a, #1a3a5a)"
            : "linear-gradient(145deg, #0288d1, #01579b)",
          color: "#fff",
        },
        "&:active": {
          boxShadow: "inset 0 3px 6px rgba(0,0,0,0.4)",
        },
      };
    }

    return base;
  };

 return (
  <AppBar
    position="static"
    elevation={0}
    sx={{
      width: "100%",
      mx: "auto",
      mt: 2,
      border: "2px solid",
      borderColor: darkModeFlag ? "rgba(255,255,255,0.2)" : "#5e5e5e",
      borderRadius: "30px",
      backgroundColor: darkModeFlag ? "rgba(0,0,0,0.5)" : "#ffffff",
      backdropFilter: darkModeFlag ? "blur(10px)" : "none",
      boxShadow: darkModeFlag ? "0 4px 12px rgba(0,0,0,0.3)" : "0 4px 12px rgba(0,0,0,0.1)",
      px: 2,
      py: 1
    }}
  >
    <Toolbar sx={{ flexDirection: "column", gap: 1 }}>
      {/* MAIN ROW */}
      <Box sx={{ display: "flex", alignItems: "center", width: "100%", justifyContent: "space-between" }}>
        
        {/* LEFT: LOGO + TITLE (side by side, no extra space) */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <img
            src="./icon.png"
            alt="logo"
            style={{ width: 190, height: 55, cursor: "pointer" }}
            onClick={() => window.location.reload()}
          />
          <Typography
            sx={{
              fontWeight: 900,
              fontSize: "1.8rem",
              color: darkModeFlag ? "#ffb74d" : "darkorange",
            }}
          >
            Views Configurator
          </Typography>
        </Box>

        {/* CENTER: TABS ONLY */}
        <Box sx={{ display: "flex", alignItems: "center" }}>
          <Tabs
            value={tab}
            onChange={(e, v) => setTab(v)}
            TabIndicatorProps={{ style: { display: "none" } }}
            textColor="inherit"
            sx={{
              backgroundColor: darkModeFlag ? "rgba(0,0,0,0.3)" : "#fff",
              borderRadius: "12px",
              padding: "4px",
              minHeight: "auto",
            }}
          >
            {["Dashboard", "Configurations"].map((label, index) => (
              <Tab
                key={label}
                label={label}
                disableRipple
                sx={{
                  textTransform: "none",
                  fontWeight: 700,
                  fontSize: "0.9rem",
                  borderRadius: "10px",
                  minHeight: "32px",
                  px: 3,
                  mx: 0.5,
                  color: darkModeFlag ? "#fff" : "#444",
                  "&.Mui-selected": { color: "#eff2f4" },
                  background: tab === index
                    ? "linear-gradient(145deg, rgb(210, 145, 25), rgb(161, 102, 13))"
                    : "transparent",
                  boxShadow: tab === index ? "0 3px 8px rgba(0,0,0,0.3)" : "none",
                  transition: "all 0.25s ease",
                }}
              />
            ))}
          </Tabs>
        </Box>

        {/* RIGHT: BUTTONS + DARK MODE TOGGLE (unchanged) */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
          <Box sx={{ display: "flex", gap: 1.5 }}>
            <Button variant="contained" onClick={connect} disabled={connected} disableRipple sx={getButtonSx("connect")}>
              Connect
            </Button>
            <Button variant="contained" onClick={disconnect} disabled={!connected} disableRipple sx={getButtonSx("disconnect")}>
              Disconnect
            </Button>
            <Button variant="contained" onClick={refresh} disableRipple sx={getButtonSx("refresh")}>
              Refresh
            </Button>
          </Box>
          <IconButton
            onClick={toggleDarkMode}
            sx={{
              color: darkModeFlag ? "#ffb74d" : "#1976d2",
              transition: 'transform 0.3s',
              '&:hover': { transform: 'rotate(-90deg)' }
            }}
          >
            {darkModeFlag ? <Brightness7Icon /> : <Brightness4Icon />}
          </IconButton>
        </Box>
      </Box>
    </Toolbar>
  </AppBar>
);

}