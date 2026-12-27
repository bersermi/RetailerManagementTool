import { describe, expect, it } from 'vitest';

import { ariaDe } from '@/lib/aria';

describe('a control’s state in the browser’s words', () => {
  it('says selected as its role does', () => {
    const dicho = (role?: string) => ariaDe(role, { selected: true });
    expect(dicho('button')).toEqual({ 'aria-pressed': true });
    expect(dicho()).toEqual({ 'aria-pressed': true });
    expect(dicho('tab')).toEqual({ 'aria-selected': true });
    expect(dicho('radio')).toEqual({ 'aria-checked': true });
    expect(dicho('menuitem')).toEqual({ 'aria-current': true });
  });
  it('says no as well as yes, and only what it was told', () => {
    expect(ariaDe('checkbox', { checked: false, disabled: true })).toEqual({ 'aria-checked': false, 'aria-disabled': true });
    expect(ariaDe('button', { expanded: false, busy: true })).toEqual({ 'aria-expanded': false, 'aria-busy': true });
    expect(ariaDe('button', {})).toEqual({});
  });
});
