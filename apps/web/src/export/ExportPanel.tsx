import { PALETTE } from '../board/Board';
import type { ExportInput } from './model';
import { exportFiles } from './files';
import type { ExportFile } from './files';

export interface ExportPanelProps {
  /** Absent until a device has been found. Buttons are then disabled. */
  input?: ExportInput | undefined;
}

function download(file: ExportFile): void {
  const url = URL.createObjectURL(new Blob([file.content], { type: file.mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = file.filename;
  link.click();
  URL.revokeObjectURL(url);
}

/** Native buttons, so Tab, Enter and Space work without extra handlers. */
export function ExportPanel({ input }: ExportPanelProps) {
  const files = input === undefined ? undefined : exportFiles(input);
  const labels = ['Export JSON', 'Export CSV', 'Export ESPHome YAML'];
  return (
    <section aria-labelledby="export-heading" style={{ color: PALETTE.parchment, margin: '16px 0' }}>
      <h2 id="export-heading">Resurrection</h2>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {labels.map((label) => {
          const file = files?.find((f) => f.label === label);
          return (
            <button
              key={label}
              type="button"
              disabled={file === undefined}
              onClick={() => {
                if (file !== undefined) download(file);
              }}
            >
              {label}
            </button>
          );
        })}
      </div>
      {files === undefined && <p>Find a device and read its registers to enable export.</p>}
    </section>
  );
}
