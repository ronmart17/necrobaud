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
        style={{ background: PALETTE.candle, color: PALETTE.ink, border: 0, padding: '8px 20px', fontSize: 16 }}
      >
        Summon
      </button>
    </div>
  );
}
