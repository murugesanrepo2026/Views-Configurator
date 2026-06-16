import { useRef, useState } from "react";
import { useEffect } from "react";

export default function useSerial(appendLog, baud) {
  const portRef = useRef(null);
  const readerRef = useRef(null);
  const keepReading = useRef(false);
  const pipeDoneRef = useRef(null);
  const readLoopRef = useRef(null);

  const writerRef = useRef(null);
  const writeQueueRef = useRef(Promise.resolve());

  const [connected, setConnected] = useState(false);
  let isDisconnecting = false;
  let autoReconnectEnabled = false;

  const delay = (ms) => new Promise(r => setTimeout(r, ms));

  const setupReader = () => {
    const textDecoder = new TextDecoderStream();
    pipeDoneRef.current = portRef.current.readable
      .pipeTo(textDecoder.writable)
      .catch(() => {});

    readerRef.current = textDecoder.readable.getReader();
    keepReading.current = true;

    readLoopRef.current = startReadLoop();
  };

  useEffect(() => {
    const handler = async (event) => {
      appendLog("⚡ Device physically disconnected.", "orange");
  
      if (portRef.current === event.target) {
        try { await portRef.current.close(); } catch {}
        portRef.current = null;
      }
  
      setConnected(false);
  
      autoReconnectEnabled = true;
      autoReconnectLoop();
    };
  
    navigator.serial.addEventListener("disconnect", handler);
  
    return () => { 
      navigator.serial.removeEventListener("disconnect", handler);
    };
  }, [baud]);


  const startReadLoop = async () => {
    try {
      while (keepReading.current && readerRef.current) {
        const { value, done } = await readerRef.current.read();
        if (done) break;
        // if (value) appendLog(`📄 RX Data: ${value.trim()}`, "blue");
        if (value) handleReceivedLine(value);
      }
    } catch (err) {
      appendLog(`Reader error: ${err.message}`, "red");

      await disconnect({ fromReader: true });

      appendLog("⚡ Device disconnected.", "red");

      autoReconnectEnabled = true;
      autoReconnectLoop();
    }
  };

    const combinedLineBuffer = [];

   

let serialBuffer = "";

const handleReceivedLine = (data) => {
  serialBuffer += data;

  // const lines = serialBuffer.split("\n");
  const lines = serialBuffer.split(/\r?\n/);
  serialBuffer = lines.pop(); // keep incomplete

  lines.forEach((rawLine) => {
    // const line = rawLine.trim();
    const line = rawLine.replace(/\r/g, "").trim();
    if (!line) return;

    // ALWAYS log everything first
    appendLog(`📄 ${line}`, "green");

    // Dispatch raw message always
    const isStreamData =
                        line.includes(",") && line.split(",").length === 3;

    if (isStreamData) {
      window.dispatchEvent(
        new CustomEvent("sensorData", {
          detail: { raw: line }
        })
      );
    } else {
      window.dispatchEvent(
        new CustomEvent("deviceMessage", {
          detail: line
        })
      );
    }

    // =========================
    // CASE 1: SENSOR DATA
    // =========================
    if (line.includes(",") && line.split(",").length === 3) {
      const [s1, s2, avg] = line.split(",").map(Number);

      if (!isNaN(s1) && !isNaN(s2) && !isNaN(avg)) {
        window.dispatchEvent(
          new CustomEvent("sensorData", {
            detail: { s1, s2, avg, timestamp: Date.now() },
          })
        );

        window.dispatchEvent(
          new CustomEvent("liveData", {
            detail: { value: avg, timestamp: Date.now() },
          })
        );
      }

      return;
    }

    // =========================
    // CASE 2: STATUS / RESPONSE
    // =========================
    window.dispatchEvent(
      new CustomEvent("deviceMessage", {
        detail: {
          message: line,
          timestamp: Date.now(),
        },
      })
    );
  });
};

    // const connect = async () => {
    //   if (portRef.current?.readable) {
    //     appendLog("⚠️ Port already open", "orange");
    //     return;
    //   }
    
    //   try {
    //     const port = await navigator.serial.requestPort(); // ✅ FIRST define
    //     await port.open({ baudRate: parseInt(baud) });
    
    //     portRef.current = port;

    //     writerRef.current = port.writable.getWriter();

    //     setConnected(true);
    
    //     // ✅ NOW safe to use
    //     const info = port.getInfo();
    
    //     const vid = info.usbVendorId
    //       ? `VID: 0x${info.usbVendorId.toString(16)}`
    //       : "VID: N/A";
    
    //     const pid = info.usbProductId
    //       ? `PID: 0x${info.usbProductId.toString(16)}`
    //       : "PID: N/A";
    
    //     appendLog(`✅ Connected (${vid}, ${pid})`, "green");
    
    //     setupReader();
    
    //   } catch (err) {
    //     appendLog(`❌ ${err.message}`, "red");
    //   }
    // };


const connect = async () => {
  if (portRef.current?.readable) {
    appendLog("⚠️ Port already open", "orange");
    return;
  }

  try {
    appendLog("🔍 Requesting port...", "blue");
    const port = await navigator.serial.requestPort();
    appendLog("🔍 Port selected, opening...", "blue");

    // Try to open with explicit options (some Windows devices need these)
    await port.open({
      baudRate: parseInt(baud),
      dataBits: 8,
      stopBits: 1,
      parity: "none",
      flowControl: "none"
    });

    portRef.current = port;
    writerRef.current = port.writable.getWriter();
    setConnected(true);

    const info = port.getInfo();
    const vid = info.usbVendorId ? `VID:0x${info.usbVendorId.toString(16)}` : "VID:N/A";
    const pid = info.usbProductId ? `PID:0x${info.usbProductId.toString(16)}` : "PID:N/A";
    appendLog(`✅ Connected (${vid}, ${pid})`, "green");

    setupReader();
  } catch (err) {
    appendLog(`❌ Connection failed: ${err.name} - ${err.message}`, "red");
    console.error("Full error:", err);
  }
};




  const disconnect = async ({ manual = false, fromReader = false } = {}) => {
    if (isDisconnecting) return;
    isDisconnecting = true;

    keepReading.current = false;

    try {
      if (readerRef.current) {
        await readerRef.current.cancel().catch(() => {});
        readerRef.current.releaseLock();
        readerRef.current = null;
      }

      if (pipeDoneRef.current) {
        await pipeDoneRef.current.catch(() => {});
        pipeDoneRef.current = null;
      }

      if (readLoopRef.current && !fromReader) {
        await readLoopRef.current.catch(() => {});
      }

      if (writerRef.current) {
        writerRef.current.releaseLock();
        writerRef.current = null;
      }

      const port = portRef.current;
      portRef.current = null;

      if (port) await port.close().catch(() => {});

      appendLog("✅ Port closed", "green");
    } finally {
      setConnected(false);

      if (manual) autoReconnectEnabled = false;

      isDisconnecting = false;
    }
  };

  const autoReconnectLoop = async () => {
    while (autoReconnectEnabled) {
      try {
        if (portRef.current?.readable) {
          await delay(2000);
          continue;
        }

        const ports = await navigator.serial.getPorts();
        if (!ports.length) {
          await delay(2000);
          continue;
        }

        const port = ports[0];

        if (!port.readable) {
          await port.open({ baudRate: parseInt(baud) });
          appendLog("✅ Reconnected!", "green");
        }

        portRef.current = port;
        setConnected(true);
        setupReader();

        autoReconnectEnabled = false;
        break;
      } catch (err) {
        appendLog(`Reconnect error: ${err.message}`, "red");
        await delay(2000);
      }
    }
  };


    const send = async (cmd) => {

      if (!portRef.current?.writable) {

        appendLog("❌ Port not open", "red");

        return false;
      }

      if (!writerRef.current) {

        appendLog("❌ Writer not ready", "red");

        return false;
      }

      writeQueueRef.current =
        writeQueueRef.current.then(async () => {

          try {

            const data =
              new TextEncoder().encode(cmd);

            await writerRef.current.write(data);

            appendLog(
              `✅ Sent: ${cmd.trim()}`,
              "green"
            );

          } catch (err) {

            appendLog(
              `❌ ${err.message}`,
              "red"
            );
          }

        });

      return writeQueueRef.current;
    };


  return { connect, disconnect, send, connected };
}