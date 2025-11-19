'use client';
import { useEffect, useMemo, useRef, useState } from 'react';

const DURATION_MS = 12000; // 12s promo
const WIDTH = 1920;
const HEIGHT = 1080;

function drawBackground(ctx, t) {
  const grd = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  grd.addColorStop(0, '#DA1F26');
  grd.addColorStop(1, '#7a0e12');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // radial light
  const rg = ctx.createRadialGradient(WIDTH * 0.5, HEIGHT * 0.35, 50, WIDTH * 0.5, HEIGHT * 0.35, 900);
  const glow = 0.35 + 0.1 * Math.sin(t * 0.0015);
  rg.addColorStop(0, `rgba(255, 230, 120, ${0.45 + glow * 0.2})`);
  rg.addColorStop(1, 'rgba(255, 230, 120, 0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }
function easeInOutCubic(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

function drawSwoosh(ctx, t) {
  const base = 260;
  const k = (Math.sin(t * 0.002) + 1) / 2; // [0..1]
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#FFCC00';

  for (let i = 0; i < 3; i++) {
    const y = base + i * 60;
    ctx.lineWidth = 12 - i * 2;
    ctx.beginPath();
    ctx.moveTo(140, y);
    const controlY = y - 40 - i * 10;
    ctx.bezierCurveTo(640, controlY, 1140, controlY + 10, 1640, y + 40);
    ctx.stroke();
  }

  // subtle moving dots along the path (parcel sparks)
  const dots = 18;
  for (let i = 0; i < dots; i++) {
    const p = ((i / dots) + (t * 0.0002)) % 1;
    const y = base + (i % 3) * 60;
    const x = 140 + p * (1640 - 140);
    const r = 2 + 2 * Math.sin(p * Math.PI);
    ctx.fillStyle = 'rgba(255, 230, 120, 0.9)';
    ctx.beginPath();
    ctx.arc(x, y - 12, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEnvelope(ctx, t, appear) {
  const cx = WIDTH * 0.5;
  const cy = HEIGHT * 0.47;
  const w = 760;
  const h = 460;
  const r = 28;
  const progress = easeOutCubic(clamp((appear - 0) / 1, 0, 1));
  const scale = 0.7 + 0.3 * progress;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.translate(-w / 2, -h / 2);

  ctx.lineWidth = 8;
  ctx.strokeStyle = '#421012';
  ctx.fillStyle = '#fff5e7';

  // rounded rect
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(w - r, 0);
  ctx.quadraticCurveTo(w, 0, w, r);
  ctx.lineTo(w, h - r);
  ctx.quadraticCurveTo(w, h, w - r, h);
  ctx.lineTo(r, h);
  ctx.quadraticCurveTo(0, h, 0, h - r);
  ctx.lineTo(0, r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // flaps
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w / 2, h * 0.56);
  ctx.lineTo(w, 0);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(w * 0.42, h * 0.46);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(w, h);
  ctx.lineTo(w * 0.58, h * 0.46);
  ctx.stroke();

  ctx.restore();
}

function drawHeadline(ctx, t, timeline) {
  const title = 'INDIA POST';
  const slogan = 'DAK SEVA JAN SEVA';

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFCC00';

  // title
  const titleProgress = easeInOutCubic(clamp((timeline - 0.2) / 0.8, 0, 1));
  ctx.font = `700 ${96}px Poppins, system-ui, sans-serif`;
  ctx.globalAlpha = 0.9 * titleProgress;
  ctx.fillText(title, WIDTH * 0.5, HEIGHT * 0.22);
  ctx.globalAlpha = 1;

  // slogan (type-on)
  const letters = Math.floor(clamp((timeline - 1.0) / 1.2, 0, 1) * slogan.length);
  const shown = slogan.slice(0, letters);
  ctx.font = `600 ${56}px Poppins, system-ui, sans-serif`;
  ctx.fillStyle = 'white';
  ctx.fillText(shown, WIDTH * 0.5, HEIGHT * 0.8);
}

function runAnimation(ctx, startTimeRef, rafRef) {
  const loop = (now) => {
    if (!startTimeRef.current) startTimeRef.current = now;
    const t = now - startTimeRef.current;
    drawBackground(ctx, t);
    drawSwoosh(ctx, t);
    const sec = t / 1000;
    drawEnvelope(ctx, t, sec);
    drawHeadline(ctx, t, sec);
    rafRef.current = requestAnimationFrame(loop);
  };
  rafRef.current = requestAnimationFrame(loop);
}

export default function Page() {
  const canvasRef = useRef(null);
  const [recording, setRecording] = useState(false);
  const [progress, setProgress] = useState(0);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const rafRef = useRef(null);
  const startTimeRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d');
    runAnimation(ctx, startTimeRef, rafRef);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  async function startRecording() {
    const canvas = canvasRef.current;
    if (!canvas || recording) return;
    setRecording(true);
    setProgress(0);

    const stream = canvas.captureStream(60);
    const mr = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9' });
    chunksRef.current = [];
    mediaRecorderRef.current = mr;

    let startedAt = performance.now();
    const timer = setInterval(() => {
      const p = clamp((performance.now() - startedAt) / DURATION_MS, 0, 1);
      setProgress(p);
    }, 100);

    mr.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
    };
    mr.onstop = () => {
      clearInterval(timer);
      const blob = new Blob(chunksRef.current, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'india-post-promo.webm';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setRecording(false);
      setProgress(1);
    };

    mr.start();
    // stop after duration
    setTimeout(() => {
      if (mr.state !== 'inactive') mr.stop();
    }, DURATION_MS + 120);
  }

  return (
    <main className="main">
      <header className="header">
        <img src="/india-post-logo.svg" alt="India Post" width={36} height={36} style={{ borderRadius: 6 }} />
        <h1>India Post ? Dak Seva Jan Seva</h1>
        <div className="toolbar">
          <button className="btn" onClick={startRecording} disabled={recording}>
            {recording ? 'Recording?' : 'Generate Video (12s, WebM)'}
          </button>
          {recording && (
            <div style={{ color: 'white', fontWeight: 600 }}>
              {(progress * 100).toFixed(0)}%
            </div>
          )}
        </div>
      </header>

      <section className="canvasWrap">
        <canvas ref={canvasRef} />
      </section>

      <footer className="footer">
        Crafted for brand promo ? optimized for Vercel. Downloaded video is 1920?1080 WebM (VP9).
      </footer>
    </main>
  );
}
