import { UIColor } from 'uikit-lit';

type ProjectColorName = 'red' | 'orange' | 'yellow' | 'green' | 'mint' | 'teal' | 'cyan' | 'blue' | 'indigo' | 'purple' | 'pink' | 'brown';

/**
 * The 12 project colours (§8.5), in Project Editor order. Stored by name and
 * resolved to a dynamic system colour, so dark mode and Increase Contrast come free.
 */
export class ProjectColor {
  static readonly red = new ProjectColor('red');
  static readonly orange = new ProjectColor('orange');
  static readonly yellow = new ProjectColor('yellow');
  static readonly green = new ProjectColor('green');
  static readonly mint = new ProjectColor('mint');
  static readonly teal = new ProjectColor('teal');
  static readonly cyan = new ProjectColor('cyan');
  static readonly blue = new ProjectColor('blue');
  static readonly indigo = new ProjectColor('indigo');
  static readonly purple = new ProjectColor('purple');
  static readonly pink = new ProjectColor('pink');
  static readonly brown = new ProjectColor('brown');
  static readonly allCases: readonly ProjectColor[] = [
    ProjectColor.red, ProjectColor.orange, ProjectColor.yellow, ProjectColor.green, ProjectColor.mint, ProjectColor.teal,
    ProjectColor.cyan, ProjectColor.blue, ProjectColor.indigo, ProjectColor.purple, ProjectColor.pink, ProjectColor.brown,
  ];

  private constructor(readonly rawValue: ProjectColorName) {}
  /** ProjectColor(rawValue:) */
  static fromRawValue(rawValue: string): ProjectColor | null { return ProjectColor.allCases.find((c) => c.rawValue === rawValue) ?? null; }
  toJSON() { return this.rawValue; }

  get uiColor(): UIColor {
    switch (this) {
      case ProjectColor.red: return UIColor.systemRed;
      case ProjectColor.orange: return UIColor.systemOrange;
      case ProjectColor.yellow: return UIColor.systemYellow;
      case ProjectColor.green: return UIColor.systemGreen;
      case ProjectColor.mint: return UIColor.systemMint;
      case ProjectColor.teal: return UIColor.systemTeal;
      case ProjectColor.cyan: return UIColor.systemCyan;
      case ProjectColor.blue: return UIColor.systemBlue;
      case ProjectColor.indigo: return UIColor.systemIndigo;
      case ProjectColor.purple: return UIColor.systemPurple;
      case ProjectColor.pink: return UIColor.systemPink;
      default: return UIColor.systemBrown;
    }
  }

  /** Accessibility label for the swatch ("Blue"). */
  get title(): string {
    return this.rawValue.slice(0, 1).toUpperCase() + this.rawValue.slice(1);
  }
}
