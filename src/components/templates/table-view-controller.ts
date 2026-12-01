/**
 * <ui-table-view-controller> — UITableViewController: a view controller whose view is a UITableView.
 * <ui-collection-view-controller> — UICollectionViewController: the same for a UICollectionView.
 *
 *   class ProjectsController extends UITableViewController { … }   // or configure the instance:
 *   const vc = new UITableViewController({ style: 'insetGrouped' });
 *   vc.tableView.dataSource = …; vc.tableView.delegate = …;
 *
 * The table / collection view is created in viewDidLoad (UIKit's loadView) and fills the controller; it scrolls in the
 * controller's scroller so the navigation bar's large title and scroll-edge appearance follow it. The table
 * controller deselects the selected row each time it appears (clearsSelectionOnViewWillAppear, default true).
 */
import { define } from '../../foundation/view.js';
import { UIViewController } from './view-controller.js';
import { UITableView, type UITableViewStyle } from '../organisms/table-view.js';
import { UICollectionView, type UICollectionViewCompositionalLayout } from '../organisms/collection-view.js';

export class UITableViewController extends UIViewController {
  /** UITableViewController.tableView */
  tableView: UITableView;
  /** UITableViewController.clearsSelectionOnViewWillAppear (default true) */
  clearsSelectionOnViewWillAppear = true;

  constructor(init: { style?: UITableViewStyle } = {}) {
    super();
    this.tableView = new UITableView({ style: init.style ?? 'plain' });
    this.tableView.scrolls = false;
  }

  override viewDidLoad(): void {
    super.viewDidLoad();
    if (this.viewBackgroundColor === null) this.viewBackgroundColor = this.tableView.tableStyle === 'plain' ? 'systemBackground' : 'systemGroupedBackground';
    if (!this.tableView.isConnected) this.append(this.tableView);
  }

  override viewWillAppear(animated: boolean): void {
    super.viewWillAppear(animated);
    const selected = this.tableView.indexPathForSelectedRow;
    if (this.clearsSelectionOnViewWillAppear && selected) this.tableView.deselectRow(selected, { animated });
  }
}
define('ui-table-view-controller', UITableViewController);

export class UICollectionViewController extends UIViewController {
  /** UICollectionViewController.collectionView */
  collectionView: UICollectionView;
  /** UICollectionViewController.clearsSelectionOnViewWillAppear (default true) */
  clearsSelectionOnViewWillAppear = true;

  /** init(collectionViewLayout:) */
  constructor(init: { collectionViewLayout?: UICollectionViewCompositionalLayout | null } = {}) {
    super();
    this.collectionView = new UICollectionView({ collectionViewLayout: init.collectionViewLayout ?? null });
    this.collectionView.scrolls = false;
  }
  /** UICollectionViewController.collectionViewLayout */
  get collectionViewLayout(): UICollectionViewCompositionalLayout | null { return this.collectionView.collectionViewLayout; }

  override viewDidLoad(): void {
    super.viewDidLoad();
    const appearance = this.collectionView.listAppearance;
    if (this.viewBackgroundColor === null) this.viewBackgroundColor = appearance === 'plain' ? 'systemBackground' : 'systemGroupedBackground';
    if (!this.collectionView.isConnected) this.append(this.collectionView);
  }

  override viewWillAppear(animated: boolean): void {
    super.viewWillAppear(animated);
    if (this.clearsSelectionOnViewWillAppear) for (const ip of this.collectionView.indexPathsForSelectedItems) this.collectionView.deselectItem(ip, { animated });
  }
}
define('ui-collection-view-controller', UICollectionViewController);
