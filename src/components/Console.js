import { Card, CardContent } from "@mui/material";
import { useEffect, useRef } from "react";

export default function Console({ logs }) {

  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  return (
    <Card sx={{ height: 560, overflow: "auto" }}>
      <CardContent>
        {logs.map((l, i) => (
          <div key={i} style={{ color: l.color }}>
            {l.msg}
          </div>
        ))}

        <div ref={endRef} />
      </CardContent>
    </Card>
  );
}