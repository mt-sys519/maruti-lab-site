declare module "gifenc" {
  type FrameOptions = { palette?: number[][]; delay?: number; transparent?: boolean; transparentIndex?: number; dispose?: number; repeat?: number };
  export function GIFEncoder(options?: { initialCapacity?: number }): { writeFrame(index: Uint8Array, width: number, height: number, options?: FrameOptions): void; finish(): void; bytes(): Uint8Array };
  export function quantize(rgba: Uint8Array | Uint8ClampedArray, colours: number, options?: { format?: "rgb565" | "rgb444" | "rgba4444" }): number[][];
}
