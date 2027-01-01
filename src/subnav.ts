/** The links between the teacher pages. */
import { html } from './html.ts';
import type { Tab } from './teach.ts';

export const subnav = (at: Tab | 'class' | 'example') => html`<nav class="subnav" aria-label="Teacher pages">${[['#/teach', 'My boards', 'boards'], ['#/teach/new', 'New board', 'new'], ['#/example', 'Example class', 'example'], ['#/teach/help', 'Help', 'help']].map(([to, name, id]) =>
  html`<a href="${to}" ${id === at ? html`aria-current="page"` : ''}>${name}</a>`)}</nav>`;
