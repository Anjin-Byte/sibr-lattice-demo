/* tslint:disable */
/* eslint-disable */

/**
 * A GPU-backed viewer bound to one canvas.
 */
export class GpuViewer {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Builds a GPU viewer on `canvas`, requesting `backend`. Async: the adapter
     * and device requests are browser futures.
     *
     * # Errors
     *
     * Throws (rejects the Promise) if the backend is unavailable, the surface or
     * device cannot be created, or the lattice params are invalid.
     */
    static create(canvas: HTMLCanvasElement, backend: WasmBackend, topology: WasmTopology, cell_length: number, strut_radius: number, boundary_half_extent: number, width: number, height: number): Promise<GpuViewer>;
    /**
     * Dollies the camera in/out (e.g. a wheel tick).
     */
    dolly(delta: number): void;
    /**
     * Orbits the camera by a screen-space delta.
     */
    orbit(dx: number, dy: number): void;
    /**
     * Pans the look-at target by a screen-space delta.
     */
    pan(dx: number, dy: number): void;
    /**
     * Renders one frame straight to the canvas. Synchronous.
     *
     * # Errors
     *
     * Throws if the camera is degenerate or the surface frame cannot be acquired.
     */
    render(): void;
    /**
     * Resets the camera pose to its home.
     */
    reset(): void;
    /**
     * Resizes the frame (clamped to `>= 1`). Reconfigures the surface.
     */
    resize(width: number, height: number): void;
    /**
     * Rebuilds the lattice for new params; camera pose is preserved. A boundary
     * resize recompiles the shader (the boundary is baked into `sd_body`); a
     * topology/cell/strut change is a cheap uniform update.
     *
     * # Errors
     *
     * Throws if the new params are invalid; the viewer keeps its prior lattice.
     */
    setParams(topology: WasmTopology, cell_length: number, strut_radius: number, boundary_half_extent: number): void;
    /**
     * The backend that actually bound (`"webgpu"` / `"webgl"`).
     */
    readonly backend: string;
    /**
     * True iff state has changed since the last successful render.
     */
    readonly needsRedraw: boolean;
}

/**
 * Which browser GPU backend to request. The TS shell tries `WebGpu` first, then
 * `WebGl`, then falls back to the CPU viewer.
 */
export enum WasmBackend {
    /**
     * Native browser WebGPU.
     */
    WebGpu = 0,
    /**
     * WebGL2 fallback.
     */
    WebGl = 1,
}

/**
 * JS-facing mirror of [`Topology`] — a fieldless enum, the one shape
 * `#[wasm_bindgen]` can export directly.
 */
export enum WasmTopology {
    /**
     * Three axis-centered struts per cell.
     */
    Cubic = 0,
    /**
     * Truncated-octahedron skeleton: 36 struts per cell.
     */
    Kelvin = 1,
    /**
     * Vertex-octahedron skeleton: 16 struts per cell.
     */
    BccXy = 2,
}

/**
 * The browser-facing viewer handle. One instance per canvas.
 */
export class WasmViewer {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Dollies the camera in/out (e.g. a wheel tick).
     */
    dolly(delta: number): void;
    /**
     * Constructs a viewer for the given lattice parameters and frame size.
     *
     * # Errors
     *
     * Throws (as a JS `Error`) if the parameters are invalid — e.g. a
     * non-positive strut radius, or a strut radius too large for the cell.
     */
    constructor(topology: WasmTopology, cell_length: number, strut_radius: number, boundary_half_extent: number, width: number, height: number);
    /**
     * Orbits the camera by a screen-space delta.
     */
    orbit(dx: number, dy: number): void;
    /**
     * Pans the look-at target by a screen-space delta.
     */
    pan(dx: number, dy: number): void;
    /**
     * Renders the current lattice into the caller-owned `rgba8` buffer
     * (length `4 * width * height`). One call per frame — the coarse-grained
     * data-plane call the boundary-cost discipline calls for.
     *
     * # Errors
     *
     * Throws if `buf`'s length doesn't match the frame size, or if the
     * camera is degenerate (e.g. the eye ended up inside the solid).
     */
    renderInto(buf: Uint8Array): void;
    /**
     * Resets the camera pose to its home.
     */
    reset(): void;
    /**
     * Resizes the frame (clamped to `>= 1`).
     */
    resize(width: number, height: number): void;
    /**
     * Rebuilds the lattice for new parameters. Camera pose is untouched.
     *
     * # Errors
     *
     * Throws if the new parameters are invalid; the viewer keeps its prior,
     * valid lattice in that case.
     */
    setParams(topology: WasmTopology, cell_length: number, strut_radius: number, boundary_half_extent: number): void;
    /**
     * True iff state has changed since the last successful render.
     */
    readonly needsRedraw: boolean;
}

/**
 * Runs once when the wasm module is instantiated: routes Rust panics to the
 * browser console instead of an opaque "unreachable" trap.
 */
export function init_panic_hook(): void;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_gpuviewer_free: (a: number, b: number) => void;
    readonly __wbg_wasmviewer_free: (a: number, b: number) => void;
    readonly gpuviewer_backend: (a: number, b: number) => void;
    readonly gpuviewer_create: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => number;
    readonly gpuviewer_dolly: (a: number, b: number) => void;
    readonly gpuviewer_needsRedraw: (a: number) => number;
    readonly gpuviewer_orbit: (a: number, b: number, c: number) => void;
    readonly gpuviewer_pan: (a: number, b: number, c: number) => void;
    readonly gpuviewer_render: (a: number, b: number) => void;
    readonly gpuviewer_reset: (a: number) => void;
    readonly gpuviewer_resize: (a: number, b: number, c: number) => void;
    readonly gpuviewer_setParams: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
    readonly init_panic_hook: () => void;
    readonly wasmviewer_dolly: (a: number, b: number) => void;
    readonly wasmviewer_needsRedraw: (a: number) => number;
    readonly wasmviewer_new: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => void;
    readonly wasmviewer_orbit: (a: number, b: number, c: number) => void;
    readonly wasmviewer_pan: (a: number, b: number, c: number) => void;
    readonly wasmviewer_renderInto: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly wasmviewer_reset: (a: number) => void;
    readonly wasmviewer_resize: (a: number, b: number, c: number) => void;
    readonly wasmviewer_setParams: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
    readonly __wasm_bindgen_func_elem_2095: (a: number, b: number) => void;
    readonly __wasm_bindgen_func_elem_10185: (a: number, b: number, c: number, d: number) => void;
    readonly __wasm_bindgen_func_elem_2111: (a: number, b: number, c: number) => void;
    readonly __wbindgen_export: (a: number, b: number) => number;
    readonly __wbindgen_export2: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_export3: (a: number) => void;
    readonly __wbindgen_export4: (a: number, b: number, c: number) => void;
    readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
