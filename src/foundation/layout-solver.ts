/**
 * The constraint solver behind Auto Layout: Cassowary, via kiwi.js (the same algorithm UIKit's Auto Layout is built
 * on). Required constraints are hard; optional ones are weighted by priority so a higher priority wins over any number
 * of lower ones in practice. A required constraint that conflicts with the others is broken at priority 999 and
 * reported, as UIKit logs "Unable to simultaneously satisfy constraints".
 */
import * as kiwi from 'kiwi.js';

export type LinearRelation = 'eq' | 'le' | 'ge';

/** sum(coefficient × variable) + constant  (relation)  0 */
export interface LinearConstraint {
  terms: Map<number, number>;
  constant: number;
  relation: LinearRelation;
  /** 1000 is required. */
  priority: number;
}

/**
 * UILayoutPriority → Cassowary strength. Exponential, so 750 outweighs 251 by four orders of magnitude, and capped
 * below required (999 ≈ 7.8e8 < kiwi's required ≈ 1e9).
 */
export function strengthFor(priority: number): number {
  if (priority >= 1000) return kiwi.Strength.required;
  return Math.pow(10, (Math.max(0, priority) * 8.9) / 1000);
}

const operators: Record<LinearRelation, kiwi.Operator> = { eq: kiwi.Operator.Eq, le: kiwi.Operator.Le, ge: kiwi.Operator.Ge };

export class LinearSolver {
  #variables: kiwi.Variable[] = [];
  #constraints: LinearConstraint[] = [];

  addVariable(): number { this.#variables.push(new kiwi.Variable()); return this.#variables.length - 1; }
  add(constraint: LinearConstraint) { this.#constraints.push(constraint); }

  /** The variable values, in the order they were added. */
  solve(): Float64Array {
    const solver = new kiwi.Solver();
    let conflicted = false;
    for (const c of this.#constraints) {
      const args: (number | [number, kiwi.Variable])[] = [...c.terms].map(([v, coefficient]) => [coefficient, this.#variables[v]]);
      args.push(c.constant);
      const expression = new kiwi.Expression(...args);
      try {
        solver.addConstraint(new kiwi.Constraint(expression, operators[c.relation], 0, strengthFor(c.priority)));
      } catch {
        if (c.priority < 1000) continue;
        conflicted = true;
        solver.addConstraint(new kiwi.Constraint(expression, operators[c.relation], 0, strengthFor(999)));
      }
    }
    if (conflicted) console.warn('[uikit-lit] Unable to simultaneously satisfy constraints; breaking required constraints at priority 999.');
    solver.updateVariables();
    return Float64Array.from(this.#variables, (v) => v.value());
  }
}
