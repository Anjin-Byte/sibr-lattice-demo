// The parameter panel: reads the topology dropdown and numeric sliders, and
// notifies a listener whenever any of them change. Owns no kernel state — it
// only produces `LatticeParams` and fires callbacks; main.ts decides what to
// do with them. This is the DOM-owning half of the shell/kernel split (TS
// owns the DOM; the kernel just computes pixels).

import type { LatticeParams, Topology } from "./kernel-adapter.js";

function requireInput(id: string): HTMLInputElement {
  const el = document.getElementById(id);
  if (!(el instanceof HTMLInputElement)) {
    throw new Error(`expected <input> #${id}`);
  }
  return el;
}

function requireSelect(id: string): HTMLSelectElement {
  const el = document.getElementById(id);
  if (!(el instanceof HTMLSelectElement)) {
    throw new Error(`expected <select> #${id}`);
  }
  return el;
}

const TOPOLOGIES: ReadonlySet<string> = new Set<Topology>([
  "cubic",
  "kelvin",
  "bccxy",
]);

function parseTopology(value: string): Topology {
  if (TOPOLOGIES.has(value)) {
    return value as Topology;
  }
  throw new Error(`unknown topology "${value}"`);
}

export class Controls {
  private readonly topology: HTMLSelectElement;
  private readonly cellLength: HTMLInputElement;
  private readonly strutRadius: HTMLInputElement;
  private readonly boundaryHalfExtent: HTMLInputElement;

  constructor(
    onChange: (params: LatticeParams) => void,
    onReset: () => void,
  ) {
    this.topology = requireSelect("topology");
    this.cellLength = requireInput("cell-length");
    this.strutRadius = requireInput("strut-radius");
    this.boundaryHalfExtent = requireInput("boundary-half-extent");

    const inputs: readonly HTMLElement[] = [
      this.topology,
      this.cellLength,
      this.strutRadius,
      this.boundaryHalfExtent,
    ];
    for (const el of inputs) {
      el.addEventListener("change", () => onChange(this.current()));
    }

    const resetButton = document.getElementById("reset");
    resetButton?.addEventListener("click", () => onReset());
  }

  /** The current parameter values as typed by the user. */
  current(): LatticeParams {
    return {
      topology: parseTopology(this.topology.value),
      cellLength: Number(this.cellLength.value),
      strutRadius: Number(this.strutRadius.value),
      boundaryHalfExtent: Number(this.boundaryHalfExtent.value),
    };
  }
}
