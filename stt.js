/* ...existing code... */
export function createSpeechEngine(handlers = {}) {
  const {
    onInterim = () => {},
    onFinal = () => {},
    onStart = () => {},
    onEnd = () => {},
    onError = () => {}
  } = handlers;

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const supported = !!SR;
  let recognition = null;
  let lastProcessedIndex = -1;
  let currentConfig = {
    lang: 'en-US',
    interimResults: true,
    continuous: true,
    autoPunctuation: true
  };

  if (supported) {
    recognition = new SR();
    recognition.onstart = () => onStart();
    recognition.onend = () => onEnd();
    recognition.onerror = (e) => onError(humanizeError(e));
    recognition.onresult = (e) => {
      if (!e.results) return;
      let interimText = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (i <= lastProcessedIndex) continue;
        const r = e.results[i];
        if (r.isFinal) onFinal(format(r[0].transcript, currentConfig.autoPunctuation));
        else interimText = r[0].transcript;
      }
      lastProcessedIndex = e.results.length - 1;
      onInterim(interimText);
    };
  }

  function applyConfig() {
    if (!recognition) return;
    recognition.lang = currentConfig.lang;
    recognition.interimResults = currentConfig.interimResults;
    // Some engines handle punctuation automatically; expose a flag for future engines
    // recognition.continuous is flaky on some browsers but we wire it:
    recognition.continuous = currentConfig.continuous;
  }

  function format(text, autoPunct) {
    if (!autoPunct) return text;
    // Light-touch punctuation heuristic if engine lacks it
    const t = text.trim();
    if (!t) return t;
    const endPunct = /[.?!…]$/;
    const needsCap = /^[a-z]/.test(t);
    let out = t;
    if (!endPunct.test(out)) out += '.';
    if (needsCap) out = out[0].toUpperCase() + out.slice(1);
    return out.replace(/\s+/g, ' ');
  }

  function humanizeError(e) {
    const code = e?.error || '';
    switch (code) {
      case 'not-allowed': return 'Microphone permission denied.';
      case 'no-speech': return 'No speech detected. Try speaking closer to the mic.';
      case 'aborted': return 'Recognition aborted.';
      case 'audio-capture': return 'No microphone found.';
      case 'network': return 'Network error from recognition service.';
      default: return 'Speech recognition error.';
    }
  }

  async function start(cfg = {}) {
    if (!supported) throw new Error('Speech recognition not supported in this browser.');
    Object.assign(currentConfig, cfg);
    applyConfig();
    lastProcessedIndex = -1;
    try {
      recognition.start();
    } catch (err) {
      // Safari/Chrome can throw if start is called too quickly
      throw new Error('Could not start recognition. Please wait a moment and try again.');
    }
  }

  function stop() {
    if (!supported) return;
    try { recognition.stop(); } catch {}
  }

  return {
    supported,
    start,
    stop,
    setLang: (lang) => { currentConfig.lang = lang; applyConfig(); },
    setInterim: (v) => { currentConfig.interimResults = !!v; applyConfig(); },
    setContinuous: (v) => { currentConfig.continuous = !!v; applyConfig(); },
    setAutoPunct: (v) => { currentConfig.autoPunctuation = !!v; }
  };
}
/* ...existing code... */