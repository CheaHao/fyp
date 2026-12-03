// Shared Canvas helpers for UML state diagrams (used by *-state-diagram.html).
let ctx;

function initState(canvasId) {
  const canvas = document.getElementById(canvasId);
  ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = 'black';
  ctx.lineWidth = 1.5;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
}

function initialNode(x, y) {
  ctx.beginPath();
  ctx.arc(x, y, 16, 0, Math.PI * 2);
  ctx.fillStyle = 'black';
  ctx.fill();
}

function finalNode(x, y) {
  ctx.beginPath();
  ctx.arc(x, y, 16, 0, Math.PI * 2);
  ctx.strokeStyle = 'black';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 10, 0, Math.PI * 2);
  ctx.fillStyle = 'black';
  ctx.fill();
}

// Rounded-rectangle state. Returns the box width so callers can attach loops.
function stateBox(cx, cy, text) {
  ctx.font = '13px Arial';
  const w = ctx.measureText(text).width + 40;
  const h = 38;
  const r = 9;
  const x = cx - w / 2;
  const y = cy - h / 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fillStyle = 'white';
  ctx.fill();
  ctx.strokeStyle = 'black';
  ctx.stroke();
  ctx.fillStyle = 'black';
  ctx.fillText(text, cx, cy);
  return w;
}

function head(x, y, angle) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - 9 * Math.cos(angle - 0.4), y - 9 * Math.sin(angle - 0.4));
  ctx.lineTo(x - 9 * Math.cos(angle + 0.4), y - 9 * Math.sin(angle + 0.4));
  ctx.closePath();
  ctx.fillStyle = 'black';
  ctx.fill();
}

// Vertical arrow pointing down.
function arrowV(x, y1, y2) {
  ctx.beginPath();
  ctx.moveTo(x, y1);
  ctx.lineTo(x, y2);
  ctx.strokeStyle = 'black';
  ctx.stroke();
  head(x, y2, Math.PI / 2);
}

// Two-line transition label centered on a vertical arrow:
// line1 = input (underlined), line2 = output.
function transLabel(x, y, line1, line2) {
  ctx.font = '12px Arial';
  const w1 = ctx.measureText(line1).width;
  const w2 = ctx.measureText(line2).width;
  const w = Math.max(w1, w2) + 10;
  ctx.fillStyle = 'white';
  ctx.fillRect(x - w / 2, y - 10, w, 38);
  ctx.fillStyle = 'black';
  ctx.fillText(line1, x, y);
  ctx.beginPath();
  ctx.moveTo(x - w1 / 2, y + 8);
  ctx.lineTo(x + w1 / 2, y + 8);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'black';
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.fillText(line2, x, y + 18);
}

// Self-transition loop on the right side of a state box, label up-right.
function selfLoop(cx, cy, boxW, line1, line2) {
  const sx = cx + boxW / 2;
  ctx.beginPath();
  ctx.moveTo(sx, cy + 4);
  ctx.bezierCurveTo(sx + 110, cy + 18, sx + 125, cy - 95, sx - 22, cy - 21);
  ctx.strokeStyle = 'black';
  ctx.stroke();
  head(sx - 22, cy - 21, Math.PI - 0.5);

  ctx.font = '12px Arial';
  const lx = sx + 88;
  const ly = cy - 78;
  const w1 = ctx.measureText(line1).width;
  ctx.fillStyle = 'black';
  ctx.fillText(line1, lx, ly);
  ctx.beginPath();
  ctx.moveTo(lx - w1 / 2, ly + 8);
  ctx.lineTo(lx + w1 / 2, ly + 8);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.fillText(line2, lx, ly + 18);
}
