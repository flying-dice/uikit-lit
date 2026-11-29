import UIKit

/// A list cell holding an inline `UIDatePicker` (`.inline`, `.date`): the row the Due Date
/// switch inserts in the Issue Editor (§4.11, the Reminders pattern).
final class DatePickerCell: UICollectionViewListCell {
    let datePicker = UIDatePicker()

    override init(frame: CGRect) {
        super.init(frame: frame)
        datePicker.datePickerMode = .date
        datePicker.preferredDatePickerStyle = .inline
        datePicker.translatesAutoresizingMaskIntoConstraints = false
        contentView.addSubview(datePicker)
        let margins = contentView.layoutMarginsGuide
        NSLayoutConstraint.activate([
            datePicker.leadingAnchor.constraint(equalTo: margins.leadingAnchor),
            datePicker.trailingAnchor.constraint(equalTo: margins.trailingAnchor),
            datePicker.topAnchor.constraint(equalTo: contentView.topAnchor),
            datePicker.bottomAnchor.constraint(equalTo: contentView.bottomAnchor),
        ])
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }
}
