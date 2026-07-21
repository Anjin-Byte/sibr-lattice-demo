// Hand-written adapter over the generated wasm-bindgen surface
// (`kernel/pkg/wasm_viewer.js`). The rest of the app depends on the `Renderer`
// interface here, never on the generated classes directly, so a regenerated
// kernel with a different shape breaks in exactly one file.
//
// Two implementations satisfy `Renderer`: a GPU one (WebGPU or WebGL2, drawing
// straight to a canvas via wgpu) and a CPU one (the serial wasm raymarcher blitting
// into a 2D canvas). `createRenderer` picks WebGPU → WebGL2 → CPU. A canvas' context
// type is permanent once acquired, so each attempt gets its OWN fresh canvas and the
// winner's canvas is returned on `renderer.canvas`.

import init, {
  GpuViewer,
  WasmBackend,
  WasmViewer,
  WasmTopology,
} from "../kernel/pkg/wasm_viewer.js";

export type Topology = "cubic" | "kelvin" | "bccxy";
export type Backend = "webgpu" | "webgl" | "cpu";

export interface LatticeParams {
  readonly topology: Topology;
  readonly cellLength: number;
  readonly strutRadius: number;
  readonly boundaryHalfExtent: number;
}

export interface KernelError {
  readonly kind: "invalid_params" | "render_failed";
  readonly message: string;
}

export type Result<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: KernelError };

/** The renderer contract the app shell drives, backend-agnostic. */
export interface Renderer {
  readonly backend: Backend;
  /** The canvas this renderer draws to — mount it in the DOM. */
  readonly canvas: HTMLCanvasElement;
  readonly needsRedraw: boolean;
  orbit(dx: number, dy: number): void;
  pan(dx: number, dy: number): void;
  dolly(delta: number): void;
  reset(): void;
  resize(width: number, height: number): void;
  setParams(params: LatticeParams): Result<void>;
  /** Draw one frame. Cheap to call every RAF tick; internally dirty-gated. */
  present(): Result<void>;
  free(): void;
}

let ready: Promise<void> | null = null;

/** Loads and instantiates the WASM module. Idempotent. */
export function initKernel(): Promise<void> {
  if (ready === null) {
    ready = init().then(() => undefined);
  }
  return ready;
}

function toWasmTopology(t: Topology): WasmTopology {
  switch (t) {
    case "cubic":
      return WasmTopology.Cubic;
    case "kelvin":
      return WasmTopology.Kelvin;
    case "bccxy":
      return WasmTopology.BccXy;
  }
}

function asError(kind: KernelError["kind"], e: unknown): KernelError {
  const message = e instanceof Error ? e.message : String(e);
  return { kind, message };
}

function freshCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, width);
  c.height = Math.max(1, height);
  return c;
}

// --- GPU renderer (WebGPU / WebGL2) --------------------------------------------

class GpuRenderer implements Renderer {
  readonly backend: Backend;
  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly inner: GpuViewer,
  ) {
    // `inner.backend` is "webgpu" | "webgl"; both are valid Backend values.
    this.backend = inner.backend as Backend;
  }

  get needsRedraw(): boolean {
    return this.inner.needsRedraw;
  }
  orbit(dx: number, dy: number): void {
    this.inner.orbit(dx, dy);
  }
  pan(dx: number, dy: number): void {
    this.inner.pan(dx, dy);
  }
  dolly(delta: number): void {
    this.inner.dolly(delta);
  }
  reset(): void {
    this.inner.reset();
  }
  resize(width: number, height: number): void {
    this.canvas.width = Math.max(1, width);
    this.canvas.height = Math.max(1, height);
    this.inner.resize(width, height);
  }
  setParams(p: LatticeParams): Result<void> {
    try {
      this.inner.setParams(
        toWasmTopology(p.topology),
        p.cellLength,
        p.strutRadius,
        p.boundaryHalfExtent,
      );
      return { ok: true, value: undefined };
    } catch (e) {
      return { ok: false, error: asError("invalid_params", e) };
    }
  }
  present(): Result<void> {
    if (!this.inner.needsRedraw) {
      return { ok: true, value: undefined };
    }
    try {
      this.inner.render();
      return { ok: true, value: undefined };
    } catch (e) {
      return { ok: false, error: asError("render_failed", e) };
    }
  }
  free(): void {
    this.inner.free();
  }
}

