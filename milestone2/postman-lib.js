// Shared renderer that mimics the Postman Collection Runner results UI.
// Each snapshot HTML defines a `requests` array and calls renderRun(requests).

const GLOBAL_STATS = {
  source: 'Runner',
  environment: 'ValueTrack Local',
  iterations: '1',
  duration: '4s 213ms',
  allTests: '141',
  avgResp: '107 ms',
  passed: '141',
};

const METHOD_COLORS = {
  GET: '#007F31',
  POST: '#AD7A03',
  PATCH: '#7E57C2',
  DELETE: '#C62828',
};

const CSS = `
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    font-family: 'Segoe UI', Arial, sans-serif;
    background: #ffffff;
    color: #212121;
    padding: 24px 28px;
  }
  .summary {
    background: #fafafa;
    border: 1px solid #ededed;
    border-radius: 4px;
    display: flex;
    gap: 64px;
    padding: 14px 22px;
    margin-bottom: 0;
  }
  .summary .stat .label {
    font-size: 11px;
    color: #6b6b6b;
    margin-bottom: 5px;
  }
  .summary .stat .value {
    font-size: 13px;
    color: #212121;
  }
  .tabs {
    display: flex;
    align-items: center;
    gap: 26px;
    padding: 14px 6px 10px 6px;
    border-bottom: 1px solid #ededed;
    margin-bottom: 10px;
    font-size: 12.5px;
  }
  .tabs .tab { color: #6b6b6b; }
  .tabs .tab.active {
    color: #212121;
    font-weight: 600;
    border-bottom: 2px solid #ff6c37;
    padding-bottom: 8px;
    margin-bottom: -11px;
  }
  .tabs .spacer { flex: 1; }
  .tabs .view-summary {
    color: #1663bb;
    font-size: 12px;
    text-decoration: underline;
    cursor: pointer;
  }
  .request { margin: 22px 0 6px 0; }
  .req-head {
    display: flex;
    align-items: baseline;
  }
  .req-method {
    font-size: 11.5px;
    font-weight: 700;
    letter-spacing: 0.3px;
    margin-right: 9px;
  }
  .req-name { font-size: 13px; color: #212121; font-weight: 500; }
  .req-meta {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 12px;
    color: #6b6b6b;
  }
  .req-meta .dot { color: #c4c4c4; font-size: 9px; }
  .status-badge {
    background: #e8f3ec;
    color: #007f31;
    font-size: 11.5px;
    font-weight: 600;
    border-radius: 3px;
    padding: 2px 9px;
  }
  .req-url {
    font-size: 12px;
    color: #6b6b6b;
    margin: 4px 0 8px 0;
  }
  .assertions {
    border-left: 3px solid #6bbf85;
    margin-left: 2px;
  }
  .assertion {
    display: flex;
    align-items: baseline;
    padding: 4.5px 0 4.5px 14px;
  }
  .assertion .pass {
    font-size: 10.5px;
    font-weight: 600;
    color: #007f31;
    letter-spacing: 0.4px;
    width: 44px;
    flex-shrink: 0;
  }
  .assertion .text { font-size: 12px; color: #494949; }
`;

function renderRun(requests) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const s = GLOBAL_STATS;
  const stats = [
    ['Source', s.source],
    ['Environment', s.environment],
    ['Iterations', s.iterations],
    ['Duration', s.duration],
    ['All tests', s.allTests],
    ['Avg. Resp. Time', s.avgResp],
  ];

  let html = '<div class="summary">';
  for (const [label, value] of stats) {
    html += `<div class="stat"><div class="label">${label}</div><div class="value">${value}</div></div>`;
  }
  html += '</div>';

  html += `<div class="tabs">
    <span class="tab active">All Tests</span>
    <span class="tab">Passed (${s.passed})</span>
    <span class="tab">Failed (0)</span>
    <span class="tab">Skipped (0)</span>
    <span class="spacer"></span>
    <span class="view-summary">View Summary</span>
  </div>`;

  for (const req of requests) {
    const color = METHOD_COLORS[req.method] || '#212121';
    html += `<div class="request">
      <div class="req-head">
        <span class="req-method" style="color:${color}">${req.method}</span>
        <span class="req-name">${req.name}</span>
        <span class="req-meta">
          <span class="status-badge">${req.status}</span>
          <span class="dot">&#9679;</span>
          <span>${req.time} ms</span>
          <span class="dot">&#9679;</span>
          <span>${req.size}</span>
        </span>
      </div>
      <div class="req-url">${req.url}</div>
      <div class="assertions">`;
    for (const a of req.tests) {
      html += `<div class="assertion"><span class="pass">PASS</span><span class="text">${a}</span></div>`;
    }
    html += '</div></div>';
  }

  document.body.innerHTML = html;
}
