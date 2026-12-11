import { describe, it, expect } from 'vitest';
import { isTyping } from '../../src/hooks/useShortcuts';

const el = (tag: string, type?: string) => ({ tagName: tag, type, isContentEditable: false }) as unknown as HTMLElement;

describe('isTyping', () => {
  it('blocks shortcuts in text fields', () => {
    expect(isTyping(el('INPUT', 'text'))).toBe(true);
    expect(isTyping(el('INPUT', 'number'))).toBe(true);
    expect(isTyping(el('TEXTAREA'))).toBe(true);
  });
  it('does not block shortcuts after using the seek slider or a checkbox', () => {
    expect(isTyping(el('INPUT', 'range'))).toBe(false);
    expect(isTyping(el('INPUT', 'checkbox'))).toBe(false);
    expect(isTyping(el('BUTTON'))).toBe(false);
  });
});
