// Renders a Postman request editor (Scripts tab) lookalike.
// Each HTML file calls renderScriptEditor({ name, method, url, startLine, code }).

const SCRIPT_CSS = `
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Segoe UI', Arial, sans-serif; background: #fff; color: #212121; }
  .frame { border: 1px solid #e0e0e0; }
  .crumb-bar {
    display: flex; align-items: center;
    padding: 9px 14px; border-bottom: 1px solid #ededed; font-size: 12px;
  }
  .crumb-bar .icon {
    width: 16px; height: 16px; border-radius: 3px; background: #ff6c37;
    color: #fff; font-size: 9px; font-weight: 700; display: inline-flex;
    align-items: center; justify-content: center; margin-right: 7px;
  }
  .crumb-bar .crumb { color: #6b6b6b; }
  .crumb-bar .crumb b { color: #212121; font-weight: 600; }
  .crumb-bar .spacer { flex: 1; }
  .crumb-bar .save { color: #6b6b6b; margin-right: 14px; }
  .crumb-bar .save::before { content: '\\1F5AB'; margin-right: 4px; }
  .crumb-bar .share { color: #6b6b6b; }
  .req-bar { display: flex; align-items: center; padding: 10px 14px; gap: 0; }
  .method {
    color: #ad7a03; font-weight: 700; font-size: 12px; letter-spacing: 0.3px;
    border: 1px solid #e0e0e0; border-right: none; border-radius: 4px 0 0 4px;
    padding: 8px 12px; display: flex; align-items: center; gap: 6px;
  }
  .method .caret { color: #9e9e9e; font-size: 9px; }
  .url {
    flex: 1; border: 1px solid #e0e0e0; border-radius: 0 4px 4px 0;
    padding: 8px 12px; font-size: 12.5px; color: #212121;
  }
  .send {
    background: #0265d2; color: #fff; font-size: 13px; font-weight: 600;
    border-radius: 4px; padding: 8px 22px; margin-left: 10px;
    display: flex; align-items: center; gap: 8px;
  }
  .send .caret { font-size: 9px; opacity: 0.85; }
  .tab-bar {
    display: flex; align-items: center; gap: 22px;
    padding: 0 14px; border-bottom: 1px solid #ededed; font-size: 12px;
  }
  .tab-bar .tab { color: #6b6b6b; padding: 9px 2px; }
  .tab-bar .tab.active {
    color: #212121; font-weight: 600; border-bottom: 2px solid #ff6c37;
  }
  .tab-bar .spacer { flex: 1; }
  .tab-bar .cookies { color: #1663bb; font-size: 12px; }
  .work { display: flex; min-height: 540px; }
  .side { width: 128px; border-right: 1px solid #ededed; padding-top: 10px; font-size: 12px; }
  .side .item { padding: 7px 12px; color: #6b6b6b; }
  .side .item.active { background: #f5f5f5; color: #212121; border-left: 2px solid #ff6c37; }
  .editor { flex: 1; padding: 10px 0; font-family: Consolas, 'Courier New', monospace; font-size: 12px; }
  .line { display: flex; line-height: 19px; }
  .ln {
    width: 44px; flex-shrink: 0; text-align: right; padding-right: 14px;
    color: #b0b0b0; user-select: none;
  }
  .code { white-space: pre; color: #383a42; }
  .tok-str { color: #c41a16; }
  .tok-kw { color: #a626a4; }
  .tok-num { color: #986801; }
  .tok-com { color: #a0a1a7; font-style: italic; }
  .editor-foot {
    display: flex; justify-content: flex-end; gap: 18px;
    padding: 8px 16px; font-size: 11.5px; color: #6b6b6b;
    border-top: 1px solid #f5f5f5;
  }
`;

const KEYWORDS = /\b(function|const|let|var|try|catch|if|else|return|new|typeof)\b/g;

function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function highlight(line) {
  // split out strings first so keywords inside them stay untouched
  const parts = line.split(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g);
  let out = '';
  for (const part of parts) {
    if (/^["']/.test(part)) {
      out += `<span class="tok-str">${esc(part)}</span>`;
    } else {
      let t = esc(part);
      t = t.replace(/\/\/.*$/g, m => `<span class="tok-com">${m}</span>`);
      t = t.replace(KEYWORDS, '<span class="tok-kw">$1</span>');
      t = t.replace(/\b(\d+)\b/g, '<span class="tok-num">$1</span>');
      out += t;
    }
  }
  return out;
}

function renderScriptEditor(opts) {
  const style = document.createElement('style');
  style.textContent = SCRIPT_CSS;
  document.head.appendChild(style);

  const start = opts.startLine || 1;
  const lines = opts.code.replace(/^\n+|\n+$/g, '').split('\n');
  let codeHtml = '';
  lines.forEach((l, i) => {
    codeHtml += `<div class="line"><span class="ln">${start + i}</span><span class="code">${highlight(l)}</span></div>`;
  });

  document.body.innerHTML = `
  <div class="frame">
    <div class="crumb-bar">
      <span class="icon">VT</span>
      <span class="crumb">ValueTrack / <b>${opts.name}</b></span>
      <span class="spacer"></span>
      <span class="save">Save</span><span class="save" style="margin-right:0">&#9662;</span>
      <span class="share" style="margin-left:14px">Share</span>
    </div>
    <div class="req-bar">
      <span class="method">${opts.method} <span class="caret">&#9662;</span></span>
      <span class="url">${opts.url}</span>
      <span class="send">Send <span class="caret">&#9662;</span></span>
    </div>
    <div class="tab-bar">
      <span class="tab">Params</span>
      <span class="tab">Authorization</span>
      <span class="tab">Headers (8)</span>
      <span class="tab">Body</span>
      <span class="tab active">Scripts</span>
      <span class="tab">Settings</span>
      <span class="spacer"></span>
      <span class="cookies">Cookies</span>
    </div>
    <div class="work">
      <div class="side">
        <div class="item">Pre-request</div>
        <div class="item active">Post-response &#9656;</div>
      </div>
      <div style="flex:1; display:flex; flex-direction:column;">
        <div class="editor">${codeHtml}</div>
        <div class="editor-foot"><span>&#128230; Packages</span><span>&lt;/&gt; Snippets</span></div>
      </div>
    </div>
  </div>`;
}
