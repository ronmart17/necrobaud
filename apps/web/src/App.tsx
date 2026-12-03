import { crc16 } from '@necrobaud/codec';

export function App() {
  const probe = crc16(new Uint8Array([0x11, 0x03]));
  return (
    <main>
      <h1>Necrobaud</h1>
      <p>Codec linked (probe CRC {probe.toString(16)}).</p>
    </main>
  );
}
