/**
 * View-controller presentation: -[UIViewController presentViewController:animated:completion:] and
 * -[UIViewController dismissViewControllerAnimated:completion:].
 *
 * As in UIKit, the presented controller carries its presentation configuration: modalPresentationStyle,
 * sheetPresentationController (detents, grabber), popoverPresentationController (sourceView) and
 * isModalInPresentation. present() wraps it in the matching presented view (<ui-sheet> or <ui-popover>) inside the
 * presenter's window. Popovers adapt to sheets in compact width, as UIKit's do.
 */
import { closestComposed, isKind, type UIView } from '../../foundation/view.js';
import type { CGRect, CGSize } from '../../foundation/geometry.js';
import { springEasing, systemTransitions } from '../../foundation/timing.js';
import type { UIModalPresentationStyle } from '../organisms/sheet.js';
import type { UISheet } from '../organisms/sheet.js';
import type { UIPopover, UIPopoverArrowDirection } from '../organisms/popover.js';
import type { UIPresentedView } from '../organisms/presentation.js';
import '../organisms/sheet.js';
import '../organisms/popover.js';

/** UIModalPresentationStyle, including .popover. */
export type UIViewControllerPresentationStyle = UIModalPresentationStyle | 'popover';

/** UISheetPresentationController's configuration. Detents are identifiers: 'medium', 'large'. */
export class UISheetPresentationController {
  detents: string[] = ['large'];
  #selectedDetentIdentifier: string | null = null;
  /** selectedDetentIdentifier: while the sheet is up, setting it moves the sheet to that detent. */
  get selectedDetentIdentifier(): string | null { return this.#selectedDetentIdentifier; }
  set selectedDetentIdentifier(identifier: string | null) {
    this.#selectedDetentIdentifier = identifier;
    if (this.#sheet) this.#sheet.selectedDetentIdentifier = identifier;
  }
  /** @internal The presented sheet this configuration drives. */
  set presentedSheet(sheet: { selectedDetentIdentifier: string | null } | null) { this.#sheet = sheet; }
  #sheet: { selectedDetentIdentifier: string | null } | null = null;
  /** animateChanges(_:) — runs `changes`; the sheet animates to the new detent. */
  animateChanges(changes: () => void) { changes(); }
  prefersGrabberVisible = false;
  largestUndimmedDetentIdentifier: string | null = null;
  preferredCornerRadius: number | null = null;
  /**
   * prefersScrollingExpandsWhenScrolledToEdge: scrolling the sheet's content while it rests at a smaller detent expands
   * it to the next larger one first (true by default, as in UIKit).
   */
  prefersScrollingExpandsWhenScrolledToEdge = true;
}

/** UIPopoverPresentationController's configuration. */
export class UIPopoverPresentationController {
  /** sourceView, or a bar button item element (sourceItem). */
  sourceView: HTMLElement | null = null;
  /** sourceItem (iOS 16): a bar button item (or any element) to point at; the same anchor as sourceView here. */
  get sourceItem(): HTMLElement | null { return this.sourceView; }
  set sourceItem(item: HTMLElement | null) { this.sourceView = item; }
  /** sourceRect: the rectangle in sourceView's coordinates the arrow points at (default: the whole source view). */
  sourceRect: CGRect | null = null;
  permittedArrowDirections: UIPopoverArrowDirection = 'any';
  /** The popover width when the presented controller has no preferredContentSize.width. */
  preferredContentWidth = 320;
  /**
   * adaptiveSheetPresentationController: in compact width a popover presents as a sheet, configured here (detents,
   * prefersGrabberVisible, prefersScrollingExpandsWhenScrolledToEdge), as UIKit adapts it.
   */
  readonly adaptiveSheetPresentationController = new UISheetPresentationController();
}

/** What a presentable controller (UIViewController, UINavigationController) exposes. */
export interface UIPresentable extends HTMLElement {
  modalPresentationStyle: UIViewControllerPresentationStyle;
  readonly sheetPresentationController: UISheetPresentationController;
  readonly popoverPresentationController: UIPopoverPresentationController;
  isModalInPresentation: boolean;
  /** UIViewController.preferredContentSize: a popover's content size (0 = the system's default for that side). */
  preferredContentSize: CGSize;
}

interface Presentation { container: UIPresentedView; presenter: HTMLElement; presented: UIPresentable }
const byPresented = new WeakMap<HTMLElement, Presentation>();
const byPresenter = new WeakMap<HTMLElement, Presentation>();

/**
 * The controller that performs a presentation asked of `vc`: UIKit presents from the presentation context, the
 * outermost controller around `vc` in the same window or presentation (the root tab bar controller for a screen in
 * one of its tabs; the presented navigation controller for a screen in a sheet). So the root's
 * presentedViewController is the sheet a child presented, as in UIKit.
 */
export function presentationContext(vc: HTMLElement): HTMLElement {
  const isController = (el: Element) => isKind(el, 'viewController') || isKind(el, 'navigationController') || isKind(el, 'tabBarController') || isKind(el, 'splitViewController');
  let context = vc;
  for (let el: Element | null = vc; el; el = el.parentElement ?? (el.getRootNode() instanceof ShadowRoot ? (el.getRootNode() as ShadowRoot).host : null)) {
    if (el !== vc && (el.localName === 'ui-window' || el.localName === 'ui-sheet' || el.localName === 'ui-popover')) break;
    if (isController(el)) context = el as HTMLElement;
    if (byPresented.has(el as HTMLElement)) break;
  }
  return context;
}

/** The controller presented by `presenter` or its presentation context (UIViewController.presentedViewController). */
export function presentedController(presenter: HTMLElement): UIPresentable | null {
  return (byPresenter.get(presenter) ?? byPresenter.get(presentationContext(presenter)))?.presented ?? null;
}

/** The controller that presented `presented`, or the one whose presentation contains it (presentingViewController). */
/** UIAdaptivePresentationControllerDelegate (the dismissal methods). */
export interface UIAdaptivePresentationControllerDelegate {
  /** presentationControllerDidAttemptToDismiss(_:) — the user tried to dismiss while dismissal was blocked. */
  presentationControllerDidAttemptToDismiss?(presentationController: UIPresentationController): void;
  /** presentationControllerDidDismiss(_:) — the user dismissed the presentation (not dismiss(animated:)). */
  presentationControllerDidDismiss?(presentationController: UIPresentationController): void;
}

/** UIPresentationController: one per presented controller; set its delegate before or after presenting. */
export class UIPresentationController {
  delegate: UIAdaptivePresentationControllerDelegate | null = null;
  constructor(readonly presentedViewController: HTMLElement) {}
  /** The controller that presented it, while it is presented. */
  get presentingViewController(): UIView | null { return presentingController(this.presentedViewController); }
}

const presentationControllers = new WeakMap<HTMLElement, UIPresentationController>();
/** @internal The presentation controller of a presentable controller (created on first use). */
export function presentationControllerFor(vc: HTMLElement): UIPresentationController {
  let pc = presentationControllers.get(vc);
  if (!pc) { pc = new UIPresentationController(vc); presentationControllers.set(vc, pc); }
  return pc;
}

export function presentingController(presented: HTMLElement): UIView | null {
  const p = byPresented.get(presented) ?? containingPresentation(presented);
  return (p?.presenter as UIView | undefined) ?? null;
}

function containingPresentation(el: HTMLElement): Presentation | undefined {
  for (let n: HTMLElement | null = el; n; n = n.parentElement) {
    const p = byPresented.get(n);
    if (p) return p;
  }
  return undefined;
}

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

/** What present(_:animated:) takes: a view controller, or a controller that presents itself (UIAlertController). */
export type UIPresentableController = UIPresentable | UIPresentedView;

export async function presentController(asker: HTMLElement, vc: UIPresentableController, _animated = true): Promise<void> {
  const presenter = presentationContext(asker);
  const win = closestComposed(presenter, 'ui-window');
  if (!win) throw new Error('present(): the presenting controller is not in a <ui-window>');
  if (byPresenter.has(presenter)) throw new Error('present(): this controller is already presenting a view controller');
  // An alert controller is its own presented view: add it to the window and show it.
  if (!('sheetPresentationController' in vc)) {
    const p: Presentation = { container: vc, presenter, presented: vc as unknown as UIPresentable };
    byPresented.set(vc, p);
    byPresenter.set(presenter, p);
    vc.addEventListener('didDismiss', () => finish(p), { once: true });
    win.append(vc);
    await vc.updateComplete;
    await nextFrame();
    vc.present();
    return;
  }
  let container: UIPresentedView;
  // A popover adapts to a sheet in compact width, configured by its adaptiveSheetPresentationController.
  const compact = (presenter as HTMLElement & { traitCollection?: { horizontalSizeClass: string } }).traitCollection?.horizontalSizeClass === 'compact';
  const adaptsToSheet = vc.modalPresentationStyle === 'popover' && compact;
  if (vc.modalPresentationStyle === 'popover' && !adaptsToSheet) {
    const pop = document.createElement('ui-popover') as UIPopover;
    const cfg = vc.popoverPresentationController;
    pop.source = cfg.sourceView ?? asker;
    pop.sourceRect = cfg.sourceRect;
    pop.permittedArrowDirections = cfg.permittedArrowDirections;
    pop.preferredContentWidth = vc.preferredContentSize.width || cfg.preferredContentWidth;
    pop.preferredContentHeight = vc.preferredContentSize.height;
    container = pop;
  } else {
    const sheet = document.createElement('ui-sheet') as UISheet;
    const cfg = adaptsToSheet ? vc.popoverPresentationController.adaptiveSheetPresentationController : vc.sheetPresentationController;
    sheet.modalPresentationStyle = adaptsToSheet ? 'pageSheet' : vc.modalPresentationStyle as UIModalPresentationStyle;
    sheet.prefersScrollingExpandsWhenScrolledToEdge = cfg.prefersScrollingExpandsWhenScrolledToEdge;
    sheet.detents = [...cfg.detents];
    sheet.selectedDetentIdentifier = cfg.selectedDetentIdentifier;
    cfg.presentedSheet = sheet;
    sheet.addEventListener('didDismiss', () => { cfg.presentedSheet = null; }, { once: true });
    sheet.prefersGrabberVisible = cfg.prefersGrabberVisible;
    sheet.largestUndimmedDetentIdentifier = cfg.largestUndimmedDetentIdentifier;
    sheet.preferredCornerRadius = cfg.preferredCornerRadius;
    sheet.isModalInPresentation = vc.isModalInPresentation;
    sheet.presentingElement = presenter;
    container = sheet;
  }
  const p: Presentation = { container, presenter, presented: vc };
  byPresented.set(vc, p);
  byPresenter.set(presenter, p);
  // The presentation drives the presented controller's appearance callbacks (not its first render).
  (vc as Appearing).appearanceDrivenByPresentation = true;
  container.append(vc);
  // A dismissal from the sheet itself (swipe down, tap outside) tears the presentation down too.
  container.addEventListener('didDismiss', () => finish(p), { once: true });
  // The adaptive delegate hears blocked and completed interactive dismissals.
  const pc = presentationControllerFor(vc);
  container.addEventListener('didAttemptToDismiss', () => pc.delegate?.presentationControllerDidAttemptToDismiss?.(pc));
  container.addEventListener('didDismiss', () => { if (!dismissing.has(vc)) pc.delegate?.presentationControllerDidDismiss?.(pc); }, { once: true });
  win.append(container);
  await container.updateComplete;
  await nextFrame();
  (vc as Appearing).viewWillAppear?.(true);
  container.present();
  // viewDidAppear once the presentation transition has finished.
  await new Promise((r) => setTimeout(r, springEasing(systemTransitions.sheet).duration));
  if (byPresented.get(vc) === p) (vc as Appearing).viewDidAppear?.(true);
}

/** The appearance callbacks of a presented view or navigation controller. */
type Appearing = HTMLElement & { appearanceDrivenByPresentation?: boolean; viewWillAppear?(a: boolean): void; viewDidAppear?(a: boolean): void; viewWillDisappear?(a: boolean): void; viewDidDisappear?(a: boolean): void };

function finish(p: Presentation) {
  // viewWillDisappear ran when the dismissal began; viewDidDisappear once the sheet has gone.
  const presented = p.presented as Appearing;
  if (!dismissing.has(p.presented)) presented.viewWillDisappear?.(true);
  setTimeout(() => presented.viewDidDisappear?.(true), 350);
  byPresented.delete(p.presented);
  if (byPresenter.get(p.presenter) === p) byPresenter.delete(p.presenter);
  setTimeout(() => p.container.remove(), 350);
}

/**
 * Called on the presented controller (or anything inside it), dismisses that presentation. Called on a presenter,
 * dismisses what it presented, as UIKit does.
 */
/** Presented controllers being dismissed in code (dismiss(animated:)), whose delegates aren't told didDismiss. */
const dismissing = new WeakSet<HTMLElement>();

export async function dismissController(vc: HTMLElement, _animated = true): Promise<void> {
  const p = byPresenter.get(vc) ?? byPresented.get(vc) ?? byPresenter.get(presentationContext(vc)) ?? containingPresentation(vc);
  if (!p) return;
  dismissing.add(p.presented);
  (p.presented as Appearing).viewWillDisappear?.(true);
  p.container.dismiss();
  await new Promise((r) => setTimeout(r, 350));
}

/** Keep a presented sheet's modality in step with the controller (isModalInPresentation changes while dirty). */
export function syncModality(vc: UIPresentable) {
  const p = byPresented.get(vc);
  if (p && 'isModalInPresentation' in p.container) (p.container as UISheet).isModalInPresentation = vc.isModalInPresentation;
}
