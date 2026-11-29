/**
 * UIKeyCommand (UIKeyCommand.h): a hardware-keyboard shortcut. Views and view controllers expose them through
 * `keyCommands`; the key window routes key presses up the responder chain, and holding ⌘ shows the commands that
 * have a discoverabilityTitle (the iPadOS shortcuts HUD).
 *
 *   override get keyCommands() {
 *     return [new UIKeyCommand({ title: 'New Issue', input: 'n', modifierFlags: ['command'], action: () => this.newIssue() })];
 *   }
 */
export type UIKeyModifierFlag = 'command' | 'shift' | 'alternate' | 'control';

export class UIKeyCommand {
  /** UIKeyCommand.inputEscape, inputUpArrow, … */
  static readonly inputEscape = 'Escape';
  static readonly inputUpArrow = 'ArrowUp';
  static readonly inputDownArrow = 'ArrowDown';
  static readonly inputLeftArrow = 'ArrowLeft';
  static readonly inputRightArrow = 'ArrowRight';
  static readonly inputDelete = 'Backspace';

  title: string;
  input: string;
  modifierFlags: UIKeyModifierFlag[];
  /** Shown in the shortcuts HUD; defaults to the title. Empty hides the command from the HUD. */
  discoverabilityTitle: string;
  action: (command: UIKeyCommand) => void;
  /** UIMenuElement.Attributes .disabled */
  isEnabled: boolean;
  /** wantsPriorityOverSystemBehavior: take arrow keys etc. even inside text inputs. */
  wantsPriorityOverSystemBehavior: boolean;

  constructor(init: { title?: string; input: string; modifierFlags?: UIKeyModifierFlag[]; discoverabilityTitle?: string; action: (command: UIKeyCommand) => void; isEnabled?: boolean; wantsPriorityOverSystemBehavior?: boolean }) {
    this.title = init.title ?? '';
    this.input = init.input;
    this.modifierFlags = init.modifierFlags ?? [];
    this.discoverabilityTitle = init.discoverabilityTitle ?? this.title;
    this.action = init.action;
    this.isEnabled = init.isEnabled ?? true;
    this.wantsPriorityOverSystemBehavior = init.wantsPriorityOverSystemBehavior ?? false;
  }

  /** Does this keyboard event trigger the command? */
  matches(e: KeyboardEvent): boolean {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const raw = UIKeyCommand.domKey(this.input);
    const input = raw.length === 1 ? raw.toLowerCase() : raw;
    const has = (f: UIKeyModifierFlag) => this.modifierFlags.includes(f);
    return key === input && e.metaKey === has('command') && e.shiftKey === has('shift') && e.altKey === has('alternate') && e.ctrlKey === has('control');
  }

  /** "⌥⌘↑" — the shortcut as shown in menus and the HUD. */
  get shortcutDisplay(): string {
    const order: [UIKeyModifierFlag, string][] = [['control', '⌃'], ['alternate', '⌥'], ['shift', '⇧'], ['command', '⌘']];
    const glyph: Record<string, string> = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'esc', Backspace: '⌫', Enter: '↩', ' ': 'Space' };
    return order.filter(([f]) => this.modifierFlags.includes(f)).map(([, g]) => g).join('') + (glyph[UIKeyCommand.domKey(this.input)] ?? this.input.toUpperCase());
  }

  /**
   * The KeyboardEvent.key for an input as UIKit spells it: "\r" is Return (UIKeyCommand(input: "\r", modifierFlags:
   * .command) is ⌘↩) and "\u{8}" is Delete (⌘⌫), as in UIKit key commands.
   */
  private static domKey(input: string): string {
    if (input === '\r') return 'Enter';
    if (input === '\u{8}') return 'Backspace';
    return input;
  }
}
