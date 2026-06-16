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
  // let isDisconnecting = false;
  // let autoReconnectEnabled = false;

  const isConnecting = useRef(false);

  const isDisconnecting = useRef(false);
  const autoReconnectEnabled = useRef(false);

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
  
      // Only start auto‑reconnect if not already trying to connect manually
      if (!isConnecting.current) {
        autoReconnectEnabled.current = true;
        autoReconnectLoop();
      }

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

      autoReconnectEnabled.current = true;
      autoReconnectLoop();
    }
  };

    // const combinedLineBuffer = [];
    const combinedLineBuffer = useRef([]);

   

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

  

const connect = async () => {
  try {
    const port = await navigator.serial.requestPort();
    await port.open({ baudRate: Number(baud) });
    console.log("connected");
  } catch (e) {
    console.log(e);
  }
};


  const disconnect = async (
  {
    manual = false,
    fromReader = false
  } = {}
) => {

  if (isDisconnecting.current) return;

  isDisconnecting.current = true;

  keepReading.current = false;

  try {

    // =========================
    // READER
    // =========================

    if (readerRef.current) {

      try {
        await readerRef.current.cancel();
      } catch (e) {}

      try {
        readerRef.current.releaseLock();
      } catch (e) {}

      readerRef.current = null;
    }

    // =========================
    // PIPE
    // =========================

    if (pipeDoneRef.current) {

      try {
        await pipeDoneRef.current;
      } catch (e) {}

      pipeDoneRef.current = null;
    }

    // =========================
    // READ LOOP
    // =========================

    if (
      readLoopRef.current &&
      !fromReader
    ) {

      try {
        await readLoopRef.current;
      } catch (e) {}
    }

    // =========================
    // WRITER
    // =========================

    if (writerRef.current) {

      try {
        writerRef.current.releaseLock();
      } catch (e) {}

      writerRef.current = null;
    }

    // =========================
    // PORT
    // =========================

    // Close the port
    const port = portRef.current;
    if (port) {
      try {
        await port.close();
      } catch (e) {}
    }
    portRef.current = null;   // ✅ Nullify AFTER closing

    // Give the browser time to fully release the port
    await new Promise(resolve => setTimeout(resolve, 1000));

    appendLog("✅ Port closed", "green");


  } finally {

    setConnected(false);

    if (manual) {
      autoReconnectEnabled.current = false;
    }

    isDisconnecting.current = false;
  }
};

  const autoReconnectLoop = async () => {
  while (autoReconnectEnabled.current) {
    try {
      // 1. If already connecting → wait
      if (isConnecting.current) {
        await delay(1000);
        continue;
      }

      // 2. If already connected → wait
      if (portRef.current?.readable) {
        await delay(2000);
        continue;
      }

      // 3. Get available ports
      const ports = await navigator.serial.getPorts();

      for (const p of ports) {
        if (p === port) {
          appendLog("⚠️ Port already in browser list – closing", "orange");
          try { await p.close(); } catch(e) {}
          await delay(1500);
        }
      }

      if (!ports.length) {
        await delay(2000);
        continue;
      }

      const port = ports[0];

      isConnecting.current = true;

      try {
        // 4. Try to safely close old session
        try {
          await port.close();
        } catch (e) {}

        // 5. IMPORTANT: give OS time to release USB
        await delay(3000);

        // 6. Try opening port with retry (NO RETURN)
        let opened = false;

        for (let i = 0; i < 2; i++) {
          try {
            await port.open({ baudRate: Number(baud) });
            opened = true;
            break;
          } catch (err) {
            console.error("Serial open error:", err);
            appendLog(
              `⚠️ Open attempt ${i + 1} failed`,
              "orange"
            );

            await delay(4000);
          }
        }

        // 7. If still failed → retry loop continues (IMPORTANT)
        if (!opened) {
          appendLog("❌ Port busy, retrying reconnect...", "red");
          await delay(4000);
          continue;
        }

        // 8. SUCCESS → attach port
        portRef.current = port;
        setConnected(true);

        setupReader();

        appendLog("🔁 Reconnected successfully", "green");

        // 9. Stop reconnect loop
        autoReconnectEnabled.current = false;
        break;

      } catch (err) {
        appendLog(`Reconnect error: ${err.message}`, "red");
      }

    } catch (err) {
      appendLog(`Reconnect loop error: ${err.message}`, "red");
    } finally {
      isConnecting.current = false;
    }

    // 10. Wait before next loop cycle
    await delay(2000);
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