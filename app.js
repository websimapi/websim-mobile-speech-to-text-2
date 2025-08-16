import mitt from 'mitt';
/* ...existing code... */
import { createSpeechEngine } from './stt.js';

const bus = mitt();

const els = {
  recordBtn: document.getElementById('recordBtn'),
  clearBtn: document.getElementById('clearBtn'),
  copyBtn: document.getElementById('copyBtn'),
  downloadBtn: document.getElementById('downloadBtn'),
  langSelect: document.getElementById('langSelect'),
  interimToggle: document.getElementById('interimToggle'),
  continuousToggle: document.getElementById('continuousToggle'),
  autoPunctToggle: document.getElementById('autoPunctToggle'),
  supportNotice: document.getElementById('supportNotice'),
  liveLine: document.getElementById('liveLine'),
  finalLines: document.getElementById('finalLines')
};

let engine = null;
let isRecording = false;
let lastFinalText = ''; // track last final to dedupe

// Initialize
(async function init() {
  engine = createSpeechEngine({
    onInterim: text => {
      els.liveLine.textContent = text || 'Listening…';
    },
    onFinal: text => appendFinal(text),
    onStart: onEngineStart,
    onEnd: onEngineEnd,
    onError: showNotice
  });

  if (!engine.supported) {
    showNotice('Live speech recognition is not supported in this browser. Try Chrome or Edge on Android or desktop. iOS Safari currently has limited support.');
  }

  // Restore last language choice
  const savedLang = localStorage.getItem('stt:lang');
  if (savedLang) els.langSelect.value = savedLang;

  // Wire UI
  els.recordBtn.addEventListener('click', toggleRecording);
  els.clearBtn.addEventListener('click', clearTranscript);
  els.copyBtn.addEventListener('click', copyTranscript);
  els.downloadBtn.addEventListener('click', downloadTranscript);
  els.langSelect.addEventListener('change', (e) => {
    localStorage.setItem('stt:lang', e.target.value);
    engine.setLang(e.target.value);
  });
  els.interimToggle.addEventListener('change', (e) => engine.setInterim(e.target.checked));
  els.continuousToggle.addEventListener('change', (e) => engine.setContinuous(e.target.checked));
  els.autoPunctToggle.addEventListener('change', (e) => engine.setAutoPunct(e.target.checked));
})();

async function toggleRecording() {
  if (!engine.supported) {
    pulseButton(); // UI feedback even if unsupported
    return;
  }
  if (isRecording) {
    engine.stop();
  } else {
    try {
      await engine.start({
        lang: els.langSelect.value,
        interimResults: els.interimToggle.checked,
        continuous: els.continuousToggle.checked,
        autoPunctuation: els.autoPunctToggle.checked
      });
    } catch (e) {
      showNotice(e?.message || 'Could not start microphone.');
    }
  }
}

function onEngineStart() {
  isRecording = true;
  els.recordBtn.classList.add('primary');
  els.recordBtn.setAttribute('aria-pressed', 'true');
  els.recordBtn.querySelector('.label').textContent = 'Stop';
  els.liveLine.textContent = 'Listening…';
  hideNotice();
}

function onEngineEnd() {
  isRecording = false;
  els.recordBtn.classList.remove('primary');
  els.recordBtn.setAttribute('aria-pressed', 'false');
  els.recordBtn.querySelector('.label').textContent = 'Start';
}

function appendFinal(text) {
  if (!text) return;
  const normalized = text.trim();
  if (!normalized) return;

  const lastLine = els.finalLines.lastElementChild?.querySelector?.('span:last-child');
  const lastText = lastLine ? lastLine.textContent.trim() : '';

  // If identical to last final, ignore
  if (normalized === lastText || normalized === lastFinalText) {
    return;
  }
  // If new final extends the previous one, replace previous line content
  if (lastText && (normalized.startsWith(lastText) || lastText.startsWith(normalized))) {
    lastLine.textContent = normalized;
  } else {
    const line = document.createElement('div');
    line.className = 'line';
    const ts = document.createElement('span');
    ts.className = 'timestamp';
    ts.textContent = timeNow();
    const content = document.createElement('span');
    content.textContent = normalized;
    line.appendChild(ts);
    line.appendChild(content);
    els.finalLines.appendChild(line);
    line.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }

  lastFinalText = normalized;
  els.liveLine.textContent = '';
}

function clearTranscript() {
  els.finalLines.innerHTML = '';
  els.liveLine.textContent = '';
}

async function copyTranscript() {
  const text = combinedTranscript();
  try {
    await navigator.clipboard.writeText(text);
    flash('Copied to clipboard');
  } catch {
    flash('Copy failed');
  }
}

function downloadTranscript() {
  const blob = new Blob([combinedTranscript()], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `transcript-${new Date().toISOString().replace(/[:.]/g,'-')}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

function combinedTranscript() {
  const finals = [...els.finalLines.querySelectorAll('.line')].map(n => n.textContent.trim());
  const live = els.liveLine.textContent.trim();
  return [...finals, live].filter(Boolean).join('\n');
}

function timeNow() {
  const d = new Date();
  return `[${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}]`;
}

function showNotice(msg) {
  els.supportNotice.textContent = msg;
  els.supportNotice.classList.remove('hidden');
}
function hideNotice() {
  els.supportNotice.classList.add('hidden');
  els.supportNotice.textContent = '';
}

function flash(msg) {
  showNotice(msg);
  setTimeout(() => hideNotice(), 1200);
}

function pulseButton() {
  els.recordBtn.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.03)' }, { transform: 'scale(1)' }], { duration: 240, easing: 'ease-out' });
}