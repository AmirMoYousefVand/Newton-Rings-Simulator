// Connect the existing Newton apparatus drawing to the native experiment controls.
const ringsBench = document.getElementById('apparatusCanvas');
const ringInputs = {
  source: document.getElementById('sliderWavelength'),
  microscope: document.getElementById('sliderMicrometerX'),
  lens: document.getElementById('sliderGapT0'),
};
ringsBench.setAttribute('tabindex', '0');
ringsBench.setAttribute('aria-label', 'نمای دستگاه. چشمه، میکروسکوپ یا عدسی را بکشید. کلیدهای جهت‌نما میکروسکوپ را حرکت می‌دهند.');
let dragStart = null;
function apparatusPoint(event) {
  const rect = ringsBench.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * ringsBench.width / rect.width,
    y: (event.clientY - rect.top) * ringsBench.height / rect.height,
    extra: Math.min(40, 22 * ringsBench.width / rect.width),
  };
}
function apparatusControl({ x, y, extra }) {
  const center = Math.floor(ringsBench.width * .52) * .56;
  const mic = center + state.micrometerXmm * 4.5;
  if (Math.abs(x - mic) < extra + 12 && y < 80) return 'microscope';
  if (Math.abs(x - 43) < extra && Math.abs(y - 132) < 36) return 'source';
  if (Math.abs(x - center) < 78 && Math.abs(y - 219) < 40) return 'lens';
  return null;
}
function changeRingInput(input, value) {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
ringsBench.addEventListener('pointerdown', event => {
  const point = apparatusPoint(event), kind = apparatusControl(point);
  if (!kind) return;
  ringsBench.focus();
  ringsBench.setPointerCapture(event.pointerId);
  dragStart = { kind, point, initial: Number(ringInputs[kind].value) };
  ringsBench.style.cursor = 'grabbing';
});
ringsBench.addEventListener('pointermove', event => {
  const point = apparatusPoint(event);
  if (!dragStart) {
    ringsBench.style.cursor = apparatusControl(point) ? 'grab' : 'default';
    return;
  }
  const { kind, point: origin, initial } = dragStart;
  const change = kind === 'lens' ? (origin.y - point.y) * 5 : (point.x - origin.x) * (kind === 'microscope' ? .065 : 3);
  changeRingInput(ringInputs[kind], initial + change);
});
for (const event of ['pointerup','pointercancel','lostpointercapture']) {
  ringsBench.addEventListener(event, () => { dragStart = null; ringsBench.style.cursor = 'grab'; });
}
ringsBench.addEventListener('keydown', event => {
  const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (!direction) return;
  event.preventDefault();
  changeRingInput(ringInputs.microscope, Number(ringInputs.microscope.value) + direction * .005);
});
