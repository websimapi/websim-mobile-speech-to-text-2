/* ...existing code... */
export async function createAudioMeter(canvas) {
  const ctx = canvas.getContext('2d');
  let raf = null;
  let stream, audioCtx, analyser, data;

  stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const src = audioCtx.createMediaStreamSource(stream);
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 512;
  data = new Uint8Array(analyser.frequencyBinCount);
  src.connect(analyser);

  function render() {
    raf = requestAnimationFrame(render);
    analyser.getByteTimeDomainData(data);
    // Compute RMS
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      const v = (data[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / data.length); // 0..1
    drawMeter(ctx, canvas, rms);
  }
  render();

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    stream?.getTracks().forEach(t => t.stop());
    audioCtx?.close();
  }

  return { stop };
}

function drawMeter(ctx, canvas, level) {
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const radius = h / 2;
  const pad = 3;
  // background
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(0, 0, w, h);
  // bar
  const maxWidth = w - pad * 2;
  const fill = Math.max(radius, maxWidth * Math.min(level * 1.8, 1));
  const grd = ctx.createLinearGradient(0, 0, w, 0);
  grd.addColorStop(0, '#4caf50');
  grd.addColorStop(1, '#0b57d0');
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.roundRect(pad, pad, fill, h - pad * 2, radius);
  ctx.fill();
}
/* ...existing code... */

