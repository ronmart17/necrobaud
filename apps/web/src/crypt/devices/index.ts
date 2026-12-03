import { parseDescriptor } from '../descriptor';
import type { DeviceDescriptor } from '../descriptor';
import hauntedMeter from './haunted-meter.json';
import possessedInverter from './possessed-inverter.json';
import silentDrive from './silent-drive.json';

const RAW: readonly unknown[] = [possessedInverter, hauntedMeter, silentDrive];

/** The three bundled virtual devices. Descriptors that fail validation are skipped. */
export const CRYPT_DEVICES: readonly DeviceDescriptor[] = RAW.flatMap((raw) => {
  const parsed = parseDescriptor(raw);
  return parsed.ok ? [parsed.value] : [];
});
