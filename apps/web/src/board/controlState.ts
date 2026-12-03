import { CRYPT_DEVICES } from '../crypt/devices';
import { isWebSerialSupported } from '../transport/webSerial';
import { DEFAULT_DEVICE_ID, initialState } from './state';
import type { Mode, State } from './state';

export const EXPLANATION =
  'Plug in a machine whose maker is gone. The board will tell you how to speak to it.';

export const UNSUPPORTED_NOTICE =
  'Hardware mode needs Web Serial, which only desktop Chrome and Edge provide. Necrobaud stays in Crypt mode with virtual devices.';

export interface DeviceOption {
  id: string;
  name: string;
}

export function deviceOptions(): DeviceOption[] {
  return CRYPT_DEVICES.map((d) => ({ id: d.id, name: d.name }));
}

/** Crypt mode is always available. Hardware mode needs Web Serial. */
export function availableModes(webSerial: boolean): Mode[] {
  return webSerial ? ['crypt', 'hardware'] : ['crypt'];
}

/** Falls back to Crypt when the requested mode is not available. */
export function resolveMode(requested: Mode, webSerial: boolean): Mode {
  return availableModes(webSerial).includes(requested) ? requested : 'crypt';
}

/** Initial state, falling back to Crypt mode when Web Serial is missing. */
export function initialControlState(nav: object | undefined = globalThis.navigator): State {
  const base = initialState();
  return { ...base, mode: resolveMode(base.mode, isWebSerialSupported(nav)), deviceId: DEFAULT_DEVICE_ID };
}

export function showDevicePicker(mode: Mode): boolean {
  return mode === 'crypt';
}

export function canSummon(state: Pick<State, 'phase'>): boolean {
  return state.phase !== 'scanning';
}