async function tryGpu(
  wasmBackend: WasmBackend,
  params: LatticeParams,
  width: number,
  height: number,
): Promise<GpuRenderer | null> {
  const canvas = freshCanvas(width, height);
  try {
    const inner = await GpuViewer.create(
      canvas,
      wasmBackend,
      toWasmTopology(params.topology),
      params.cellLength,
      params.strutRadius,
      params.boundaryHalfExtent,
      width,
      height,
    );
    return new GpuRenderer(canvas, inner);
  } catch (e) {
    // This backend is unavailable; drop the (now context-locked) canvas.
    if (import.meta.env.DEV) {
      console.debug(`GPU backend ${WasmBackend[wasmBackend]} unavailable:`, e);
    }
    return null;
  }
}

// --- CPU renderer (serial wasm raymarcher → 2D canvas) -------------------------

class CpuRenderer implements Renderer {
  readonly backend: Backend = "cpu";
  private buffer: Uint8Array;
  private image: ImageData;
  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly ctx: CanvasRenderingContext2D,
    private readonly inner: WasmViewer,
    private width: number,
    private height: number,
  ) {
    this.buffer = new Uint8Array(4 * width * height);
    this.image = new ImageData(width, height);
  }

  static create(params: LatticeParams, width: number, height: number): CpuRenderer {
    const canvas = freshCanvas(width, height);
    const ctx = canvas.getContext("2d");
    if (ctx === null) {
      throw new Error("2D canvas context unavailable");
    }
    const inner = new WasmViewer(
      toWasmTopology(params.topology),
      params.cellLength,
      params.strutRadius,
      params.boundaryHalfExtent,
      width,
      height,
    );
    return new CpuRenderer(canvas, ctx, inner, width, height);
  }

  get needsRedraw(): boolean {
    return this.inner.needsRedraw;
  }
  orbit(dx: number, dy: number): void {
    this.inner.orbit(dx, dy);
  }
  pan(dx: number, dy: number): void {
    this.inner.pan(dx, dy);
  }
  dolly(delta: number): void {
    this.inner.dolly(delta);
  }
  reset(): void {
    this.inner.reset();
  }
  resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    if (w === this.width && h === this.height) {
      return;
    }
    this.width = w;
    this.height = h;
    this.canvas.width = w;
    this.canvas.height = h;
    this.buffer = new Uint8Array(4 * w * h);
    this.image = new ImageData(w, h);
    this.inner.resize(w, h);
  }
  setParams(p: LatticeParams): Result<void> {
    try {
      this.inner.setParams(
        toWasmTopology(p.topology),
        p.cellLength,
        p.strutRadius,
        p.boundaryHalfExtent,
      );
      return { ok: true, value: undefined };
    } catch (e) {
      return { ok: false, error: asError("invalid_params", e) };
    }
  }
  present(): Result<void> {
    if (!this.inner.needsRedraw) {
      return { ok: true, value: undefined };
    }
    try {
      this.inner.renderInto(this.buffer);
      this.image.data.set(this.buffer);
      this.ctx.putImageData(this.image, 0, 0);
      return { ok: true, value: undefined };
    } catch (e) {
      return { ok: false, error: asError("render_failed", e) };
    }
  }
  free(): void {
    this.inner.free();
  }
}

// --- Selection -----------------------------------------------------------------

/**
 * Builds a renderer, picking WebGPU → WebGL2 → CPU. Pass `forced` to demand a
 * specific backend (used by the dev-only toggle) — it does not fall through.
 * The module must be loaded first (`await initKernel()`).
 */
export async function createRenderer(
  params: LatticeParams,
  width: number,
  height: number,
  forced?: Backend,
): Promise<Renderer> {
  const wantGpu = (b: Backend): WasmBackend | null =>
    b === "webgpu" ? WasmBackend.WebGpu : b === "webgl" ? WasmBackend.WebGl : null;

  if (forced !== undefined) {
    const wb = wantGpu(forced);
    if (wb !== null) {
      const r = await tryGpu(wb, params, width, height);
      if (r === null) {
        throw new Error(`backend "${forced}" is unavailable`);
      }
      return r;
    }
    return CpuRenderer.create(params, width, height);
  }

  const webgpu = await tryGpu(WasmBackend.WebGpu, params, width, height);
  if (webgpu !== null) {
    return webgpu;
  }
  const webgl = await tryGpu(WasmBackend.WebGl, params, width, height);
  if (webgl !== null) {
    return webgl;
  }
  return CpuRenderer.create(params, width, height);
}
