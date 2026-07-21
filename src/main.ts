// App entry point: loads the kernel, selects a renderer (WebGPU → WebGL2 → CPU),
// mounts its canvas, wires camera input + the control panel, and drives the render
// loop. This is the shell — it owns the DOM and the event loop; the kernel only
// turns params + camera into pixels.
//
// A backend indicator + force toggle is built only under `import.meta.env.DEV`, so
// it exists in `make dev` but is stripped from the deployed production bundle.

import {
  initKernel,
  createRenderer,
  type Backend,
  type LatticeParams,
  type Renderer,
} from "./kernel-adapter.js";
import { Controls } from "./controls.js";

function requireElement<T extends HTMLElement>(id: string, ctor: new () => T): T {
  const el = document.getElementById(id);
  if (!(el instanceof ctor)) {
    throw new Error(`expected #${id} to be a ${ctor.name}`);
  }
  return el;
}

async function main(): Promise<void> {
  const container = requireElement("view-container", HTMLDivElement);
  const statusEl = requireElement("status", HTMLDivElement);

  const setStatus = (msg: string, isError: boolean): void => {
    statusEl.textContent = msg;
    statusEl.classList.toggle("error", isError);
  };

  setStatus("Loading renderer…", false);
  try {
    await initKernel();
  } catch (e) {
    setStatus(`Failed to load the WASM renderer: ${String(e)}`, true);
    return;
  }

  let renderer: Renderer | null = null;
  let forced: Backend | undefined;

  const controls = new Controls(
    (params) => {
      const r = renderer?.setParams(params);
      if (r && !r.ok) {
        setStatus(r.error.message, true);
      } else {
        setStatus(readyMessage(), false);
      }
    },
    () => renderer?.reset(),
  );

  const readyMessage = (): string =>
    renderer === null
      ? ""
      : `Renderer: ${renderer.backend.toUpperCase()} · drag to orbit · right-drag to pan · wheel to zoom`;

  function sizeToContainer(r: Renderer): void {
    const w = Math.max(1, Math.floor(container.clientWidth));
    const h = Math.max(1, Math.floor(container.clientHeight));
    r.resize(w, h);
  }

  // (Re)build the renderer and swap its canvas into the container. Called on
  // startup and whenever the dev toggle forces a different backend.
  async function build(params: LatticeParams): Promise<void> {
    const w = Math.max(1, Math.floor(container.clientWidth));
    const h = Math.max(1, Math.floor(container.clientHeight));
    let next: Renderer;
    try {
      next = await createRenderer(params, w, h, forced);
    } catch (e) {
      setStatus(`Renderer unavailable: ${String(e)}`, true);
      return;
    }
    renderer?.free();
    renderer = next;
    container.replaceChildren(next.canvas);
    sizeToContainer(next);
    setStatus(readyMessage(), false);
    updateBackendPanel();
  }

  wireCameraInput(container, () => renderer);
  wireKeyboard(() => renderer);
  window.addEventListener("resize", () => {
    if (renderer !== null) {
      sizeToContainer(renderer);
    }
  });

  // Dev-only backend indicator + force toggle.
  let updateBackendPanel: () => void = () => {};
  if (import.meta.env.DEV) {
    updateBackendPanel = installBackendPanel(
      () => renderer?.backend ?? null,
      () => forced,
      (b) => {
        forced = b;
        void build(controls.current());
      },
    );
  }

  await build(controls.current());

  // Render loop: present is internally dirty-gated, so this is cheap when idle.
  let lastErrored = false;
  const frame = (): void => {
    if (renderer !== null) {
      const result = renderer.present();
      if (!result.ok && !lastErrored) {
        setStatus(result.error.message, true);
        lastErrored = true;
      } else if (result.ok) {
        lastErrored = false;
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** Left-drag orbit, right-drag pan, wheel zoom — wired on the stable container. */
function wireCameraInput(container: HTMLElement, getRenderer: () => Renderer | null): void {
  let dragButton: number | null = null;
  let lastX = 0;
  let lastY = 0;

  container.addEventListener("pointerdown", (e) => {
    dragButton = e.button;
    lastX = e.clientX;
    lastY = e.clientY;
    container.setPointerCapture(e.pointerId);
    container.classList.add("dragging");
  });
  const endDrag = (e: PointerEvent): void => {
    dragButton = null;
    container.releasePointerCapture(e.pointerId);
    container.classList.remove("dragging");
  };
  container.addEventListener("pointerup", endDrag);
  container.addEventListener("pointercancel", endDrag);
  container.addEventListener("pointermove", (e) => {
    const renderer = getRenderer();
    if (dragButton === null || renderer === null) {
      return;
    }
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    if (dragButton === 0) {
      renderer.orbit(dx, dy);
    } else if (dragButton === 2) {
      renderer.pan(dx, dy);
    }
  });
  container.addEventListener("contextmenu", (e) => e.preventDefault());
  container.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      getRenderer()?.dolly(-e.deltaY * 0.02);
    },
    { passive: false },
  );
}

/** R resets the camera; 1/2/3 select topology via the controls panel. */
function wireKeyboard(getRenderer: () => Renderer | null): void {
  const topology = document.getElementById("topology");
  window.addEventListener("keydown", (e) => {
    if (e.key === "r" || e.key === "R") {
      getRenderer()?.reset();
      return;
    }
    const byKey: Record<string, string> = { "1": "cubic", "2": "kelvin", "3": "bccxy" };
    const choice = byKey[e.key];
    if (choice !== undefined && topology instanceof HTMLSelectElement) {
      topology.value = choice;
      topology.dispatchEvent(new Event("change"));
    }
  });
}

/**
 * Builds the dev-only backend panel (indicator + Auto/WebGPU/WebGL/CPU buttons).
 * Returns an updater to reflect the active backend + current forced choice.
 */
function installBackendPanel(
  activeBackend: () => Backend | null,
  forcedChoice: () => Backend | undefined,
  onForce: (b: Backend | undefined) => void,
): () => void {
  const panel = document.createElement("section");
  panel.id = "backend-panel";
  const current = document.createElement("div");
  current.className = "current";
  const row = document.createElement("div");
  row.className = "row";

  const options: ReadonlyArray<{ label: string; value: Backend | undefined }> = [
    { label: "Auto", value: undefined },
    { label: "WebGPU", value: "webgpu" },
    { label: "WebGL", value: "webgl" },
    { label: "CPU", value: "cpu" },
  ];
  const buttons = options.map(({ label, value }) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.addEventListener("click", () => onForce(value));
    row.appendChild(b);
    return { button: b, value };
  });

  panel.append(current, row);
  document.getElementById("app")?.appendChild(panel);

  return () => {
    const active = activeBackend();
    current.textContent = active === null ? "backend: —" : `active: ${active}`;
    const chosen = forcedChoice();
    for (const { button, value } of buttons) {
      button.classList.toggle("active", value === chosen);
    }
  };
}

void main();
