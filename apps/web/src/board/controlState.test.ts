import { describe, expect, it } from 'vitest';
import {
  EXPLANATION,
  availableModes,
  canSummon,
  deviceOptions,
  initialControlState,
  resolveMode,
  showDevicePicker,
} from './controlState';

describe('controls', () => {
  it('offers the three virtual devices, Possessed inverter selected by default', () => {
    expect(deviceOptions().map((d) => d.name)).toEqual(['Possessed inverter', 'Haunted meter', 'Silent drive']);
    expect(initialControlState({ serial: {} }).deviceId).toBe('possessed-inverter');
  });

  it('shows the picker only in Crypt mode', () => {
    expect(showDevicePicker('crypt')).toBe(true);
    expect(showDevicePicker('hardware')).toBe(false);
  });

  it('falls back to Crypt when Web Serial is missing', () => {
    expect(availableModes(false)).toEqual(['crypt']);
    expect(resolveMode('hardware', false)).toBe('crypt');
    expect(resolveMode('hardware', true)).toBe('hardware');
    expect(initialControlState({}).mode).toBe('crypt');
  });

  it('disables Summon while scanning', () => {
    expect(canSummon({ phase: 'idle' })).toBe(true);
    expect(canSummon({ phase: 'scanning' })).toBe(false);
  });

  it('uses the required explanation text', () => {
    expect(EXPLANATION).toBe(
      'Plug in a machine whose maker is gone. The board will tell you how to speak to it.',
    );
  });
});
