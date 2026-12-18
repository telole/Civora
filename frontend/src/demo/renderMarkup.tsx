import parse, { type HTMLReactParserOptions } from 'html-react-parser';
import { createElement, Fragment, isValidElement, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';

const parserOptions: HTMLReactParserOptions = {
  transform(node) {
    if (isValidElement<{ fetchpriority?: 'high' | 'low' | 'auto' }>(node) && node.props.fetchpriority) {
      const { fetchpriority, ...props } = node.props;
      return createElement(node.type, { ...props, key: node.key, fetchPriority: fetchpriority });
    }
    return typeof node === 'string' || isValidElement(node) ? node : undefined;
  },
};
export function parseMarkup(html: string): ReactNode { return parse(html, parserOptions); }

let pageRoot: Root | undefined;
let revision = 0;

/**
 * The shell owns #main-content; this separate React root owns its contents.
 * Render synchronously so the existing map and focus adapters can bind after
 * commit. Refreshing a legacy route starts a fresh page, as before.
 */
export function renderMarkup(content: ReactNode): void {
  const main = document.getElementById('main-content');
  if (!main) throw new Error('CIVORA main content was not mounted');
  pageRoot ??= createRoot(main);
  const view = typeof content === 'string' ? parseMarkup(content) : content;
  flushSync(() => pageRoot!.render(<Fragment key={++revision}>{view}</Fragment>));
}
