import { useReducer } from 'react';
import { Board, PALETTE } from './board/Board';
import { CancelSlot, Controls } from './board/Controls';
import { EXPLANATION, UNSUPPORTED_NOTICE, initialControlState } from './board/controlState';
import { SeanceLog } from './board/SeanceLog';
import { reducer } from './board/state';
import { FOCUS_CSS } from './focusStyles';
import { Logo } from './Logo';
import { FOOTER_TEXT, THEME_CSS } from './theme';
import { ExportPanel } from './export/ExportPanel';
import { exportInputFromState } from './export/model';
import { useInterrogation } from './registers/interrogation';
import { RegisterTable } from './registers/RegisterTable';
import { useSummon } from './summoning/summon';
import { isWebSerialSupported } from './transport/webSerial';

const webSerial = isWebSerialSupported();

export function App() {
  const [state, dispatch] = useReducer(reducer, undefined, () => initialControlState());
  const interrogation = useInterrogation(dispatch);
  const { start, stop } = interrogation;
  const summoning = useSummon({
    mode: state.mode,
    deviceId: state.deviceId,
    dispatch,
    onConfirmed: start,
  });
  const running = summoning.running || state.phase === 'found';
  const message = summoning.message !== '' ? summoning.message : interrogation.message;
  const summon = (): void => {
    stop();
    summoning.summon();
  };
  const cancel = (): void => {
    summoning.cancel();
    stop();
  };
  return (
    <main className="nb-page">
      <style>{FOCUS_CSS + THEME_CSS}</style>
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
        onSummon={summon}
      />
      <CancelSlot active={running} onCancel={cancel} />
      {message !== '' && (
        <p role="alert" style={{ color: PALETTE.parchment }}>
          {message}
        </p>
      )}
      <Board state={state} />
      <p style={{ color: PALETTE.parchment }}>{EXPLANATION}</p>
      <RegisterTable
        rows={state.registers}
        onEdit={(fn, register, edit) => dispatch({ type: 'edit_register', fn, register, edit })}
      />
      <ExportPanel input={exportInputFromState(state)} />
      <SeanceLog log={state.log} />
    </main>
  );
}
