"use client";

export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#fcfcfd", color: "#151720" }}>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "24px" }}>
          <section style={{ width: "100%", maxWidth: "560px", border: "1px solid #d5d9e8", background: "white", padding: "32px", borderRadius: "24px" }}>
            <p style={{ margin: 0, color: "#1a67fd", fontFamily: "monospace", fontSize: "12px", letterSpacing: "0.15em", textTransform: "uppercase" }}>
              ToolHub recovery
            </p>
            <h1 style={{ margin: "18px 0 0", fontSize: "30px", lineHeight: 1.15 }}>
              The application shell could not load.
            </h1>
            <p style={{ margin: "16px 0 0", color: "#6b6d72", lineHeight: 1.6 }}>
              Retry once. If the error continues, reopen ToolHub without resubmitting sensitive content.
            </p>
            <button
              type="button"
              onClick={reset}
              style={{ marginTop: "24px", minHeight: "44px", border: 0, borderRadius: "9999px", background: "#1a67fd", color: "white", padding: "0 18px", fontWeight: 600, cursor: "pointer" }}
            >
              Retry ToolHub
            </button>
          </section>
        </main>
      </body>
    </html>
  );
}


