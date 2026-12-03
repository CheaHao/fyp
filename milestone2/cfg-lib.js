// Shared canvas helpers for control flow graphs
let ctx;

function initCFG(canvasId) {
  const canvas = document.getElementById(canvasId);
  ctx = canvas.getContext('2d');
  ctx.lineWidth = 1.5;
}

function circle(x, y, text) {
  ctx.beginPath();
  ctx.arc(x, y, 26, 0, Math.PI * 2);
  ctx.strokeStyle = 'black';
  ctx.stroke();
  ctx.fillStyle = 'white';
  ctx.fill();
  ctx.fillStyle = 'black';
  ctx.font = '12px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function arrowHead(x, y, angle) {
  const headLen = 10;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - headLen * Math.cos(angle - Math.PI / 7), y - headLen * Math.sin(angle - Math.PI / 7));
  ctx.lineTo(x - headLen * Math.cos(angle + Math.PI / 7), y - headLen * Math.sin(angle + Math.PI / 7));
  ctx.closePath();
  ctx.fillStyle = 'black';
  ctx.fill();
}

function arrow(x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = 'black';
  ctx.stroke();
  arrowHead(x2, y2, Math.atan2(y2 - y1, x2 - x1));
}

function curvedArrow(points) {
  // points: [[x0,y0],[cx,cy],[x1,y1]] quadratic curve
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  ctx.quadraticCurveTo(points[1][0], points[1][1], points[2][0], points[2][1]);
  ctx.strokeStyle = 'black';
  ctx.stroke();
  const last = points[2];
  const prev = points[1];
  arrowHead(last[0], last[1], Math.atan2(last[1] - prev[1], last[0] - prev[0]));
}

function label(text, x, y, align = 'left') {
  ctx.fillStyle = 'black';
  ctx.font = '12px Arial';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function labelOnLine(text, x, y) {
  ctx.font = '12px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + 4;
  ctx.fillStyle = 'white';
  ctx.fillRect(x - w / 2, y - 8, w, 16);
  ctx.fillStyle = 'black';
  ctx.fillText(text, x, y);
}
