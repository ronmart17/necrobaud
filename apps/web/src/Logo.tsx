import { TAGLINE } from './theme';

/** Small original candle-flame mark. Decorative, so hidden from assistive technology. */
function Flame() {
  return (
    <svg className="nb-flame" viewBox="0 0 24 32" aria-hidden="true" focusable="false">
      <path d="M12 1 C16 8 20 12 20 18 A8 8 0 0 1 4 18 C4 13 8 11 9 6 C10 8 11 8 12 1 Z" fill="#f0a43a" />
      <path d="M12 14 C14.5 18 15.5 20 15.5 22 A3.5 3.5 0 0 1 8.5 22 C8.5 20 10 18 12 14 Z" fill="#2b1d14" opacity="0.55" />
      <rect x="10.5" y="26" width="3" height="6" rx="1" fill="#d9c7a1" />
    </svg>
  );
}

export function Logo() {
  return (
    <header className="nb-header">
      <h1 className="nb-logo">
        <Flame />
        <span className="nb-logo-text">Necrobaud</span>
      </h1>
      <p className="nb-tagline">{TAGLINE}</p>
    </header>
  );
}
