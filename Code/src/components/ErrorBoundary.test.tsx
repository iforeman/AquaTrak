import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ErrorBoundary } from './ErrorBoundary';

describe('ErrorBoundary', () => {
  it('turns a thrown error into state and shows a fallback with Reload', () => {
    const state = ErrorBoundary.getDerivedStateFromError(new Error('bad row'));
    expect(state.error?.message).toBe('bad row');
    const boundary = new ErrorBoundary({ children: null });
    boundary.state = state;
    const html = renderToStaticMarkup(<>{boundary.render()}</>);
    expect(html).toContain('role="alert"');
    expect(html).toContain('bad row');
    expect(html).toContain('Reload');
  });

  it('renders its children when nothing threw', () => {
    const html = renderToStaticMarkup(
      <ErrorBoundary>
        <p>fine</p>
      </ErrorBoundary>,
    );
    expect(html).toContain('fine');
  });
});
