import UIKit

/// Key commands that need more than the plain initializer.
enum KeyCommands {
    /// Esc for Cancel / Done (§6 row 25). The system claims Esc (for focus and text input) unless
    /// the command asks for priority, so without it the command never fires while a text view or
    /// a sheet is active.
    static func escape(title: String, action: Selector) -> UIKeyCommand {
        let command = UIKeyCommand(title: title, action: action, input: UIKeyCommand.inputEscape)
        command.wantsPriorityOverSystemBehavior = true
        return command
    }
}
