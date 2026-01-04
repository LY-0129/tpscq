const fileInput = document.getElementById('fileInput');
const fileNameEl = document.getElementById('fileName');
const stripeHeightInput = document.getElementById('stripeHeight');
const fontSizeInput = document.getElementById('fontSize');
const fontColorInput = document.getElementById('fontColor');
const strokeColorInput = document.getElementById('strokeColor');
const fontFamilySelect = document.getElementById('fontFamily');
const fontWeightSelect = document.getElementById('fontWeight');
const lineGapInput = document.getElementById('lineGap');
const marginInput = document.getElementById('margin');
const textInput = document.getElementById('textInput');
const generateBtn = document.getElementById('generateBtn');
const saveBtn = document.getElementById('saveBtn');
const successTip = document.getElementById('successTip');
const previewCanvas = document.getElementById('previewCanvas');

let imageBitmap = null;
let imageNaturalWidth = 0;
let imageNaturalHeight = 0;
let exportCanvas = null;
let previewNeedsUpdate = false;
let lastUpdateTimer = null;

function toInt(el) { return parseInt(el.value, 10) || 0; }
function getSettings() {
  return {
    stripeHeight: toInt(stripeHeightInput),
    fontSize: toInt(fontSizeInput),
    fontColor: fontColorInput.value,
    strokeColor: strokeColorInput.value,
    fontFamily: fontFamilySelect.value,
    fontWeight: fontWeightSelect.value,
    lineGap: toInt(lineGapInput),
    margin: toInt(marginInput)
  };
}
function setFont(ctx, s) {
  ctx.font = `${s.fontWeight} ${s.fontSize}px ${s.fontFamily}, -apple-system, BlinkMacSystemFont, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = s.fontColor;
  ctx.strokeStyle = s.strokeColor;
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.lineWidth = Math.max(1, Math.round(s.fontSize / 20));
}
function drawStripesAndText(ctx, s, lines, canvasW, canvasH) {
  if (!lines.length) return;
  const stripeColor = 'rgba(0,0,0,0.6)';
  const sideMargin = s.margin;
  const bottomMargin = s.margin;
  const lineGap = s.lineGap;
  const stripeWidth = Math.max(0, canvasW - sideMargin * 2);
  let y = canvasH - bottomMargin - s.stripeHeight;
  const innerPad = Math.ceil(s.fontSize * 0.3);
  for (let i = 0; i < lines.length; i++) {
    const x = sideMargin;
    ctx.fillStyle = stripeColor;
    roundRect(ctx, x, y, stripeWidth, s.stripeHeight, 6, true, false);
    setFont(ctx, s);
    const maxTextWidth = stripeWidth - innerPad * 2;
    const wrapped = wrapText(ctx, lines[i], maxTextWidth);
    let fontSize = s.fontSize;
    let innerSpacing = Math.ceil(s.fontSize * 0.25);
    let totalTextHeight = wrapped.length * fontSize + (wrapped.length - 1) * innerSpacing;
    while (totalTextHeight > s.stripeHeight - innerPad * 2 && fontSize > 12) {
      fontSize -= 1;
      ctx.font = `${s.fontWeight} ${fontSize}px ${s.fontFamily}, -apple-system, BlinkMacSystemFont, system-ui, sans-serif`;
      innerSpacing = Math.ceil(fontSize * 0.25);
      totalTextHeight = wrapped.length * fontSize + (wrapped.length - 1) * innerSpacing;
      ctx.lineWidth = Math.max(1, Math.round(fontSize / 20));
    }
    const startY = y + (s.stripeHeight - totalTextHeight) / 2 + fontSize;
    for (let j = 0; j < wrapped.length; j++) {
      const ty = startY + j * (fontSize + innerSpacing);
      ctx.strokeText(wrapped[j], x + stripeWidth / 2, ty);
      ctx.fillText(wrapped[j], x + stripeWidth / 2, ty);
    }
    y -= (s.stripeHeight + lineGap);
    if (y < 0) break;
  }
}
function wrapText(ctx, text, maxWidth) {
  if (!text) return [];
  const result = [];
  let line = '';
  const isCJK = /[\u4e00-\u9fa5]/.test(text);
  const words = isCJK ? Array.from(text) : text.split(/(\s+)/);
  for (let i = 0; i < words.length; i++) {
    const token = words[i];
    const test = line + token;
    if (ctx.measureText(test).width <= maxWidth || line === '') {
      line = test;
    } else {
      result.push(line.trim());
      line = token.trim();
    }
  }
  if (line.trim()) result.push(line.trim());
  return result;
}
function roundRect(ctx, x, y, w, h, r, fill, stroke) {
  if (r > w / 2) r = w / 2;
  if (r > h / 2) r = h / 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}
function readLines() {
  return textInput.value
    .split(/\r?\n/)
    .map(s => s.trim())
    .filter(s => s.length > 0);
}
function updatePreview() {
  if (!imageBitmap) {
    const ctx = previewCanvas.getContext('2d');
    const w = previewCanvas.width = 800;
    const h = previewCanvas.height = 450;
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle = '#6b7280';
    ctx.font = '500 16px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('请先上传图片', w/2, h/2);
    return;
  }
  const s = getSettings();
  const maxW = 900;
  const ratio = imageNaturalWidth / imageNaturalHeight;
  const pvW = Math.min(maxW, imageNaturalWidth);
  const pvH = Math.round(pvW / ratio);
  previewCanvas.width = pvW;
  previewCanvas.height = pvH;
  const ctx = previewCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0,0,pvW,pvH);
  ctx.drawImage(imageBitmap, 0, 0, pvW, pvH);
  const lines = readLines();
  drawStripesAndText(ctx, s, lines, pvW, pvH);
}
function schedulePreview() {
  if (lastUpdateTimer) clearTimeout(lastUpdateTimer);
  lastUpdateTimer = setTimeout(updatePreview, 100);
}
async function loadImage(file) {
  const blob = await file.arrayBuffer();
  const bitmap = await createImageBitmap(new Blob([blob]));
  imageBitmap = bitmap;
  imageNaturalWidth = bitmap.width;
  imageNaturalHeight = bitmap.height;
  updatePreview();
}
function generateExportCanvas() {
  if (!imageBitmap) return null;
  const s = getSettings();
  exportCanvas = document.createElement('canvas');
  exportCanvas.width = imageNaturalWidth;
  exportCanvas.height = imageNaturalHeight;
  const ctx = exportCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(imageBitmap, 0, 0, exportCanvas.width, exportCanvas.height);
  const lines = readLines();
  drawStripesAndText(ctx, s, lines, exportCanvas.width, exportCanvas.height);
  return exportCanvas;
}
function downloadCanvas(canvas, filename = 'caption.png', type = 'image/png') {
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL(type);
  document.body.appendChild(link);
  link.click();
  link.remove();
}
function restoreState() {
  try {
    const raw = localStorage.getItem('caption_state');
    if (!raw) return;
    const s = JSON.parse(raw);
    stripeHeightInput.value = s.stripeHeight ?? stripeHeightInput.value;
    fontSizeInput.value = s.fontSize ?? fontSizeInput.value;
    fontColorInput.value = s.fontColor ?? fontColorInput.value;
    strokeColorInput.value = s.strokeColor ?? strokeColorInput.value;
    fontFamilySelect.value = s.fontFamily ?? fontFamilySelect.value;
    fontWeightSelect.value = s.fontWeight ?? fontWeightSelect.value;
    lineGapInput.value = s.lineGap ?? lineGapInput.value;
    marginInput.value = s.margin ?? marginInput.value;
    textInput.value = s.text ?? '';
  } catch {}
}
function saveState() {
  const s = getSettings();
  s.text = textInput.value;
  localStorage.setItem('caption_state', JSON.stringify(s));
}
fileInput.addEventListener('change', async () => {
  const f = fileInput.files && fileInput.files[0];
  if (!f) return;
  fileNameEl.textContent = f.name;
  await loadImage(f);
});
[stripeHeightInput, fontSizeInput, fontColorInput, strokeColorInput, fontFamilySelect, fontWeightSelect, lineGapInput, marginInput, textInput].forEach(el => {
  el.addEventListener('input', schedulePreview);
});
generateBtn.addEventListener('click', () => {
  const lines = readLines();
  if (!imageBitmap) return;
  if (!lines.length) return;
  const c = generateExportCanvas();
  if (!c) return;
  successTip.hidden = false;
  setTimeout(() => { successTip.hidden = true; }, 2000);
});
saveBtn.addEventListener('click', () => {
  if (!exportCanvas) {
    const c = generateExportCanvas();
    if (!c) return;
  }
  downloadCanvas(exportCanvas, '字幕图片.png', 'image/png');
});
window.addEventListener('beforeunload', () => saveState());
restoreState();
updatePreview();
