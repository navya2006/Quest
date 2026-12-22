"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const rescue = () => {
    const raw = window.localStorage.getItem("life-rpg-2027") ?? "{}";
    const url = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "life-rpg-rescue.json";
    a.click();
  };
  return (
    <div className="onboard form">
      <h1>This screen hit an error</h1>
      <p className="muted">Your data is still saved in this browser. Download a copy, then try again.</p>
      <div className="row">
        <button className="btn" onClick={rescue}>Download my data</button>
        <button className="btn primary" onClick={reset}>Try again</button>
      </div>
    </div>
  );
}
