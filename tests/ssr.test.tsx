import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MentionsInput } from '../src';

describe('server rendering', () => {
  it('renders the text and highlights without a DOM', () => {
    expect(typeof window).toBe('undefined');
    const html = renderToString(
      <MentionsInput triggers={[{ char: '@', items: [] }]} value="hi @[Ana](1)" />,
    );
    expect(html).toContain('<textarea');
    expect(html).toContain('hi @Ana');
    expect(html).toContain('rmi-mention');
  });
});
