import { useReducer } from 'react';
import { Board, PALETTE } from './board/Board';
import { Controls } from './board/Controls';
import { EXPLANATION, UNSUPPORTED_NOTICE, initialControlState } from './board/controlState';
import { SeanceLog } from './board/SeanceLog';
import { reducer } from './board/state';
import { FOCUS_CSS } from './focusStyles';
import { ExportPanel } from './export/ExportPanel';
import { RegisterTable } from './registers/RegisterTable';
import { isWebSerialSupported } from './transport/webSerial';

const webSerial = isWebSerialSupported();

export function App() {
  const [state, dispatch] = useReducer(reducer, undefined, () => initialControlState());
  return (
    <main style={{ background: PALETTE.background, minHeight: '100vh', padding: 24 }}>
      <style>{FOCUS_CSS}</style>
      <h1 style={{ color: PALETTE.candle }}>Necrobaud</h1>
      {!webSerial && (
        <p role="note" style={{ color: PALETTE.parchment }}>
          {UNSUPPORTED_NOTICE}
        </p>
      )}
      <Controls
        state={state}
        webSerial={webSerial}
        onMode={(mode) => dispatch({ type: 'set_mode', mode })}
        onDevice={(deviceId) => dispatch({ type: 'set_device', deviceId })}
        onSummon={() => dispatch({ type: 'summon' })}
      />
      <Board state={state} />
      <p style={{ color: PALETTE.parchment }}>{EXPLANATION}</p>
      <RegisterTable
        rows={state.registers}
        onEdit={(fn, register, edit) => dispatch({ type: 'edit_register', fn, register, edit })}
      />
      <ExportPanel
        input={
          state.found === undefined
            ? undefined
            : { deviceId: state.deviceId, found: state.found, registers: state.registers }
        }
      />
      <SeanceLog log={state.log} />
    </main>
  );
}
