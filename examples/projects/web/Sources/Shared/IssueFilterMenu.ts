import { UIAction, UIBarButtonItem, UIDeferredMenuElement, UIMenu } from 'uikit-lit';
import { IssueFilter } from '../Model/IssueFilter.js';
import { IssueType } from '../Model/IssueType.js';
import type { UUID } from '../Model/StoreDocument.js';
import type { Store } from '../Store/Store.js';

/**
 * The Backlog and Board filter menu (§4.8): **Type ▸** toggles that keep the menu open,
 * **Assignee ▸** Anyone / Unassigned / each person, and **Clear Filters**. Built when opened,
 * so it always shows the current filter and People list.
 */
export abstract class IssueFilterMenu {
  static make(options: { store: Store; current: () => IssueFilter; onChange: (filter: IssueFilter) => void }): UIMenu {
    const { store, current, onChange } = options;
    const deferred = UIDeferredMenuElement.uncached((completion) => {
      const filter = current();
      const typeActions = IssueType.allCases.map((type) => new UIAction({
        title: type.title, image: type.symbolName, attributes: ['keepsMenuPresented'],
        state: filter.types.has(type) ? 'on' : 'off', handler: (action) => {
          const updated = current().copy();
          if (updated.types.has(type)) {
            updated.types.delete(type);
          } else {
            updated.types.add(type);
          }
          action.state = updated.types.has(type) ? 'on' : 'off';
          onChange(updated);
        },
      }));
      const selectedPerson: UUID | null = typeof filter.assignee === 'object' ? filter.assignee.person : null;
      const assigneeActions = [
        new UIAction({ title: 'Anyone', state: filter.assignee === 'anyone' ? 'on' : 'off', handler: () => {
          const updated = current().copy();
          updated.assignee = 'anyone';
          onChange(updated);
        } }),
        new UIAction({ title: 'Unassigned', state: filter.assignee === 'unassigned' ? 'on' : 'off', handler: () => {
          const updated = current().copy();
          updated.assignee = 'unassigned';
          onChange(updated);
        } }),
        ...store.people.map((person) => new UIAction({ title: person.name, state: selectedPerson === person.id ? 'on' : 'off', handler: () => {
          const updated = current().copy();
          updated.assignee = { person: person.id };
          onChange(updated);
        } })),
      ];
      const clear = new UIAction({ title: 'Clear Filters', image: 'xmark.circle', attributes: filter.isActive ? [] : ['disabled'], handler: () => {
        onChange(new IssueFilter());
      } });
      completion([
        new UIMenu({ title: 'Type', image: 'square.on.circle', children: typeActions }),
        new UIMenu({ title: 'Assignee', image: 'person.crop.circle', options: ['singleSelection'], children: assigneeActions }),
        new UIMenu({ options: ['displayInline'], children: [clear] }),
      ]);
    });
    return new UIMenu({ children: [deferred] });
  }

  /** `line.3.horizontal.decrease.circle`, `.fill` when a filter is on; accessibility "Filter", value On / Off. */
  static makeButton(options: { store: Store; current: () => IssueFilter; onChange: (filter: IssueFilter) => void }): UIBarButtonItem {
    const button = new UIBarButtonItem({ image: 'line.3.horizontal.decrease.circle', menu: IssueFilterMenu.make(options) });
    button.accessibilityLabel = 'Filter';
    IssueFilterMenu.update(button, { filter: options.current() });
    return button;
  }

  static update(button: UIBarButtonItem, options: { filter: IssueFilter }) {
    button.image = options.filter.isActive ? 'line.3.horizontal.decrease.circle.fill' : 'line.3.horizontal.decrease.circle';
    button.accessibilityValue = options.filter.isActive ? 'On' : 'Off';
  }
}
