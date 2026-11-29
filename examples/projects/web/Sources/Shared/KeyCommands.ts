import { UIKeyCommand } from 'uikit-lit';

/** Key commands that need more than the plain initializer. */
export abstract class KeyCommands {
  /**
   * Esc for Cancel / Done (§6 row 25). The system claims Esc (for focus and text input) unless
   * the command asks for priority, so without it the command never fires while a text view or
   * a sheet is active.
   */
  static escape(options: { title: string; action: (command: UIKeyCommand) => void }): UIKeyCommand {
    const command = new UIKeyCommand({ title: options.title, action: options.action, input: UIKeyCommand.inputEscape });
    command.wantsPriorityOverSystemBehavior = true;
    return command;
  }
}
