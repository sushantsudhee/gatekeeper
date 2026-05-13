// Returns the full setup wizard HTML as a string.
export function wizardHtml(): string {
  return /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Gatekeeper Setup</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#0a0d14;color:#e2e8f0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}
.card{background:#111827;border:1px solid #1e2d3d;border-radius:16px;width:100%;max-width:640px;overflow:hidden;box-shadow:0 24px 64px rgba(0,0,0,.6)}
.card-header{padding:28px 32px 0;border-bottom:1px solid #1e2d3d;padding-bottom:20px}
.brand{display:flex;align-items:center;gap:10px;margin-bottom:20px}
.brand-icon{width:32px;height:32px;background:linear-gradient(135deg,#2563eb,#7c3aed);border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:16px}
.brand-name{font-size:15px;font-weight:600;color:#fff}
.brand-tag{font-size:11px;color:#64748b;background:#1e2533;padding:2px 7px;border-radius:4px}
.steps{display:flex;gap:0;align-items:center}
.step{display:flex;align-items:center;gap:6px;font-size:12px;color:#475569;cursor:default;flex:1}
.step.active .step-dot{background:#2563eb;color:#fff}
.step.done .step-dot{background:#16a34a;color:#fff}
.step.done .step-dot::after{content:'✓'}
.step-dot{width:22px;height:22px;border-radius:50%;background:#1e2533;border:1.5px solid #334155;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;flex-shrink:0;transition:all .2s}
.step.active .step-dot{content:attr(data-n);border-color:#2563eb}
.step-label{color:#64748b;font-size:11px;white-space:nowrap}
.step.active .step-label{color:#93c5fd}
.step.done .step-label{color:#4ade80}
.step-line{flex:1;height:1px;background:#1e2d3d;margin:0 4px;max-width:32px}
.card-body{padding:28px 32px}
.step-pane{display:none}
.step-pane.active{display:block}
h2{font-size:20px;font-weight:700;color:#fff;margin-bottom:6px}
.subtitle{font-size:13px;color:#64748b;margin-bottom:24px;line-height:1.5}
.provider-grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-bottom:20px}
.provider-btn{background:#0f1923;border:1.5px solid #1e2d3d;border-radius:10px;padding:14px 10px;cursor:pointer;transition:all .15s;display:flex;flex-direction:column;align-items:center;gap:6px}
.provider-btn:hover{border-color:#334155;background:#141f2e}
.provider-btn.selected{border-color:#2563eb;background:#0d1f3c}
.provider-btn .icon{font-size:22px}
.provider-btn .label{font-size:12px;color:#94a3b8;font-weight:500}
.provider-btn .desc{font-size:10px;color:#475569;text-align:center}
.idp-fields{background:#0f1923;border:1px solid #1e2d3d;border-radius:10px;padding:16px;margin-top:4px}
.field{margin-bottom:14px}
.field:last-child{margin-bottom:0}
.field label{display:block;font-size:11px;color:#64748b;font-weight:600;margin-bottom:5px;letter-spacing:.5px;text-transform:uppercase}
.field input{width:100%;background:#0a0d14;border:1px solid #1e2d3d;border-radius:6px;padding:8px 12px;color:#e2e8f0;font-size:13px;outline:none;transition:border-color .15s}
.field input:focus{border-color:#2563eb}
.field input::placeholder{color:#334155}
.hint{font-size:11px;color:#475569;margin-top:5px}
.hint a{color:#3b82f6;text-decoration:none}
.path-row{display:flex;gap:8px}
.path-row input{flex:1}
.path-row button{background:#1e2533;border:1px solid #334155;border-radius:6px;padding:8px 12px;color:#94a3b8;font-size:12px;cursor:pointer;white-space:nowrap}
.path-row button:hover{background:#263348}
.tree{background:#0a0d14;border:1px solid #1e2d3d;border-radius:8px;padding:12px;margin-top:12px;max-height:220px;overflow-y:auto;font-size:12px}
.tree-item{display:flex;align-items:center;gap:6px;padding:3px 0;color:#94a3b8}
.tree-folder{color:#60a5fa;font-weight:500}
.tree-count{color:#475569;font-size:10px}
.tree-empty{color:#334155;font-style:italic}
.levels-list{display:flex;flex-direction:column;gap:8px;margin-bottom:16px}
.level-row{display:flex;align-items:center;gap:10px;background:#0f1923;border:1px solid #1e2d3d;border-radius:8px;padding:10px 14px;transition:border-color .15s}
.level-row:hover{border-color:#263348}
.level-dot{width:10px;height:10px;border-radius:50%;flex-shrink:0}
.level-name{flex:1;font-size:13px;color:#e2e8f0;font-weight:500}
.level-meta{font-size:11px;color:#475569}
.level-actions{display:flex;gap:6px}
.icon-btn{background:none;border:none;color:#475569;cursor:pointer;padding:2px 5px;border-radius:4px;font-size:13px;transition:color .15s}
.icon-btn:hover{color:#94a3b8;background:#1e2533}
.add-level-btn{display:flex;align-items:center;gap:8px;background:none;border:1.5px dashed #1e2d3d;border-radius:8px;padding:10px 14px;color:#475569;cursor:pointer;font-size:13px;width:100%;transition:all .15s}
.add-level-btn:hover{border-color:#334155;color:#64748b}
.tabs{display:flex;gap:0;border-bottom:1px solid #1e2d3d;margin-bottom:20px;overflow-x:auto}
.tab{padding:8px 16px;font-size:12px;color:#475569;cursor:pointer;border-bottom:2px solid transparent;white-space:nowrap;transition:all .15s;display:flex;align-items:center;gap:6px}
.tab.active{color:#93c5fd;border-bottom-color:#2563eb}
.tab .dot{width:8px;height:8px;border-radius:50%}
.section-label{font-size:11px;color:#64748b;font-weight:600;letter-spacing:.5px;text-transform:uppercase;margin-bottom:10px}
.pills{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;min-height:32px}
.pill{display:flex;align-items:center;gap:5px;background:#1e2533;border:1px solid #334155;border-radius:20px;padding:4px 10px;font-size:12px;color:#94a3b8}
.pill button{background:none;border:none;color:#475569;cursor:pointer;font-size:14px;line-height:1;padding:0;transition:color .15s}
.pill button:hover{color:#e2e8f0}
.pill-input-row{display:flex;gap:6px}
.pill-input{flex:1;background:#0a0d14;border:1px solid #1e2d3d;border-radius:6px;padding:7px 10px;color:#e2e8f0;font-size:12px;outline:none}
.pill-input:focus{border-color:#2563eb}
.pill-add-btn{background:#1e2533;border:1px solid #334155;border-radius:6px;padding:7px 12px;color:#94a3b8;font-size:12px;cursor:pointer}
.pill-add-btn:hover{background:#263348}
.path-section{margin-top:16px}
.path-checks{display:flex;flex-direction:column;gap:6px}
.path-check{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:6px;cursor:pointer;transition:background .15s}
.path-check:hover{background:#0f1923}
.path-check input[type=checkbox]{accent-color:#2563eb;width:14px;height:14px;cursor:pointer}
.path-check-label{font-size:12px;color:#94a3b8}
.path-check-count{font-size:10px;color:#475569;margin-left:auto}
.separator{border-color:#1e2d3d;margin:16px 0}
.review-levels{display:flex;flex-direction:column;gap:12px}
.review-level{background:#0f1923;border:1px solid #1e2d3d;border-radius:10px;padding:14px 16px}
.review-level-header{display:flex;align-items:center;gap:8px;margin-bottom:8px}
.review-level-name{font-size:14px;font-weight:600;color:#fff}
.review-level-body{font-size:12px;color:#64748b;line-height:1.8}
.review-level-body strong{color:#94a3b8}
.card-footer{padding:20px 32px;border-top:1px solid #1e2d3d;display:flex;justify-content:space-between;align-items:center}
.btn{padding:9px 20px;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;border:none;transition:all .15s}
.btn-ghost{background:none;color:#64748b;border:1px solid #1e2d3d}
.btn-ghost:hover{background:#1e2533;color:#94a3b8}
.btn-primary{background:#2563eb;color:#fff}
.btn-primary:hover{background:#1d4ed8}
.btn-primary:disabled{opacity:.4;cursor:not-allowed}
.btn-success{background:#16a34a;color:#fff}
.btn-success:hover{background:#15803d}
.alert{padding:10px 14px;border-radius:6px;font-size:12px;margin-top:12px;display:none}
.alert.info{background:#0d1f3c;border:1px solid #1e3a5f;color:#93c5fd}
.alert.error{background:#1f0d0d;border:1px solid #5f1e1e;color:#fca5a5}
.alert.success{background:#0d1f14;border:1px solid #1e5f3a;color:#86efac}
.spinner{display:inline-block;width:14px;height:14px;border:2px solid rgba(255,255,255,.3);border-top-color:#fff;border-radius:50%;animation:spin .7s linear infinite;vertical-align:middle;margin-right:6px}
@keyframes spin{to{transform:rotate(360deg)}}
</style>
</head>
<body>
<div class="card">
  <div class="card-header">
    <div class="brand">
      <div class="brand-icon">🔐</div>
      <div class="brand-name">Gatekeeper</div>
      <div class="brand-tag">Setup</div>
    </div>
    <div class="steps" id="steps">
      <div class="step active" data-step="1"><div class="step-dot" data-n="1">1</div><div class="step-label">Identity</div></div>
      <div class="step-line"></div>
      <div class="step" data-step="2"><div class="step-dot" data-n="2">2</div><div class="step-label">Knowledge Base</div></div>
      <div class="step-line"></div>
      <div class="step" data-step="3"><div class="step-dot" data-n="3">3</div><div class="step-label">Access Levels</div></div>
      <div class="step-line"></div>
      <div class="step" data-step="4"><div class="step-dot" data-n="4">4</div><div class="step-label">Configure</div></div>
      <div class="step-line"></div>
      <div class="step" data-step="5"><div class="step-dot" data-n="5">5</div><div class="step-label">Review</div></div>
    </div>
  </div>

  <div class="card-body">

    <!-- Step 1: Identity Provider -->
    <div class="step-pane active" id="pane-1">
      <h2>How do your users sign in?</h2>
      <p class="subtitle">Gatekeeper uses your existing identity provider to verify who's asking and enforce access rules automatically.</p>
      <div class="provider-grid">
        <button class="provider-btn selected" onclick="selectProvider('okta',this)">
          <span class="icon">🏢</span>
          <span class="label">Okta</span>
          <span class="desc">Enterprise SSO</span>
        </button>
        <button class="provider-btn" onclick="selectProvider('google',this)">
          <span class="icon">G</span>
          <span class="label">Google</span>
          <span class="desc">Workspace</span>
        </button>
        <button class="provider-btn" onclick="selectProvider('test',this)">
          <span class="icon">🧪</span>
          <span class="label">Test Mode</span>
          <span class="desc">Dev tokens</span>
        </button>
      </div>
      <div class="idp-fields" id="idp-okta">
        <div class="field">
          <label>Okta Domain</label>
          <input id="okta-domain" type="text" placeholder="yourcompany.okta.com" oninput="onOktaDomain(this.value)">
        </div>
        <div class="field">
          <label>Client ID</label>
          <input id="okta-client-id" type="text" placeholder="0oaXXXXXXXXXXXXX">
          <div class="hint">Okta Admin → Applications → your app → Client ID. <a href="https://developer.okta.com/docs/guides/implement-pkce/" target="_blank">Setup guide →</a></div>
        </div>
      </div>
      <div class="idp-fields" id="idp-google" style="display:none">
        <div class="field">
          <label>Google Workspace Domain</label>
          <input id="google-domain" type="text" placeholder="yourcompany.com">
          <div class="hint">Users with @yourcompany.com Google accounts will authenticate via Google OAuth.</div>
        </div>
        <div class="field">
          <label>OAuth Client ID</label>
          <input id="google-client-id" type="text" placeholder="XXXXXXX.apps.googleusercontent.com">
          <div class="hint">Google Cloud Console → APIs &amp; Services → Credentials</div>
        </div>
      </div>
      <div class="idp-fields" id="idp-test" style="display:none">
        <div class="alert info" style="display:block">Test mode uses pre-generated JWT tokens from <code>scripts/test-tokens.json</code>. Run <code>bun run scripts/generate-tokens.ts</code> to create them. Swap to Okta or Google when you're ready for production.</div>
      </div>
    </div>

    <!-- Step 2: Knowledge Base -->
    <div class="step-pane" id="pane-2">
      <h2>Where is your knowledge base?</h2>
      <p class="subtitle">Point Gatekeeper at your docs folder. It indexes all <code>.md</code> files and watches for changes automatically.</p>
      <div class="field">
        <label>KB Path</label>
        <div class="path-row">
          <input id="kb-path" type="text" placeholder="/path/to/docs" value="./docs">
          <button onclick="scanKb()">Scan</button>
        </div>
      </div>
      <div class="tree" id="kb-tree"><div class="tree-empty">Enter a path and click Scan to preview your knowledge base.</div></div>
      <div class="alert" id="kb-alert"></div>
    </div>

    <!-- Step 3: Access Levels -->
    <div class="step-pane" id="pane-3">
      <h2>Define access levels</h2>
      <p class="subtitle">Create groups of users with different access rights — like sharing settings in Google Drive. Each level gets its own set of allowed documents.</p>
      <div class="levels-list" id="levels-list"></div>
      <button class="add-level-btn" onclick="addLevel()">
        <span style="font-size:16px">+</span> Add access level
      </button>
      <div class="alert" id="levels-alert"></div>
    </div>

    <!-- Step 4: Configure each level -->
    <div class="step-pane" id="pane-4">
      <h2>Configure access levels</h2>
      <p class="subtitle">For each level, specify who belongs to it and what they can read.</p>
      <div class="tabs" id="config-tabs"></div>
      <div id="config-panes"></div>
    </div>

    <!-- Step 5: Review -->
    <div class="step-pane" id="pane-5">
      <h2>Review your configuration</h2>
      <p class="subtitle">Everything looks good? Click Save to write your config and start Gatekeeper.</p>
      <div class="review-levels" id="review-body"></div>
      <div class="alert" id="save-alert"></div>
    </div>

  </div>

  <div class="card-footer">
    <button class="btn btn-ghost" id="btn-back" onclick="goBack()" style="visibility:hidden">← Back</button>
    <button class="btn btn-primary" id="btn-next" onclick="goNext()">Continue →</button>
  </div>
</div>

<script>
// ── State ────────────────────────────────────────────────────────────────────
const state = {
  step: 1,
  provider: 'okta',
  oktaDomain: '', oktaClientId: '',
  googleDomain: '', googleClientId: '',
  kbPath: './docs',
  kbTree: null,
  levels: [],          // [{ id, name, color, members[], allowPaths[], allowTags[], denyTags[] }]
  activeConfigTab: 0,
};

const COLORS = ['#2563eb','#16a34a','#d97706','#dc2626','#7c3aed','#0891b2','#db2777'];

// ── Helpers ──────────────────────────────────────────────────────────────────
function uid() { return Math.random().toString(36).slice(2,9); }
function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

// ── Navigation ───────────────────────────────────────────────────────────────
function updateStepUI() {
  document.querySelectorAll('.step').forEach(el => {
    const n = +el.dataset.step;
    el.classList.toggle('active', n === state.step);
    el.classList.toggle('done', n < state.step);
  });
  document.querySelectorAll('.step-pane').forEach(el => {
    const n = +el.id.split('-')[1];
    el.classList.toggle('active', n === state.step);
  });
  document.getElementById('btn-back').style.visibility = state.step > 1 ? 'visible' : 'hidden';
  const nextBtn = document.getElementById('btn-next');
  if (state.step === 5) {
    nextBtn.textContent = '💾 Save & Launch';
    nextBtn.className = 'btn btn-success';
  } else {
    nextBtn.textContent = 'Continue →';
    nextBtn.className = 'btn btn-primary';
  }
}

function goBack() { if (state.step > 1) { state.step--; updateStepUI(); } }

function goNext() {
  if (!validateStep(state.step)) return;
  if (state.step === 5) { saveConfig(); return; }
  if (state.step === 3) renderConfigTabs();
  if (state.step === 4) renderReview();
  state.step++;
  updateStepUI();
}

function validateStep(n) {
  hideAlert('kb-alert'); hideAlert('levels-alert'); hideAlert('save-alert');
  if (n === 1) {
    if (state.provider === 'okta' && (!state.oktaDomain || !state.oktaClientId)) {
      return showAlert('kb-alert','error','Enter your Okta domain and Client ID to continue.'), false;
    }
    if (state.provider === 'google' && !state.googleDomain) {
      return showAlert('kb-alert','error','Enter your Google Workspace domain.'), false;
    }
  }
  if (n === 2 && !state.kbTree) {
    return showAlert('kb-alert','error','Scan your knowledge base path first.'), false;
  }
  if (n === 3 && state.levels.length === 0) {
    return showAlert('levels-alert','error','Add at least one access level.'), false;
  }
  return true;
}

// ── Step 1: Provider ─────────────────────────────────────────────────────────
function selectProvider(p, btn) {
  state.provider = p;
  document.querySelectorAll('.provider-btn').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
  ['okta','google','test'].forEach(id => {
    document.getElementById('idp-' + id).style.display = id === p ? 'block' : 'none';
  });
}

function onOktaDomain(val) {
  state.oktaDomain = val;
  document.getElementById('okta-domain').value = val;
}

document.getElementById('okta-domain').addEventListener('input', e => { state.oktaDomain = e.target.value; });
document.getElementById('okta-client-id').addEventListener('input', e => { state.oktaClientId = e.target.value; });
document.getElementById('google-domain').addEventListener('input', e => { state.googleDomain = e.target.value; });
document.getElementById('google-client-id').addEventListener('input', e => { state.googleClientId = e.target.value; });

// ── Step 2: KB Tree ───────────────────────────────────────────────────────────
document.getElementById('kb-path').addEventListener('input', e => { state.kbPath = e.target.value; });

async function scanKb() {
  const path = document.getElementById('kb-path').value.trim();
  if (!path) return;
  state.kbPath = path;
  const treeEl = document.getElementById('kb-tree');
  treeEl.innerHTML = '<div class="tree-empty"><span class="spinner"></span>Scanning...</div>';
  try {
    const res = await fetch('/api/kb-tree?path=' + encodeURIComponent(path));
    if (!res.ok) throw new Error(await res.text());
    const tree = await res.json();
    state.kbTree = tree;
    treeEl.innerHTML = renderTree(tree.children, 0);
    if (tree.fileCount === 0) {
      treeEl.innerHTML = '<div class="tree-empty">No .md files found in that path.</div>';
    }
  } catch(e) {
    treeEl.innerHTML = '<div class="tree-empty">Error: ' + esc(e.message) + '</div>';
  }
}

function renderTree(nodes, depth) {
  if (!nodes || nodes.length === 0) return '';
  return nodes.map(n => {
    const pad = '&nbsp;'.repeat(depth * 3);
    if (n.type === 'folder') {
      return pad + '<div class="tree-item"><span class="tree-folder">📁 ' + esc(n.name) + '/</span><span class="tree-count">' + n.fileCount + ' files</span></div>'
        + renderTree(n.children, depth + 1);
    }
    const tags = n.tags.length ? ' <span style="color:#475569">[' + n.tags.join(', ') + ']</span>' : '';
    return pad + '<div class="tree-item">📄 ' + esc(n.name) + tags + '</div>';
  }).join('');
}

// Auto-scan on load if path is pre-filled
window.addEventListener('load', () => { if (document.getElementById('kb-path').value) scanKb(); });

// ── Step 3: Levels ────────────────────────────────────────────────────────────
function renderLevelsList() {
  const el = document.getElementById('levels-list');
  if (state.levels.length === 0) { el.innerHTML = ''; return; }
  el.innerHTML = state.levels.map((l,i) => \`
    <div class="level-row">
      <span class="level-dot" style="background:\${l.color}"></span>
      <span class="level-name">\${esc(l.name)}</span>
      <span class="level-meta">\${l.members.length} member\${l.members.length!==1?'s':''} · \${l.allowPaths.length} path\${l.allowPaths.length!==1?'s':''}</span>
      <div class="level-actions">
        <button class="icon-btn" onclick="removeLevel(\${i})">✕</button>
      </div>
    </div>
  \`).join('');
}

function addLevel() {
  const name = prompt('Access level name (e.g. Engineering, Sales, HR):');
  if (!name || !name.trim()) return;
  const level = {
    id: uid(), name: name.trim(),
    color: COLORS[state.levels.length % COLORS.length],
    members: [], allowPaths: [], allowTags: [], denyTags: [],
  };
  // Auto-suggest paths that match the level name
  if (state.kbTree) {
    const slug = name.toLowerCase().replace(/\\s+/g,'-');
    state.kbTree.children?.forEach(n => {
      if (n.type === 'folder' && n.name.toLowerCase().includes(slug.split('-')[0])) {
        level.allowPaths.push(n.path + '/**');
      }
    });
  }
  state.levels.push(level);
  renderLevelsList();
}

function removeLevel(i) {
  state.levels.splice(i, 1);
  renderLevelsList();
}

// ── Step 4: Configure tabs ───────────────────────────────────────────────────
function renderConfigTabs() {
  state.activeConfigTab = 0;
  const tabs = document.getElementById('config-tabs');
  const panes = document.getElementById('config-panes');
  tabs.innerHTML = state.levels.map((l,i) => \`
    <div class="tab \${i===0?'active':''}" onclick="switchConfigTab(\${i})">
      <span class="dot" style="background:\${l.color}"></span>\${esc(l.name)}
    </div>
  \`).join('');
  panes.innerHTML = state.levels.map((l,i) => renderConfigPane(l,i)).join('');
}

function switchConfigTab(i) {
  state.activeConfigTab = i;
  document.querySelectorAll('#config-tabs .tab').forEach((t,j) => t.classList.toggle('active',j===i));
  document.querySelectorAll('.config-pane').forEach((p,j) => p.style.display = j===i ? 'block' : 'none');
}

function renderConfigPane(level, idx) {
  const folderPaths = state.kbTree ? getFolderPaths(state.kbTree) : [];
  const pathChecks = folderPaths.map(fp => {
    const glob = fp.path + '/**';
    const checked = level.allowPaths.includes(glob) ? 'checked' : '';
    return \`<label class="path-check">
      <input type="checkbox" \${checked} onchange="togglePath(\${idx},'\${esc(glob)}',this.checked)">
      <span class="path-check-label">📁 \${esc(fp.path)}/</span>
      <span class="path-check-count">\${fp.fileCount} files</span>
    </label>\`;
  }).join('');

  return \`<div class="config-pane" style="display:\${idx===0?'block':'none'}">
    <div class="section-label">Members</div>
    <div class="hint" style="margin-bottom:10px">Add email addresses, @domain wildcards, or Okta group names</div>
    <div class="pills" id="pills-\${idx}">\${level.members.map((m,mi) => pilHtml(m,idx,mi)).join('')}</div>
    <div class="pill-input-row">
      <input class="pill-input" id="pill-input-\${idx}" placeholder="alice@company.com or *@company.com" onkeydown="pillKeydown(event,\${idx})">
      <button class="pill-add-btn" onclick="addMember(\${idx})">Add</button>
    </div>
    <hr class="separator">
    <div class="path-section">
      <div class="section-label">Can access</div>
      <div class="path-checks">\${pathChecks || '<div style="color:#475569;font-size:12px">No folders found — go back and scan your KB path.</div>'}</div>
      <div style="margin-top:12px">
        <div class="section-label" style="margin-bottom:8px">Or by tag</div>
        <div class="pills" id="tag-pills-\${idx}">\${level.allowTags.map((t,ti) => tagPillHtml(t,idx,ti)).join('')}</div>
        <div class="pill-input-row">
          <input class="pill-input" id="tag-input-\${idx}" placeholder="e.g. confidential" onkeydown="tagKeydown(event,\${idx})">
          <button class="pill-add-btn" onclick="addTag(\${idx})">Add</button>
        </div>
      </div>
    </div>
  </div>\`;
}

function pilHtml(m, idx, mi) {
  return \`<span class="pill">\${esc(m)}<button onclick="removeMember(\${idx},\${mi})">×</button></span>\`;
}
function tagPillHtml(t, idx, ti) {
  return \`<span class="pill" style="border-color:#334155;color:#64748b">\${esc(t)}<button onclick="removeTag(\${idx},\${ti})">×</button></span>\`;
}

function getFolderPaths(tree) {
  const result = [];
  (tree.children || []).forEach(n => {
    if (n.type === 'folder') result.push({ path: n.path, fileCount: n.fileCount });
  });
  return result;
}

function togglePath(idx, glob, checked) {
  const level = state.levels[idx];
  if (checked) { if (!level.allowPaths.includes(glob)) level.allowPaths.push(glob); }
  else { level.allowPaths = level.allowPaths.filter(p => p !== glob); }
}

function addMember(idx) {
  const input = document.getElementById('pill-input-' + idx);
  const val = input.value.trim();
  if (!val) return;
  if (!state.levels[idx].members.includes(val)) {
    state.levels[idx].members.push(val);
    const pills = document.getElementById('pills-' + idx);
    const mi = state.levels[idx].members.length - 1;
    pills.insertAdjacentHTML('beforeend', pilHtml(val, idx, mi));
  }
  input.value = '';
}

function removeMember(idx, mi) {
  state.levels[idx].members.splice(mi, 1);
  document.getElementById('pills-' + idx).innerHTML =
    state.levels[idx].members.map((m,i) => pilHtml(m,idx,i)).join('');
}

function pillKeydown(e, idx) { if (e.key === 'Enter') addMember(idx); }

function addTag(idx) {
  const input = document.getElementById('tag-input-' + idx);
  const val = input.value.trim();
  if (!val) return;
  if (!state.levels[idx].allowTags.includes(val)) {
    state.levels[idx].allowTags.push(val);
    const pills = document.getElementById('tag-pills-' + idx);
    const ti = state.levels[idx].allowTags.length - 1;
    pills.insertAdjacentHTML('beforeend', tagPillHtml(val, idx, ti));
  }
  input.value = '';
}

function removeTag(idx, ti) {
  state.levels[idx].allowTags.splice(ti, 1);
  document.getElementById('tag-pills-' + idx).innerHTML =
    state.levels[idx].allowTags.map((t,i) => tagPillHtml(t,idx,i)).join('');
}

function tagKeydown(e, idx) { if (e.key === 'Enter') addTag(idx); }

// ── Step 5: Review ────────────────────────────────────────────────────────────
function renderReview() {
  document.getElementById('review-body').innerHTML = state.levels.map(l => \`
    <div class="review-level">
      <div class="review-level-header">
        <span class="level-dot" style="background:\${l.color}"></span>
        <span class="review-level-name">\${esc(l.name)}</span>
      </div>
      <div class="review-level-body">
        <strong>Members:</strong> \${l.members.length ? l.members.map(esc).join(', ') : '<span style="color:#dc2626">None — add members in the previous step</span>'}<br>
        <strong>Can read:</strong> \${[...l.allowPaths,...l.allowTags.map(t=>'tag:'+t)].join(', ') || '<span style="color:#dc2626">Nothing — select folders or tags in the previous step</span>'}
      </div>
    </div>
  \`).join('');
}

// ── Save ─────────────────────────────────────────────────────────────────────
async function saveConfig() {
  const btn = document.getElementById('btn-next');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span>Saving…';
  hideAlert('save-alert');

  const payload = {
    identity: buildIdentityPayload(),
    kbPath: state.kbPath,
    accessLevels: state.levels,
    adminEmails: [],
  };

  try {
    const res = await fetch('/api/config', { method: 'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    if (!res.ok) throw new Error(await res.text());
    showAlert('save-alert','success','✓ Configuration saved. Redirecting to Gatekeeper...');
    setTimeout(() => { window.location.href = '/'; }, 1500);
  } catch(e) {
    showAlert('save-alert','error','Save failed: ' + e.message);
    btn.disabled = false;
    btn.innerHTML = '💾 Save & Launch';
  }
}

function buildIdentityPayload() {
  if (state.provider === 'okta') {
    const d = state.oktaDomain.replace(/\\/+$/, '');
    return {
      provider: 'okta', domain: d, clientId: state.oktaClientId,
      jwksUri: 'https://' + d + '/oauth2/default/v1/keys',
      issuer: 'https://' + d + '/oauth2/default',
      audience: state.oktaClientId,
      identityClaim: 'email',
    };
  }
  if (state.provider === 'google') {
    return {
      provider: 'google', domain: state.googleDomain, clientId: state.googleClientId,
      jwksUri: 'https://www.googleapis.com/oauth2/v3/certs',
      audience: state.googleClientId,
      identityClaim: 'email',
    };
  }
  return {
    provider: 'test',
    jwksUri: 'http://localhost:4456/.well-known/jwks.json',
    audience: 'https://gatekeeper.local',
    identityClaim: 'email',
  };
}

// ── Alerts ────────────────────────────────────────────────────────────────────
function showAlert(id, type, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = 'alert ' + type;
  el.textContent = msg;
  el.style.display = 'block';
}
function hideAlert(id) {
  const el = document.getElementById(id);
  if (el) el.style.display = 'none';
}

updateStepUI();
</script>
</body>
</html>`;
}
