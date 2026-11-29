/**
 * A small prioritised linear-constraint solver for Auto Layout (the Cassowary problem): required constraints are
 * hard; optional ones are satisfied as far as possible, higher priorities first (lexicographically, one linear
 * program per priority level, solved with a dense two-phase simplex). Layout systems are tiny (a cell's handful of
 * views), so the solve runs from scratch on every layout pass.
 */
export type LinearRelation = 'eq' | 'le' | 'ge';

/** sum(coefficient × variable) + constant  (relation)  0 */
export interface LinearConstraint {
  terms: Map<number, number>;
  constant: number;
  relation: LinearRelation;
  /** 1000 is required. */
  priority: number;
}

const EPS = 1e-9;
/** Layout variables may be negative: they are shifted by OFFSET so the simplex can keep every variable ≥ 0. */
const OFFSET = 1e5;

export class LinearSolver {
  #count = 0;
  #constraints: LinearConstraint[] = [];

  addVariable(): number { return this.#count++; }
  add(constraint: LinearConstraint) { this.#constraints.push(constraint); }

  /**
   * The variable values. Required constraints that can't be satisfied together are relaxed to priority 999 and the
   * conflict is reported, as UIKit logs "Unable to simultaneously satisfy constraints".
   */
  solve(): Float64Array {
    let constraints = this.#constraints;
    let result = this.#solve(constraints);
    if (!result) {
      console.warn('[uikit-lit] Unable to simultaneously satisfy constraints; breaking required constraints at priority 999.');
      constraints = constraints.map((c) => (c.priority >= 1000 ? { ...c, priority: 999 } : c));
      result = this.#solve(constraints) ?? new Float64Array(this.#count);
    }
    return result;
  }

  #solve(constraints: LinearConstraint[]): Float64Array | null {
    const n = this.#count;
    // Rows over columns [0, n) = shifted layout variables, then one or two error columns per optional constraint.
    type Row = { a: Map<number, number>; rel: LinearRelation; b: number };
    const rows: Row[] = [];
    const levels = new Map<number, number[]>(); // priority → error columns
    let cols = n;
    for (const c of constraints) {
      // terms·(x' − OFFSET) + constant REL 0  →  terms·x' REL OFFSET·Σterms − constant
      const a = new Map(c.terms);
      let shift = 0;
      for (const v of c.terms.values()) shift += v;
      const b = OFFSET * shift - c.constant;
      if (c.priority >= 1000) { rows.push({ a, rel: c.relation, b }); continue; }
      const errs = levels.get(c.priority) ?? [];
      if (c.relation === 'eq') {
        const plus = cols++, minus = cols++;
        a.set(plus, -1); a.set(minus, 1);
        errs.push(plus, minus);
      } else {
        const e = cols++;
        a.set(e, c.relation === 'ge' ? 1 : -1);
        errs.push(e);
      }
      levels.set(c.priority, errs);
      rows.push({ a, rel: c.relation, b });
    }
    // Keep layout variables within the shifted range.
    for (let v = 0; v < n; v++) rows.push({ a: new Map([[v, 1]]), rel: 'le', b: 2 * OFFSET });

    const order = [...levels.keys()].sort((x, y) => y - x);
    let x: Float64Array | null = simplex(rows, cols, new Map());
    if (!x) return null;
    for (const p of order) {
      const errs = levels.get(p)!;
      const objective = new Map(errs.map((e) => [e, 1]));
      const sol = simplex(rows, cols, objective);
      if (!sol) return null;
      x = sol;
      let best = 0;
      for (const e of errs) best += sol[e];
      // Fix this level's achievement before optimising lower priorities.
      rows.push({ a: new Map(errs.map((e) => [e, 1])), rel: 'le', b: best + 1e-8 });
    }
    const out = new Float64Array(n);
    for (let v = 0; v < n; v++) out[v] = x[v] - OFFSET;
    return out;
  }
}

/**
 * Minimise objective·x subject to rows, x ≥ 0 (dense two-phase simplex, Bland's rule). Returns null if infeasible.
 */
function simplex(rows: { a: Map<number, number>; rel: LinearRelation; b: number }[], nCols: number, objective: Map<number, number>): Float64Array | null {
  const m = rows.length;
  // Column layout: [structural nCols][slack / surplus per inequality][artificial per row that needs one][rhs]
  let slackCount = 0, artCount = 0;
  const norm = rows.map((r) => {
    let { b } = r; let rel = r.rel; let sign = 1;
    if (b < 0) { b = -b; sign = -1; rel = rel === 'le' ? 'ge' : rel === 'ge' ? 'le' : 'eq'; }
    const slack = rel === 'eq' ? -1 : slackCount++;
    const art = rel === 'le' ? -1 : artCount++;
    return { a: r.a, sign, b, rel, slack, art };
  });
  const sBase = nCols, aBase = nCols + slackCount, width = nCols + slackCount + artCount;
  const T: Float64Array[] = [];
  const basis = new Int32Array(m);
  norm.forEach((r, i) => {
    const row = new Float64Array(width + 1);
    for (const [j, v] of r.a) row[j] = v * r.sign;
    if (r.rel === 'le') { row[sBase + r.slack] = 1; basis[i] = sBase + r.slack; }
    else {
      if (r.rel === 'ge') row[sBase + r.slack] = -1;
      row[aBase + r.art] = 1; basis[i] = aBase + r.art;
    }
    row[width] = r.b;
    T.push(row);
  });

  const pivot = (pr: number, pc: number) => {
    const prow = T[pr];
    const pv = prow[pc];
    for (let j = 0; j <= width; j++) prow[j] /= pv;
    for (let i = 0; i < m; i++) {
      if (i === pr) continue;
      const f = T[i][pc];
      if (Math.abs(f) < EPS) continue;
      const row = T[i];
      for (let j = 0; j <= width; j++) row[j] -= f * prow[j];
    }
    basis[pr] = pc;
  };

  /** Minimise cost·x over the current tableau; columns ≥ limit may not enter. */
  const run = (cost: Float64Array, limit: number): boolean => {
    for (let iter = 0; iter < 5000; iter++) {
      // Reduced costs: c_j − c_B · column_j
      let enter = -1;
      for (let j = 0; j < limit; j++) {
        let r = cost[j];
        for (let i = 0; i < m; i++) r -= cost[basis[i]] * T[i][j];
        if (r < -1e-9) { enter = j; break; } // Bland: first improving column
      }
      if (enter < 0) return true;
      let leave = -1, best = Infinity;
      for (let i = 0; i < m; i++) {
        const v = T[i][enter];
        if (v > EPS) {
          const ratio = T[i][width] / v;
          if (ratio < best - 1e-12 || (Math.abs(ratio - best) <= 1e-12 && basis[i] < basis[leave])) { best = ratio; leave = i; }
        }
      }
      if (leave < 0) return false; // unbounded (can't happen with the range rows)
      pivot(leave, enter);
    }
    return true;
  };

  // Phase 1: drive artificials to zero.
  if (artCount) {
    const c1 = new Float64Array(width);
    for (let k = 0; k < artCount; k++) c1[aBase + k] = 1;
    run(c1, width);
    let infeasibility = 0;
    for (let i = 0; i < m; i++) if (basis[i] >= aBase) infeasibility += T[i][width];
    if (infeasibility > 1e-6) return null;
    // Pivot remaining (zero-valued) artificials out of the basis where possible.
    for (let i = 0; i < m; i++) {
      if (basis[i] < aBase) continue;
      for (let j = 0; j < aBase; j++) if (Math.abs(T[i][j]) > EPS) { pivot(i, j); break; }
    }
  }
  // Phase 2: the objective, with artificials barred from entering.
  const c2 = new Float64Array(width);
  for (const [j, v] of objective) c2[j] = v;
  run(c2, aBase);
  const x = new Float64Array(nCols);
  for (let i = 0; i < m; i++) if (basis[i] < nCols) x[basis[i]] = T[i][width];
  return x;
}
