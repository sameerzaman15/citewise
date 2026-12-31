export function encodeVector(values: number[]): string {
  const floats = Float32Array.from(values)
  return Buffer.from(floats.buffer, floats.byteOffset, floats.byteLength).toString("base64")
}

export function decodeVector(value: string): number[] {
  const buf = Buffer.from(value, "base64")
  return Array.from(new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4))
}
