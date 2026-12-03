import { PALETTE } from './Board';
import { availableModes, canSummon, deviceOptions, showDevicePicker } from './controlState';
import type { Mode, State } from './state';

const LABELS: Record<Mode, string> = { crypt: 'Crypt', hardware: 'Hardware' };

export interface ControlsProps {
  state: Pick<State, 'mode' | 'deviceId' | 'phase'>;
  webSerial: boolean;
  onMode: (mode: Mode) => void;
  onDevice: (deviceId: string) => void;
  onSummon: () => void;
}

/**
 * Cancel button in a fixed-size slot. Without an active run it keeps its space but is
 * invisible, disabled and out of the tab order and the accessibility tree.
 */
export function CancelSlot({ active, onCancel }: { active: boolean; onCancel: () => void }) {
  return (
    <div className="nb-cancel-slot" style={{ height: 44, minWidth: 96, margin: '8px 0' }}>
      <button
        type="button"
        onClick={onCancel}
        disabled={!active}
        tabIndex={active ? 0 : -1}
        aria-hidden={active ? undefined : true}
        style={{ visibility: active ? 'visible' : 'hidden', height: '100%', minWidth: 96 }}
      >
        Cancel
      </button>
    </div>
  );
}

export function Controls({ state, webSerial, onMode, onDevice, onSummon }: ControlsProps) {
  const modes = availableModes(webSerial);
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', margin: '16px 0' }}>
      <div role="radiogroup" aria-label="Mode" style={{ display: 'flex', gap: 8 }}>
        {(['crypt', 'hardware'] as const).map((mode) => (
          <label key={mode} style={{ color: PALETTE.parchment }}>
            <input
              type="radio"
              name="mode"
              value={mode}
              checked={state.mode === mode}
              disabled={!modes.includes(mode)}
              onChange={() => onMode(mode)}
            />{' '}
            {LABELS[mode]}
          </label>
        ))}
      </div>
      {showDevicePicker(state.mode) && (
        <label style={{ color: PALETTE.parchment }}>
          Device{' '}
          <select value={state.deviceId} onChange={(e) => onDevice(e.target.value)}>
            {deviceOptions().map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <button
        type="button"
        onClick={onSummon}
        disabled={!canSummon(state)}
        className="nb-primary"
      >
        Summon
      </button>
    </div>
  );
}
