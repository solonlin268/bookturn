/** Small interface pieces shared by the sections */
import { runtime } from './content/ui';
import { pageLocale } from './i18n';

export const $ = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) =>
  root.querySelector<T>(selector);

/** Copy text and say so on the button for a moment */
export async function copy(text: string, label: HTMLElement) {
  try {
    await navigator.clipboard.writeText(text);
    const before = label.textContent;
    label.textContent = runtime.copied[pageLocale()];
    setTimeout(() => (label.textContent = before), 1600);
  } catch {
    // Clipboard blocked (e.g. insecure context): the text is selectable anyway
  }
}

/**
 * A row of role="tab" buttons: click or ←→ selects one. `onSelect` gets the selected tab; panels
 * named by aria-controls are shown and hidden unless the tabs share one panel.
 */
export function tablist(list: HTMLElement, onSelect: (tab: HTMLButtonElement) => void) {
  const tabs = [...list.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const shared = new Set(tabs.map((tab) => tab.getAttribute('aria-controls'))).size === 1;
  const select = (tab: HTMLButtonElement) => {
    for (const other of tabs) {
      const selected = other === tab;
      other.setAttribute('aria-selected', String(selected));
      other.tabIndex = selected ? 0 : -1;
      if (!shared) {
        const panel = document.getElementById(other.getAttribute('aria-controls') ?? '');
        if (panel) panel.hidden = !selected;
      }
    }
    onSelect(tab);
  };
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', (event) => {
      const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      const next = tabs[(index + step + tabs.length) % tabs.length]!;
      next.focus();
      select(next);
    });
  });
}
