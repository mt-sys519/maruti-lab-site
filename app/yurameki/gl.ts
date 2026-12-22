/* The few lines of WebGL that every drawing here has in common. */

export type Program = { use: () => void; at: (name: string) => WebGLUniformLocation | null; slot: (name: string) => number };

export const QUAD = `attribute vec2 a;varying vec2 p;void main(){p=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;

/* Asking the driver where something is stalls the page until it answers, so
 * each place is asked for once. */
export function buildProgram(gl: WebGLRenderingContext, vertex: string, fragment: string): Program {
  const program = gl.createProgram()!;
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  const places = new Map<string, WebGLUniformLocation | null>(), slots = new Map<string, number>();
  return {
    use: () => gl.useProgram(program),
    at: name => { if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name)); return places.get(name)!; },
    slot: name => { let slot = slots.get(name); if (slot === undefined) slots.set(name, slot = gl.getAttribLocation(program, name)); return slot; },
  };
}

/* Made on a unit that nothing is drawn from, or a new one would take the place
 * of whatever had just been put up to be drawn. */
export function makeTexture(gl: WebGLRenderingContext, filter: number) {
  const made = gl.createTexture()!;
  gl.activeTexture(gl.TEXTURE7);
  gl.bindTexture(gl.TEXTURE_2D, made);
  for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, filter);
  for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
  return made;
}

export function makeQuad(gl: WebGLRenderingContext) {
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  return (program: Program) => { gl.bindBuffer(gl.ARRAY_BUFFER, quad); const a = program.slot("a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
}
