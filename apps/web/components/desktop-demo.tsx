"use client";

import type { DragEvent } from "react";
import { useEffect, useState } from "react";
import type { DesktopTheme, LaunchContext, SelectedFile, SystemInfo } from "@demo/shared-types";

const PREVIEW_LIMIT = 20_000;

export function DesktopDemo() {
  const [ready, setReady] = useState(false);
  const [isElectron, setIsElectron] = useState(false);
  const [version, setVersion] = useState("unavailable");
  const [selectedFiles, setSelectedFiles] = useState<SelectedFile[]>([]);
  const [preview, setPreview] = useState("");
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [savedFile, setSavedFile] = useState<SelectedFile | null>(null);
  const [theme, setTheme] = useState<DesktopTheme>("system");
  const [secret, setSecret] = useState("");
  const [storedSecret, setStoredSecret] = useState<string | null>(null);
  const [storageAvailable, setStorageAvailable] = useState(false);
  const [launchContext, setLaunchContext] = useState<LaunchContext | null>(null);

  useEffect(() => {
    const desktop = window.desktop;
    setIsElectron(desktop !== undefined);
    setReady(true);
    if (!desktop) return;
    void Promise.all([desktop.app.getVersion(), desktop.system.getInfo(), desktop.appearance.getTheme(), desktop.secureStorage.isAvailable(), desktop.app.getLaunchContext()])
      .then(([appVersion, info, currentTheme, secureAvailable, context]) => {
        setVersion(appVersion);
        setSystemInfo(info);
        setTheme(currentTheme);
        setStorageAvailable(secureAvailable);
        setLaunchContext(context);
      })
      .catch((cause: unknown) => setError(toMessage(cause)));
  }, []);

  async function readAndPreview(file: SelectedFile): Promise<void> {
    const desktop = window.desktop;
    if (!desktop) return;
    setLoading(true);
    setError("");
    try {
      const text = await desktop.files.readGrantedFile(file.grantId);
      setPreview(text.slice(0, PREVIEW_LIMIT));
    } catch (cause) {
      setError(toMessage(cause));
    } finally {
      setLoading(false);
    }
  }

  async function selectFile(): Promise<void> {
    const desktop = window.desktop;
    if (!desktop) return;
    setLoading(true);
    setError("");
    try {
      const file = await desktop.files.selectTextFile();
      if (!file) {
        setPreview("");
        return;
      }
      setSelectedFiles([file]);
      await readAndPreview(file);
    } catch (cause) {
      setError(toMessage(cause));
      setLoading(false);
    }
  }

  async function handleDrop(event: DragEvent<HTMLDivElement>): Promise<void> {
    event.preventDefault();
    setDragging(false);
    const desktop = window.desktop;
    if (!desktop) return;
    setLoading(true);
    setError("");
    try {
      const files = await desktop.files.inspectDroppedFiles(Array.from(event.dataTransfer.files));
      setSelectedFiles(files);
      if (files[0]) await readAndPreview(files[0]);
    } catch (cause) {
      setError(toMessage(cause));
      setLoading(false);
    }
  }

  async function runDesktop(action: () => Promise<void>): Promise<void> {
    setError("");
    try { await action(); } catch (cause) { setError(toMessage(cause)); }
  }

  async function savePreview(): Promise<void> {
    const desktop = window.desktop;
    if (!desktop) return;
    const file = await desktop.files.saveTextFile({ suggestedName: "easyxai-demo.md", content: preview || "# EasyXAI Desktop\n\nSaved securely from Electron." });
    setSavedFile(file);
  }

  const disabled = !ready || !isElectron || loading;

  return (
    <main>
      <header className="hero">
        <div className="hero-copy">
          <div className="brand"><span className="brand-mark">N</span><span>NexSea desktop research</span></div>
          <p className="eyebrow">Architecture validation</p>
          <h1>One web app.<br /><span>A native desktop shell.</span></h1>
          <p className="intro">This page lives entirely in Next.js. Electron adds a secure bridge to native capabilities without duplicating the product UI.</p>
          <div className="hero-actions">
            <a className="primary-action" href="#desktop-lab">Try desktop capabilities</a>
            <span className={`runtime-pill ${isElectron ? "online" : "browser"}`}><i />{ready ? (isElectron ? "Electron connected" : "Browser mode") : "Detecting runtime"}</span>
          </div>
        </div>
        <div className="window-preview" aria-label="Desktop architecture preview">
          <div className="window-bar"><span /><span /><span /><small>easyxai-desktop</small></div>
          <div className="preview-body">
            <div className="preview-sidebar"><b>N</b><i /><i /><i /><i /></div>
            <div className="preview-content">
              <span className="preview-label">SHARED NEXT.JS UI</span>
              <h3>Desktop workspace</h3>
              <div className="preview-metrics"><span /><span /><span /></div>
              <div className="preview-chart"><i /><i /><i /><i /><i /><i /><i /></div>
            </div>
          </div>
        </div>
      </header>

      <section className="story-section">
        <div className="section-heading"><p className="eyebrow">How it works</p><h2>Keep the product. Add the platform.</h2><p>The browser and desktop app render the same code. Only trusted native operations cross the preload bridge.</p></div>
        <div className="architecture-flow">
          <article><span className="step-number">01</span><div className="flow-icon">W</div><h3>Next.js Web</h3><p>Pages, components, routing and business logic stay in one application.</p></article>
          <div className="flow-arrow"><span>same UI</span>→</div>
          <article><span className="step-number">02</span><div className="flow-icon accent">P</div><h3>Secure Preload</h3><p>A narrow, typed <code>window.desktop</code> API connects both worlds.</p></article>
          <div className="flow-arrow"><span>typed IPC</span>→</div>
          <article><span className="step-number">03</span><div className="flow-icon dark">E</div><h3>Electron Main</h3><p>Native files, system data and external navigation run outside the UI.</p></article>
        </div>
      </section>

      <section className="capabilities-section">
        <div className="section-heading"><p className="eyebrow">Progressive enhancement</p><h2>Web everywhere. Native when available.</h2></div>
        <div className="capability-grid">
          <article><span className="capability-icon">⌘</span><div><h3>One shared interface</h3><p>No React screens are copied into the desktop project.</p></div><b>Shared</b></article>
          <article><span className="capability-icon">↗</span><div><h3>Safe external links</h3><p>HTTPS destinations open in the operating system browser.</p></div><b>Secure</b></article>
          <article><span className="capability-icon">⌁</span><div><h3>Native file access</h3><p>Selection and drag-and-drop use validated Electron APIs.</p></div><b>Desktop</b></article>
          <article><span className="capability-icon">◇</span><div><h3>Browser fallback</h3><p>The same page remains usable when desktop APIs are absent.</p></div><b>Resilient</b></article>
        </div>
      </section>

      {error && <div className="error" role="alert">{error}</div>}
      {!isElectron && ready && <div className="notice">Desktop APIs are only available inside Electron.</div>}

      <section className="runtime-section" id="desktop-lab">
        <div className="section-heading"><p className="eyebrow">Live environment</p><h2>Runtime status</h2></div>
        <div className="status-grid">
          <div><span>Runtime</span><strong>{ready ? (isElectron ? "Electron" : "Browser") : "Detecting…"}</strong><small>{isElectron ? "Native bridge available" : "Web features only"}</small></div>
          <div><span>App version</span><strong>{version}</strong><small>Reported by Electron main</small></div>
          <div><span>Bridge API</span><strong>{isElectron ? "v2" : "Unavailable"}</strong><small>Context-isolated preload</small></div>
        </div>
      </section>

      <section>
        <div className="section-title"><span>01</span><div><h2>Native file picker</h2><p>Open a validated text file through the operating system dialog.</p></div></div>
        <button type="button" disabled={disabled} onClick={() => void selectFile()}>{loading ? "Working…" : "Select text file"}</button>
        {selectedFiles.length === 0 ? <p className="empty">No file selected.</p> : <FileList files={selectedFiles} onRead={readAndPreview} />}
      </section>

      <section>
        <div className="section-title"><span>02</span><div><h2>Drag and drop</h2><p>Resolve real file paths safely inside preload, then validate in main.</p></div></div>
        <div
          className={`drop-zone${dragging ? " dragging" : ""}${!isElectron ? " disabled" : ""}`}
          onDragEnter={(event) => { event.preventDefault(); if (isElectron) setDragging(true); }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => void handleDrop(event)}
        >Drop .txt, .md, .json, or .csv files here</div>
      </section>

      <section>
        <div className="section-title"><span>03</span><div><h2>Protected file preview</h2><p>Only approved text formats under 5 MB can be read.</p></div></div>
        <pre>{loading ? "Loading…" : preview || "File contents will appear here."}</pre>
      </section>

      <section>
        <div className="section-title"><span>04</span><div><h2>System information</h2><p>Runtime details are returned by Electron main—not browser globals.</p></div></div>
        {systemInfo ? <dl className="grid"><Info label="Platform" value={systemInfo.platform} /><Info label="Architecture" value={systemInfo.arch} /><Info label="Electron" value={systemInfo.versions.electron} /><Info label="Chrome" value={systemInfo.versions.chrome} /><Info label="Node" value={systemInfo.versions.node} /></dl> : <p className="empty">Unavailable in the browser.</p>}
        <button type="button" disabled={disabled} onClick={() => void window.desktop?.system.openExternal("https://www.electronjs.org/docs/latest/").catch((cause: unknown) => setError(toMessage(cause)))}>Open Electron documentation</button>
      </section>

      <section>
        <div className="section-title"><span>05</span><div><h2>Save and downloads</h2><p>Save generated content with a native dialog, reveal it in Finder, or test managed downloads.</p></div></div>
        <div className="button-row">
          <button type="button" disabled={disabled} onClick={() => void runDesktop(savePreview)}>Save preview as…</button>
          <button type="button" disabled={disabled || !savedFile} onClick={() => void runDesktop(() => window.desktop!.files.showItemInFolder(savedFile!.grantId))}>Show saved file</button>
          <a className="secondary-action" href="/demo-download.txt" download>Download demo file</a>
        </div>
        <p className="empty">{savedFile ? `Saved: ${savedFile.path}` : "Nothing saved yet."}</p>
      </section>

      <section>
        <div className="section-title"><span>06</span><div><h2>Desktop controls</h2><p>Notifications, native theme, window lifecycle and single-instance behavior.</p></div></div>
        <div className="button-row">
          <button type="button" disabled={disabled} onClick={() => void runDesktop(() => window.desktop!.notifications.show({ title: "EasyXAI", body: "Your desktop task is complete." }))}>Show notification</button>
          <button type="button" disabled={disabled} onClick={() => void runDesktop(() => window.desktop!.window.minimize())}>Minimize</button>
          <button type="button" disabled={disabled} onClick={() => void runDesktop(async () => { await window.desktop!.window.toggleMaximize(); })}>Toggle maximize</button>
          <button type="button" disabled={disabled} onClick={() => void runDesktop(() => window.desktop!.window.close())}>Close window</button>
        </div>
        <label className="field">Native theme<select disabled={disabled} value={theme} onChange={(event) => { const next = event.target.value as DesktopTheme; setTheme(next); void runDesktop(() => window.desktop!.appearance.setTheme(next)); }}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
      </section>

      <section>
        <div className="section-title"><span>07</span><div><h2>OS-protected storage</h2><p>A demonstration secret encrypted through the operating system key store. Authentication cookies remain untouched.</p></div></div>
        <label className="field">Demo secret<input disabled={disabled || !storageAvailable} value={secret} maxLength={256} onChange={(event) => setSecret(event.target.value)} placeholder="Stored with safeStorage" /></label>
        <div className="button-row">
          <button type="button" disabled={disabled || !storageAvailable} onClick={() => void runDesktop(() => window.desktop!.secureStorage.setDemoSecret(secret))}>Store securely</button>
          <button type="button" disabled={disabled || !storageAvailable} onClick={() => void runDesktop(async () => setStoredSecret(await window.desktop!.secureStorage.getDemoSecret()))}>Read securely</button>
          <button type="button" disabled={disabled || !storageAvailable} onClick={() => void runDesktop(async () => { await window.desktop!.secureStorage.clearDemoSecret(); setStoredSecret(null); })}>Clear</button>
        </div>
        <p className="empty">{storageAvailable ? `Stored value: ${storedSecret ?? "not read"}` : "OS encryption unavailable in this runtime."}</p>
      </section>

      <section>
        <div className="section-title"><span>08</span><div><h2>Deep-link context</h2><p>The app registers easyxai:// links and focuses the existing instance.</p></div></div>
        <code className="context-code">{launchContext ? JSON.stringify(launchContext) : "Launch with easyxai://task/demo-task to test."}</code>
      </section>

      <footer><span className="brand-mark">N</span><p>Electron shell proof of concept · Next.js UI remains the single source of truth.</p><a href="#">Back to top ↑</a></footer>
    </main>
  );
}

function FileList({ files, onRead }: { files: SelectedFile[]; onRead(file: SelectedFile): Promise<void> }) {
  return <ul className="files">{files.map((file) => <li key={file.path}><button type="button" onClick={() => void onRead(file)}><strong>{file.name}</strong><span>{file.extension} · {formatBytes(file.size)}</span><small>{file.path}</small></button></li>)}</ul>;
}

function Info({ label, value }: { label: string; value: string }) {
  return <div><dt>{label}</dt><dd>{value}</dd></div>;
}

function toMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : "An unexpected desktop error occurred.";
}

function formatBytes(bytes: number): string {
  return `${new Intl.NumberFormat().format(bytes)} bytes`;
}
