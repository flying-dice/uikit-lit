import { NSLayoutConstraint, UICollectionViewListCell, UIDatePicker, define } from 'uikit-lit';

/**
 * A list cell holding an inline `UIDatePicker` (`.inline`, `.date`): the row the Due Date
 * switch inserts in the Issue Editor (§4.11, the Reminders pattern).
 */
export class DatePickerCell extends UICollectionViewListCell {
  readonly datePicker = new UIDatePicker();

  constructor() {
    super();
    this.datePicker.datePickerMode = 'date';
    this.datePicker.preferredDatePickerStyle = 'inline';
    this.datePicker.translatesAutoresizingMaskIntoConstraints = false;
    this.contentView.addSubview(this.datePicker);
    const margins = this.contentView.layoutMarginsGuide;
    NSLayoutConstraint.activate([
      this.datePicker.leadingAnchor.constraint({ equalTo: margins.leadingAnchor }),
      this.datePicker.trailingAnchor.constraint({ equalTo: margins.trailingAnchor }),
      this.datePicker.topAnchor.constraint({ equalTo: this.contentView.topAnchor }),
      this.datePicker.bottomAnchor.constraint({ equalTo: this.contentView.bottomAnchor }),
    ]);
  }
}
define('projects-date-picker-cell', DatePickerCell);
