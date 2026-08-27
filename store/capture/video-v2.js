window.__videoStarted = true;
try {
const duration = 40;
const clamp = value => Math.max(0, Math.min(1, value));
const smooth = value => {
  const x = clamp(value);
  return x * x * (3 - 2 * x);
};
const fadeWindow = (t, start, end, fade = 0.42) =>
  Math.min(smooth((t - start) / fade), smooth((end - t) / fade));
const set = (id, styles) => Object.assign(document.getElementById(id).style, styles);
const panelImages = ['panelToday', 'panelFollow', 'panelNote', 'panelHeat', 'panelSearch'];

function setPanel(name, opacity) {
  panelImages.forEach(id => set(id, { opacity: id === name ? String(opacity) : '0' }));
}

function setVideoTime(input) {
  const t = Math.max(0, Math.min(duration - 1 / 30, Number(input) || 0));
  set('progressBar', { width: `${(t / duration) * 100}%` });
  const hook = fadeWindow(t, 0, 4.05, 0.65);
  set('heroBrand', {
    opacity: hook,
    transform: `translate3d(${(1 - hook) * -42}px,0,0) scale(${0.94 + hook * 0.06})`,
  });
  set('hookLine', {
    opacity: hook * smooth((t - 0.6) / 0.7),
    transform: `translate3d(0,${(1 - hook) * 22}px,0)`,
  });
  set('flow', { opacity: hook * 0.9 });
  set('flowPath', { strokeDashoffset: String(1260 * (1 - smooth(t / 3.2))) });

  const problem = fadeWindow(t, 3.8, 8.15, 0.5);
  set('problemCopy', {
    opacity: problem,
    transform: `translate3d(0,${(1 - problem) * 22}px,0)`,
  });
  set('conversation', {
    opacity: problem,
    transform: `translate3d(0,${(1 - problem) * 46}px,0) scale(${0.97 + 0.03 * problem})`,
  });
  const bubble1 = smooth((t - 4.05) / 0.35);
  const bubble2 = smooth((t - 4.7) / 0.35);
  const bubble3 = smooth((t - 5.4) / 0.35);
  set('bubble1', { opacity: bubble1, transform: `translate3d(0,${(1 - bubble1) * 18}px,0)` });
  set('bubble2', { opacity: bubble2, transform: `translate3d(0,${(1 - bubble2) * 18}px,0)` });
  set('bubble3', { opacity: bubble3, transform: `translate3d(0,${(1 - bubble3) * 18}px,0)` });
  const nextOpacity = fadeWindow(t, 5.75, 7.55, 0.3) * (1 - smooth((t - 6.6) / 0.8));
  set('nextStep', {
    opacity: nextOpacity,
    transform: `translate3d(${(1 - nextOpacity) * 22}px,0,0)`,
  });

  const product = fadeWindow(t, 7.8, 33.55, 0.65);
  set('topBrand', { opacity: product });
  set('panelShell', {
    opacity: product,
    transform: `translate3d(${(1 - smooth((t - 8.0) / 0.8)) * 520}px,0,0)`,
  });
  const conversationProduct = fadeWindow(t, 8.0, 14.05, 0.5);
  set('conversation', {
    opacity: Math.max(problem, conversationProduct),
    transform:
      conversationProduct > problem
        ? 'translate3d(-95px,118px,0) scale(.70)'
        : `translate3d(0,${(1 - problem) * 46}px,0) scale(${0.97 + 0.03 * problem})`,
  });
  set('nudgeButton', {
    boxShadow:
      t > 9.6 && t < 11.4
        ? `0 0 0 ${10 + 12 * Math.abs(Math.sin(t * 7))}px rgba(255,122,24,.24)`
        : '0 0 0 0 rgba(255,122,24,0)',
  });

  const today = fadeWindow(t, 8.0, 20.15, 0.55);
  set('todayCopy', {
    opacity: fadeWindow(t, 13.7, 20.1, 0.45),
    transform: `translate3d(0,${(1 - today) * 24}px,0)`,
  });
  const organize = fadeWindow(t, 19.8, 29.15, 0.55);
  set('organizeCopy', { opacity: organize });
  set('featureStrip', {
    opacity: organize,
    transform: `translate3d(0,${(1 - organize) * 20}px,0)`,
  });
  const search = fadeWindow(t, 28.85, 33.55, 0.45);
  set('searchCopy', { opacity: search });

  if (t < 20.15) setPanel('panelToday', product);
  else if (t < 23.1) setPanel('panelFollow', product);
  else if (t < 25.65) setPanel('panelNote', product);
  else if (t < 29.05) setPanel('panelHeat', product);
  else setPanel('panelSearch', product);

  let box = { left: 18, top: 102, width: 445, height: 93, opacity: 0 };
  if (t >= 14.0 && t < 20.0)
    box = { left: 18, top: 102, width: 445, height: 93, opacity: fadeWindow(t, 14, 20, 0.5) };
  if (t >= 20.0 && t < 23.1)
    box = { left: 22, top: 525, width: 438, height: 160, opacity: fadeWindow(t, 20, 23.1, 0.35) };
  if (t >= 23.1 && t < 25.65)
    box = { left: 23, top: 600, width: 438, height: 116, opacity: fadeWindow(t, 23.1, 25.65, 0.3) };
  if (t >= 25.65 && t < 29.05)
    box = { left: 20, top: 470, width: 442, height: 210, opacity: fadeWindow(t, 25.65, 29.05, 0.35) };
  if (t >= 29.05 && t < 33.4)
    box = { left: 19, top: 218, width: 446, height: 68, opacity: fadeWindow(t, 29.05, 33.4, 0.35) };
  set('spotlight', {
    left: `${box.left}px`,
    top: `${box.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    opacity: String(box.opacity),
  });

  const privacy = fadeWindow(t, 33.2, 37.82, 0.55);
  set('privacy', { opacity: privacy, transform: `scale(${0.96 + privacy * 0.04})` });
  const outro = smooth((t - 37.55) / 0.55);
  set('ambientArt', {
    opacity: String(0.35 * smooth((t - 33) / 0.7) + 0.32 * outro),
    transform: `scale(${1.06 - 0.03 * outro})`,
  });
  set('outro', { opacity: outro, transform: `scale(${0.95 + 0.05 * outro})` });
  if (outro > 0) set('privacy', { opacity: String(privacy * (1 - outro)) });
}

window.setVideoTime = setVideoTime;
const params = new URLSearchParams(location.search);
if (params.has('preview')) {
  const start = performance.now();
  const loop = now => {
    setVideoTime(((now - start) / 1000) % duration);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
} else {
  setVideoTime(Number(params.get('t') || 0));
}
} catch (error) {
  window.__videoError = String(error && (error.stack || error.message || error));
}
