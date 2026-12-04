// Static DAEMON (spec: .kiro/specs/daemon-pages/): set window.DaemonLocal first, then run the page's app.js.
import './local.js';

const s = document.createElement('script');
s.src = 'app.js';
document.body.appendChild(s);
