import { useEffect, useRef } from "react";
import { Html5Qrcode } from "html5-qrcode";

export function QrScanner({ onResult }: { onResult: (text: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const instance = useRef<Html5Qrcode | null>(null);
  // Callers typically pass a new inline function on every render. Keep the
  // latest one in a ref so the effect below doesn't need it as a dependency
  // (which would otherwise tear down and restart the camera on every render).
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  useEffect(() => {
    if (!ref.current) return;

    const id = "qr-reader-" + Math.random().toString(36).slice(2);
    ref.current.id = id;

    // Temporary DOM target diagnostics
    const el = ref.current;
    console.log("Scanner starting");
    console.log("Scanner DOM target:", {
      id: el.id,
      offsetHeight: el.offsetHeight,
      clientHeight: el.clientHeight,
      getClientRectsLength: el.getClientRects().length,
    });

    const qr = new Html5Qrcode(id);
    instance.current = qr;

    let scannerStarted = false;
    let stopped = false;

    (async () => {
      try {
        const cameras = await Html5Qrcode.getCameras();
        console.log("Cameras detected:", cameras);

        if (!cameras || cameras.length === 0) {
          el.style.border = "2px solid #ef4444";
          el.style.background = "rgba(239, 68, 68, 0.12)";
          el.innerHTML = "No camera detected.";
          return;
        }

        // Ensure we start with the first detected camera id
        const cameraId = cameras[0]?.id;
        if (!cameraId) {
          el.style.border = "2px solid #ef4444";
          el.style.background = "rgba(239, 68, 68, 0.12)";
          el.innerHTML = "No camera detected.";
          return;
        }

        qr.start(
          cameraId,
          { fps: 10, qrbox: { width: 240, height: 240 } },
          async (decoded) => {
            if (stopped) return;
            stopped = true;

            if (scannerStarted) {
              scannerStarted = false;
              console.log("QR scanner stopping");
              try {
                await qr.stop();
              } catch {
                // swallow: callback should still proceed to onResult
              }
            }

            onResultRef.current(decoded);
          },
          (err) => {
            // html5-qrcode error callback (doesn't necessarily mean start() failed)
            if (err) console.error("Scanner failed:", err);
          },
        )
          .then(() => {
            scannerStarted = true;
            console.log("Scanner started successfully");
          })
          .catch((error) => {
            console.error("Scanner failed:", error);
          });
      } catch (error) {
        console.error("Scanner failed:", error);
      }
    })();

    return () => {
      stopped = true;

      if (scannerStarted) {
        scannerStarted = false;
        console.log("QR scanner stopping");
        qr.stop()
          .then(() => qr.clear())
          .catch(() => {});
      }
    };
  }, []);

  return (
    <div
      ref={ref}
      className="w-full max-w-sm mx-auto rounded-lg overflow-hidden border bg-black"
      style={{ minHeight: 300, borderColor: "#3b82f6", backgroundColor: "#000000" }}
    />
  );
}
