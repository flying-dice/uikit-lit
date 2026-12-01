/**
 * UIPickerView's data model (UIPickerView.h): the dataSource / delegate protocols, per-component selection and the wheel
 * geometry, without the DOM so it can be tested directly.
 *
 *   picker.dataSource = { numberOfComponents: () => 2, numberOfRowsInComponent: (c) => rows[c].length };
 *   picker.delegate = { titleForRow: (row, c) => rows[c][row], didSelectRow: (row, c) => {} };
 */
export interface UIPickerViewDataSource {
  numberOfComponents(): number;
  numberOfRowsInComponent(component: number): number;
}
export interface UIPickerViewDelegate {
  /** Row title (a plain string, as pickerView(_:titleForRow:forComponent:)). */
  titleForRow?(row: number, component: number): string | null;
  /** Row height (pickerView(_:rowHeightForComponent:)); default 32 pt. */
  rowHeightForComponent?(component: number): number;
  /** Component width (pickerView(_:widthForComponent:)); default: the picker's width shared equally. */
  widthForComponent?(component: number): number;
  didSelectRow?(row: number, component: number): void;
}

/** UIPickerView's default metrics (iOS 18): 216 pt tall, 32 pt rows. */
export const pickerMetrics = { height: 216, rowHeight: 32 } as const;

/** The row a wheel scrolled to `offset` points rests on (the row whose centre is nearest the selection band), clamped. */
export function pickerRowForOffset(offset: number, rowHeight: number, rowCount: number): number {
  if (rowCount <= 0) return 0;
  return Math.min(rowCount - 1, Math.max(0, Math.round(offset / rowHeight)));
}

/** The scroll offset that centres `row` in the selection band. */
export function pickerOffsetForRow(row: number, rowHeight: number): number { return row * rowHeight; }

/**
 * The wheel's cylinder as UIKit draws it (measured from the probe's picker-view fixtures, iPhone, iOS 18.2): for a row `distance`
 * rows from the selection (negative above), its centre sits `y` pt from the band centre (rows crowd together away from it),
 * its glyphs are squashed to `scale` vertically and `scaleX` horizontally, and its label colour is `opacity` of the label colour.
 * `dy` is the offset from the row's flat position (distance x row height) that produces `y`.
 */
const WHEEL_KEYS = {
  y: [0, 31.4, 58.4, 76, 88, 94],
  scale: [1, 0.84, 0.66, 0.45, 0.3, 0.2],
  scaleX: [1, 0.9, 0.89, 0.84, 0.8, 0.76],
  opacity: [0.76, 0.35, 0.33, 0.19, 0.14, 0],
} as const;
export function wheelRowStyle(distance: number, rowHeight: number = pickerMetrics.rowHeight): { scale: number; scaleX: number; opacity: number; dy: number } {
  const d = Math.min(Math.abs(distance), 5);
  const i = Math.min(4, Math.floor(d)), f = d - i;
  const at = (k: readonly number[]) => k[i] + (k[i + 1] - k[i]) * f;
  const y = Math.sign(distance) * at(WHEEL_KEYS.y);
  return { scale: at(WHEEL_KEYS.scale), scaleX: at(WHEEL_KEYS.scaleX), opacity: at(WHEEL_KEYS.opacity), dy: y - distance * rowHeight };
}

export class UIPickerViewModel {
  dataSource: UIPickerViewDataSource | null = null;
  delegate: UIPickerViewDelegate | null = null;
  #selected: number[] = [];

  get numberOfComponents(): number { return this.dataSource?.numberOfComponents() ?? 0; }
  numberOfRows(inComponent: number): number { return this.dataSource?.numberOfRowsInComponent(inComponent) ?? 0; }
  rowSize(forComponent: number): number { return this.delegate?.rowHeightForComponent?.(forComponent) ?? pickerMetrics.rowHeight; }
  titleForRow(row: number, forComponent: number): string { return this.delegate?.titleForRow?.(row, forComponent) ?? ''; }

  /** selectedRow(inComponent:): -1 when the component has no rows. */
  selectedRow(inComponent: number): number {
    if (this.numberOfRows(inComponent) === 0) return -1;
    return this.#selected[inComponent] ?? 0;
  }

  /** selectRow(_:inComponent:animated:): clamps to the component's rows; programmatic selection does not call the delegate. */
  selectRow(row: number, inComponent: number) {
    const count = this.numberOfRows(inComponent);
    if (count === 0) return;
    this.#selected[inComponent] = Math.min(count - 1, Math.max(0, row));
  }

  /** The user's wheel settled on `row`: record it and call pickerView(_:didSelectRow:inComponent:) when it changed. */
  userSelected(row: number, inComponent: number): boolean {
    const before = this.selectedRow(inComponent);
    this.selectRow(row, inComponent);
    const after = this.selectedRow(inComponent);
    if (after === before) return false;
    this.delegate?.didSelectRow?.(after, inComponent);
    return true;
  }

  /** reloadAllComponents(): selections beyond the new row counts are clamped; shrunken components fall back to their last row. */
  reloadAllComponents() {
    this.#selected.length = this.numberOfComponents;
    for (let c = 0; c < this.numberOfComponents; c++) this.selectRow(this.#selected[c] ?? 0, c);
  }
  /** reloadComponent(_:): a component's rows changed; selection is clamped but kept. */
  reloadComponent(component: number) { this.selectRow(this.#selected[component] ?? 0, component); }
}
