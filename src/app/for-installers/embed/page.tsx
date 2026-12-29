import React from "react";
import Link from "next/link";

export default function ForInstallersEmbedPage() {
  const snippet = `<iframe src="https://indiasolarsim.in/embed?state=MP&city=Bhopal&pincode=462016&discom=MPMKVVCL&theme=light&lang=en&mode=homeowner" style="width:100%;border:0;min-height:560px" title="India Solar Sim"></iframe>
<script>
window.addEventListener("message", (e) => {
  if (e.data?.type === "INDIA_SOLAR_SIM_HEIGHT") {
    const f = document.querySelector('iframe[title="India Solar Sim"]');
    if (f) f.style.height = e.data.height + "px";
  }
});
</script>`;
  return (
    <main className="container stack">
      <div className="card">
        <h1>Free Embeddable Solar Simulator</h1>
        <p className="muted">
          Add an auto-resizing India solar calculator to your EPC website. Supports <code>state</code>, <code>city</code>,{" "}
          <code>pincode</code>, <code>discom</code>, <code>theme</code>, <code>accent</code>, <code>lang</code> (en/hi), and <code>mode</code> (homeowner/epc).
        </p>
        <pre style={{ background: "#0f172a", color: "#e2e8f0", padding: 14, borderRadius: 10, overflowX: "auto", fontSize: "0.82rem" }}>
          <code>{snippet}</code>
        </pre>
        <div className="row-wrap mt-2">
          <Link href="/embed?state=MP&city=Bhopal&pincode=462016&discom=MPMKVVCL" className="btn btn-primary">Preview Live Embed</Link>
          <Link href="/for-installers" className="btn">Back to Installers</Link>
        </div>
      </div>
    </main>
  );
}
