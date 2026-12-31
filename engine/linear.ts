/** Solves A·x = b by Gaussian elimination with partial pivoting. Changes A and b. */
export function solveLinear(A: number[][], b: number[]): number[] {
  const n = b.length;
  for (let col = 0; col < n; col++) {
    let best = col;
    for (let row = col + 1; row < n; row++) if (Math.abs(A[row][col]) > Math.abs(A[best][col])) best = row;
    if (Math.abs(A[best][col]) < 1e-18) throw new Error('The circuit has no single solution (two voltage sources in parallel?)');
    [A[col], A[best]] = [A[best], A[col]];
    [b[col], b[best]] = [b[best], b[col]];
    for (let row = col + 1; row < n; row++) {
      const f = A[row][col] / A[col][col];
      if (f === 0) continue;
      for (let k = col; k < n; k++) A[row][k] -= f * A[col][k];
      b[row] -= f * b[col];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let row = n - 1; row >= 0; row--) {
    let sum = b[row];
    for (let k = row + 1; k < n; k++) sum -= A[row][k] * x[k];
    x[row] = sum / A[row][row];
  }
  return x;
}
