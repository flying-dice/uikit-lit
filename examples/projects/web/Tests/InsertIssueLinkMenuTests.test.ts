import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NSMakeRange, UIAction, UITextView } from 'uikit-lit';
import { Store } from '../Sources/Store/Store.js';
import { SeedData } from '../Sources/Store/SeedData.js';
import { InsertIssueLinkMenu } from '../Sources/Shared/InsertIssueLinkMenu.js';

/** The edit menu's Insert Issue Link ▸ (§4.11, §6 row 41). */

test('lists recently viewed issues first then recently updated', () => {
  const store = new Store({ document: SeedData.document(new Date()) });
  const textView = new UITextView();
  const menu = InsertIssueLinkMenu.menu(textView, { range: NSMakeRange(0, 0), store });
  assert.equal(menu.title, 'Insert Issue Link');
  const titles = menu.children.flatMap((child) => (child instanceof UIAction ? [child.title] : []));
  assert.equal(titles.length, 8, 'at most eight issues');
  assert.equal(new Set(titles).size, titles.length, 'no duplicates');

  const recent = store.recentItems().filter((item) => item.kind === 'issue').flatMap((item) => store.issue(item.id) ?? []).map((issue) => store.key(issue));
  assert.ok(recent.length > 0, 'the seed has viewed issues');
  assert.deepEqual(titles.slice(0, recent.length), recent.slice(0, 8));
  assert.ok(titles.every((title) => /^[A-Z0-9]+-\d+$/.test(title)));
});

test('subtitle is the issue title', () => {
  const store = new Store({ document: SeedData.document(new Date()) });
  const menu = InsertIssueLinkMenu.menu(new UITextView(), { range: NSMakeRange(0, 0), store });
  const first = menu.children[0];
  const issue = first instanceof UIAction ? store.document.issues.find((i) => store.key(i) === first.title) : undefined;
  if (!(first instanceof UIAction) || !issue) {
    return assert.fail('no issue for the first entry');
  }
  assert.equal(first.subtitle, issue.title);
});
