// The isolated analyzer frame asks its React parent to make authenticated requests.
function analyzerFetch(path, options = {}) {
  if (window.parent === window) return fetch(path, options);
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    function cancel() {
      clearTimeout(timeout);
      channel.port1.postMessage('cancel');
      channel.port1.close();
      reject(new DOMException('Analysis stopped. A pending GitHub request may finish before cancellation.', 'AbortError'));
    }
    const timeout = setTimeout(cancel, 120000);
    options.signal?.addEventListener('abort', cancel, {once:true});
    channel.port1.onmessage = ({data}) => {
      if (data.progress) {
        if (options.onProgress) options.onProgress(data.progress);
        else updateProgress(data.progress);
        return;
      }
      options.signal?.removeEventListener('abort', cancel);
      clearTimeout(timeout);
      channel.port1.close();
      resolve(new Response(data.body, {status: data.status}));
    };
    window.parent.postMessage({kind: 'analyzer-api', path, method: options.method, body: options.body},
      new URL(document.URL).origin, [channel.port2]);
  });
}

/**
 * Explain My Codebase — Frontend Controller
 */

// Initialize Mermaid with clean neutral theme
if (window.mermaid) mermaid.initialize({
  startOnLoad: false,
  theme: 'neutral',
  themeVariables: {
    primaryColor: '#EBF2ED',
    primaryTextColor: '#1C1F1D',
    primaryBorderColor: '#4A6B56',
    lineColor: '#4A6B56',
    secondaryColor: '#F5F4EE',
    tertiaryColor: '#FFFFFF',
    fontFamily: 'Inter, -apple-system, sans-serif',
    fontSize: '16px',
  },
  securityLevel: 'strict',
});

// Escape untrusted repository and user text before inserting into HTML.
function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function renderMarkdown(value) {
  // Fail closed when the sanitizer or markdown CDN is unavailable.
  if (!window.DOMPurify || !window.marked) return escapeHTML(value).replace(/\n/g, '<br>');
  return DOMPurify.sanitize(marked.parse(String(value ?? '')), {
    ALLOWED_TAGS: ['p','br','code','pre','strong','em','b','i','del','ul','ol','li','h1','h2','h3','h4','blockquote','table','thead','tbody','tr','th','td','hr'],
    ALLOWED_ATTR: ['class'], ALLOW_DATA_ATTR:false
  });
}

// App State
const state = {
  repoId: null,
  repoName: null,
  fileTree: null,
  architecture: null,
  diagramMode: 'flow', // 'flow' | 'seq'
  activeFilter: 'all',
  searchQuery: '',
  activeFilePath: null,
  chatHistory: [],
  isProcessing: false,
};

// DOM Elements
const elements = {
  landingView: document.getElementById('landingView'),
  workspaceView: document.getElementById('workspaceView'),
  topSearchBar: document.getElementById('topSearchBar'),
  heroRepoInput: document.getElementById('heroRepoInput'),
  heroAnalyzeBtn: document.getElementById('heroAnalyzeBtn'),
  repoInput: document.getElementById('repoInput'),
  analyzeBtn: document.getElementById('analyzeBtn'),
  loadingOverlay: document.getElementById('loadingOverlay'),
  loadingTitle: document.getElementById('loadingTitle'),
  loadingSubtitle: document.getElementById('loadingSubtitle'),
  repoStatsBar: document.getElementById('repoStatsBar'),
  statsRepoName: document.getElementById('statsRepoName'),
  statsFiles: document.getElementById('statsFiles'),
  statsLoc: document.getElementById('statsLoc'),
  statsChunks: document.getElementById('statsChunks'),
  statsLanguages: document.getElementById('statsLanguages'),
  aiProviderName: document.getElementById('aiProviderName'),
  fileTreeContainer: document.getElementById('fileTreeContainer'),
  treeSearchInput: document.getElementById('treeSearchInput'),
  treeCountBadge: document.getElementById('treeCountBadge'),
  tabArchBtn: document.getElementById('tabArchBtn'),
  tabCodeBtn: document.getElementById('tabCodeBtn'),
  tabArchView: document.getElementById('tabArchView'),
  tabCodeView: document.getElementById('tabCodeView'),
  archTitle: document.getElementById('archTitle'),
  archSummary: document.getElementById('archSummary'),
  archPatternBadge: document.getElementById('archPatternBadge'),
  techStackBadges: document.getElementById('techStackBadges'),
  mermaidContainer: document.getElementById('mermaidContainer'),
  archLayersContainer: document.getElementById('archLayersContainer'),
  modeFlowBtn: document.getElementById('modeFlowBtn'),
  modeSeqBtn: document.getElementById('modeSeqBtn'),
  codeViewerBlock: document.getElementById('codeViewerBlock'),
  codeLangBadge: document.getElementById('codeLangBadge'),
  codeLineCount: document.getElementById('codeLineCount'),
  activeFilePath: document.getElementById('activeFilePath'),
  codeFileInfo: document.getElementById('codeFileInfo'),
  codeTabLabel: document.getElementById('codeTabLabel'),
  copyCodeBtn: document.getElementById('copyCodeBtn'),
  chatForm: document.getElementById('chatForm'),
  chatInput: document.getElementById('chatInput'),
  chatMessages: document.getElementById('chatMessages'),
  clearChatBtn: document.getElementById('clearChatBtn'),
  suggestedChips: document.getElementById('suggestedChips'),
  retrievalStatus: document.getElementById('retrievalStatus'),
  toastContainer: document.getElementById('toastContainer'),
};

// Toast Notifications
function showToast(message, type = 'info') {
  if (!elements.toastContainer) return;
  const toast = document.createElement('div');
  const bg = type === 'error' ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-surface border-border text-charcoal';
  toast.className = `toast pointer-events-auto flex items-center space-x-2 px-3.5 py-2.5 rounded-xl border shadow-md text-xs font-medium ${bg}`;
  
  const iconName = type === 'error' ? 'alert-circle' : 'check-circle-2';
  toast.innerHTML = `<i data-lucide="${iconName}" class="w-4 h-4 shrink-0"></i><span>${escapeHTML(message)}</span>`;
  
  if (embedded) {
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Dismiss';
    close.onclick = () => toast.remove();
    toast.append(close);
    elements.toastContainer.replaceChildren(toast);
  } else elements.toastContainer.appendChild(toast);
  if (window.lucide) lucide.createIcons();

  requestAnimationFrame(() => toast.classList.add('show'));

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// Show/Hide Loading
const stages = {
  connect: 'Connecting to GitHub',
  download: 'Downloading the repository',
  scan: 'Scanning source files and identifying languages',
  organize: 'Organizing architectural layers',
  index: 'Indexing source code',
  draw: 'Drawing the architecture map',
  prepare: 'Preparing the workspace',
};
const cancelButton = document.getElementById('cancelAnalysis');
const retryButton = document.getElementById('retryAnalysis');
const analysisError = document.getElementById('analysisError');
let analysisController;
let lastAnalysis;
let metrics = {};

function updateProgress(update) {
  Object.assign(metrics, update);
  if (update.repository) elements.loadingTitle.textContent = 'Reading ' + update.repository + '...';
  const current = Object.keys(stages).indexOf(update.stage);
  const rows = Object.values(stages).map((label, i) => {
    const row = document.createElement('li');
    if (current === i) row.setAttribute('aria-current', 'step');
    if (current > i) row.className = 'done';
    row.textContent = (current > i ? '✓  ' : current === i ? '→  ' : '○  ') + label;
    return row;
  });
  document.getElementById('stages').replaceChildren(...rows);
  elements.loadingSubtitle.textContent = [
    metrics.files && metrics.files + ' files',
    metrics.languages?.join(', '),
    metrics.modules && metrics.modules + ' modules',
    metrics.chunks && metrics.chunks + ' chunks'
  ].filter(Boolean).join(' · ');
}

function hideLoading() {
  elements.loadingOverlay.close();
  elements.loadingOverlay.classList.add('hidden');
}
cancelButton.onclick = () => {
  if (state.isProcessing) analysisController.abort();
  else {
    hideLoading();
    const field = state.repoId ? elements.repoInput : elements.heroRepoInput;
    field.focus();
    field.select();
  }
};
elements.loadingOverlay.oncancel = event => {
  event.preventDefault();
  cancelButton.click();
};
retryButton.onclick = () => analyzeRepository(lastAnalysis);
let destination = 6;
const narrowStudio = matchMedia('(max-width:840px)');
const embedded = window !== window.parent;
if (embedded) {
  document.body.classList.add('studio');
  elements.toastContainer.setAttribute('role', 'status');
  elements.repoStatsBar.before(elements.toastContainer);
  const details = document.createElement('button');
  details.className = 'repoDetails';
  details.type = 'button';
  details.setAttribute('aria-controls', 'statsFiles statsLoc statsChunks statsLanguages');
  details.setAttribute('aria-expanded', 'false');
  details.textContent = 'Details';
  details.onclick = () => {
    const expanded = elements.repoStatsBar.classList.toggle('expanded');
    details.setAttribute('aria-expanded', String(expanded));
    details.textContent = expanded ? 'Hide details' : 'Details';
  };
  elements.repoStatsBar.firstElementChild.firstElementChild.append(details);
}
const composerHome=elements.chatForm.parentElement;
function positionComposer(visible){
  if(!embedded)return;
  const dock=!visible && !narrowStudio.matches;
  if(dock)document.getElementById('workspaceTools').before(elements.chatForm);
  else composerHome.prepend(elements.chatForm);
  elements.chatInput.rows=dock?1:2;
  elements.chatInput.placeholder=elements.chatInput.dataset.prompt || (dock?'Ask Copilot…':'Ask about this codebase…');
}
function setPanel(panel, visible) {
  if(panel==='copilot')positionComposer(visible);
  document.getElementById(panel+'Panel').classList.toggle('hidden', !visible);
  document.getElementById('toggle'+panel[0].toUpperCase()+panel.slice(1)).setAttribute('aria-expanded', String(visible));
}
function compactPanels(view) {
  if (!embedded) return;
  setPanel('explorer', view === 7 && !state.activeFilePath);
  setPanel('copilot', view === 8);
}
narrowStudio.addEventListener('change', () => {
  if (!embedded) return;
  // Reopening Learning Lab would discard the current exercise or interview draft.
  if (destination === 9) return positionComposer(false);
  if (narrowStudio.matches) compactPanels(destination);
  else showDestination();
});
document.addEventListener('keydown', e=>{
  if (e.key === 'Escape' && narrowStudio.matches && embedded && destination!==8) compactPanels(6);
});
function navigateStudio(page) {
  if (!embedded || page === destination) return;
  destination = page;
  showDestination();
  parent.postMessage({kind:'navigate',page},new URL(document.URL).origin);
}
function showDestination() {
  if (!state.repoId) return;
  if (embedded) {
    document.body.dataset.page=destination;
    setPanel('explorer',destination===7 && (!narrowStudio.matches || !state.activeFilePath));
    setPanel('copilot',destination===8);
  }
  if (destination === 6) switchTab('arch');
  if (destination === 7) {
    if (!narrowStudio.matches && document.getElementById('explorerPanel').classList.contains('hidden')) document.getElementById('toggleExplorer').click();
    switchTab('code');
    if (!state.activeFilePath && resumeFile && state.architecture.index.files.some(f=>f.path===resumeFile.path)) {
      const {path,start,end}=resumeFile;
      resumeFile=null;
      openFileInViewer(path,start,end);
    }
  }
  if (destination === 9) learning?.open();
  if (destination === 8) {
    copilot?.context();
    if (document.getElementById('copilotPanel').classList.contains('hidden')) document.getElementById('toggleCopilot').click();
    elements.chatInput.focus();
  }
}
function recordAnalysis(status, url, data, cached) {
  if (window.parent === window || !url) return;
  window.parent.postMessage({kind:'analysis', cached, result:{
    status, repo:url, at:Date.now(), id:data?.repo_id, files:data?.total_files,
    lines:data?.total_loc, language:data?.languages?.[0]?.language,
    summary:data?.architecture?.summary?.slice(0,800),
    modules:Object.keys(data?.module_summary||{}).slice(0,32).map(x=>x.slice(0,100))
  }},new URL(document.URL).origin);
}
window.addEventListener('message', event => {
  if (event.source !== window.parent || event.origin !== location.origin) return;
  if (event.data?.kind === 'section') {
    destination = event.data.page;
    showDestination();
  }
  if (event.source === window.parent && event.origin === location.origin && event.data?.kind === 'resume') {
    state.level=event.data.level;
    if(event.data.source)try{resumeFile=JSON.parse(event.data.source)}catch{}
    elements.heroRepoInput.value = event.data.repo;
    destination = event.data.page;
    document.querySelector('header > div').hidden = true;
    document.querySelector('header > div').style.display = 'none';
    analyzeRepository({repo_url:event.data.repo},event.data.cache);
  }
});

// Check System Status on Load
async function checkSystemStatus() {
  try {
    const res = await analyzerFetch('/api/status');
    const data = await res.json();
    if (data.ai_provider && elements.aiProviderName) {
      elements.aiProviderName.textContent = data.ai_provider;
    }
  } catch (err) {
    console.warn('Status check failed', err);
  }
}

// Ingest & Analyze Repository
async function analyzeRepository(params, cache) {
  if (state.isProcessing) return;
  state.isProcessing = true;
  analysisController = new AbortController();
  lastAnalysis = params;
  if (!state.repoId && params.repo_url) elements.heroRepoInput.value = params.repo_url;
  metrics = {};
  cancelButton.textContent = 'Cancel analysis';
  cancelButton.disabled = false;
  retryButton.hidden = true;
  analysisError.textContent = '';
  delete elements.loadingOverlay.dataset.outcome;
  const name = params.repo_url?.replace(/\/?$/, '').split('/').pop() || params.sample_key;
  elements.loadingTitle.textContent = 'Reading ' + name + '...';
  updateProgress({stage: 'waiting'});
  elements.loadingOverlay.classList.remove('hidden');
  if (!elements.loadingOverlay.open) elements.loadingOverlay.showModal();

  try {
    const res = cache
      ? await analyzerFetch('/api/repo/'+encodeURIComponent(cache)+'/resume',{signal:analysisController.signal})
      : await analyzerFetch('/api/repo/ingest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: analysisController.signal,
      body: JSON.stringify(params),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.detail || 'Analysis failed');
    }

    const data = await res.json();
    if (state.repoId && state.repoId !== data.repo_id) {
      state.chatHistory = [];
      elements.chatMessages.replaceChildren();
      elements.codeViewerBlock.textContent = '// Select a file from the explorer';
      elements.codeViewerBlock.parentElement.querySelector('.cited-lines')?.remove();
      elements.codeViewerBlock.parentElement.querySelector('.lineNumbers')?.remove();
      elements.codeFileInfo.classList.add('hidden');
      elements.codeTabLabel.textContent = 'Code Viewer';
      state.selection=null;
      resumeFile=null;
      state.searchQuery=elements.treeSearchInput.value='';
      state.activeFilePath = null;
      fileRequest++;
    }
    cancelButton.disabled = true;
    updateProgress({stage:'prepare', files:data.total_files, chunks:data.total_chunks});
    state.repoId = data.repo_id;

    state.repoName = data.repo_name;
    state.fileTree = data.file_tree;
    state.architecture = data.architecture;

    // Transition views
    elements.landingView.classList.add('hidden');
    elements.workspaceView.classList.remove('hidden');
    const tools=document.getElementById('workspaceTools');
    tools.classList.remove('hidden');
    if(embedded){
      document.querySelector('header').append(tools);
      tools.querySelector('#toggleExplorer').textContent='Files';
    }
    elements.topSearchBar.classList.remove('hidden');

    if (data.source_url) {
      elements.repoInput.value = data.source_url;
      elements.heroRepoInput.value = data.source_url;
    }

    // Render Stats Bar
    elements.repoStatsBar.classList.remove('hidden');
    // The download directory contains an internal cache suffix. Show the
    // public repository identity in the studio without changing the cache key.
    const project = embedded && data.source_url?.match(/^https?:\/\/(?:www\.)?github\.com\/([\w-]+\/[\w.-]+)\/?$/i);
    const displayName = project ? project[1].replace(/\.git$/i, '') : data.repo_name;
    elements.statsRepoName.textContent = displayName;
    elements.statsFiles.textContent = `${data.total_files.toLocaleString()} files`;
    elements.statsLoc.textContent = `${data.total_loc.toLocaleString()} LOC`;
    const limits = data.architecture.index?.limits || [];
    elements.statsChunks.textContent = `${data.total_chunks} chunks` + (limits.length ? ' · Partial coverage' : '');
    elements.repoStatsBar.classList.toggle('partial', Boolean(limits.length));
    elements.statsChunks.title = limits.length ? 'Limits reached for ' + limits.join(', ') : '';

    // Render Languages
    elements.statsLanguages.innerHTML = '';
    (data.languages || []).slice(0, 4).forEach((lang) => {
      const pill = document.createElement('span');
      pill.className = 'text-[11px] px-2 py-0.5 rounded-full bg-surface border border-border text-charcoal-muted flex items-center space-x-1';
      pill.innerHTML = `<span>${escapeHTML(lang.language)}</span> <span class="text-sage font-semibold">${escapeHTML(lang.percentage)}%</span>`;
      elements.statsLanguages.appendChild(pill);
    });

    // Render Components
    switchTab('arch');
    renderFileTree();
    lab?.dispose();
    explorer?.dispose();
    explorer=embedded && data.architecture?.index ? mountExplorer(data.architecture.index) : null;
    lab = embedded && data.architecture?.index ? mountLab(data.architecture.index) : null;
    await renderArchitecture(data.architecture);
    if (project && data.architecture?.title) {
      elements.archTitle.textContent = data.architecture.title.replace(data.repo_name, displayName);
    }
    renderSuggestedQuestions(data.suggested_questions);
    learning?.dispose();
    copilot?.dispose();
    copilot=embedded&&data.architecture?.index?mountCopilot(data.architecture.index):null;
    switchTab('arch');

    learning = embedded && data.architecture?.index ? mountLearning(data.architecture.index) : null;
    showDestination();
    if (!data.git?.connected) recordAnalysis('success',data.source_url,data,!!cache);
    hideLoading();
    if (embedded) revisionDesk.set(data);
    showToast((cache ? 'Reopened ' : 'Successfully analyzed ') + displayName);
  } catch (err) {
    if (!cache && !params.git_ref) recordAnalysis(analysisController.signal.aborted?'cancelled':'failed',params.repo_url,null,false);
    retryButton.textContent = cache ? 'Reanalyze' : 'Retry';
    analysisError.textContent = err instanceof TypeError ? 'Cannot reach the backend. Check your connection.' : err.message;
    cancelButton.disabled = false;
    const stopped = analysisController.signal.aborted;
    elements.loadingOverlay.dataset.outcome = stopped ? 'stopped' : 'failed';
    elements.loadingTitle.textContent = stopped ? 'Analysis stopped.' : 'Analysis interrupted.';
    cancelButton.textContent = 'Close';
    cancelButton.focus();
    retryButton.hidden = false;
  } finally {
    state.isProcessing = false;
    if (window.lucide) lucide.createIcons();
  }
}

// Render Architecture
async function renderArchitecture(arch) {
  if (!arch) return;

  elements.archTitle.textContent = arch.title || 'System Architecture Overview';
  elements.archSummary.innerHTML = renderMarkdown(arch.summary || '');

  if (arch.pattern) {
    elements.archPatternBadge.textContent = arch.pattern;
    elements.archPatternBadge.classList.remove('hidden');
  } else {
    elements.archPatternBadge.classList.add('hidden');
  }

  // Tech stack pills
  elements.techStackBadges.innerHTML = '';
  (arch.tech_stack || []).forEach((tech) => {
    const badge = document.createElement('span');
    badge.className = 'text-xs font-medium px-2 py-0.5 rounded-md bg-sage-subtle text-sage border border-sage-border';
    badge.textContent = tech;
    elements.techStackBadges.appendChild(badge);
  });

  await renderActiveDiagram();

  // Layers breakdown
  elements.archLayersContainer.innerHTML = '';
  (arch.key_layers || []).forEach((layer) => {
    const card = document.createElement('div');
    card.className = 'bg-surface border border-border rounded-xl p-3.5 shadow-sm space-y-1.5';
    card.innerHTML = `
      <div class="flex items-center space-x-2">
        <span class="w-2 h-2 rounded-full bg-sage"></span>
        <h4 class="text-xs font-semibold text-charcoal">${escapeHTML(layer.layer)}</h4>
      </div>
      <p class="text-xs text-charcoal-muted leading-relaxed">${escapeHTML(layer.description)}</p>
    `;
    elements.archLayersContainer.appendChild(card);
  });
}

// Render Active Diagram (Flow vs Seq)
let diagramVersion = 0;
let lab, explorer, copilot, resumeFile, learning;
async function renderActiveDiagram() {
  if (!state.architecture) return;
  const arch = state.architecture;
  const code = state.diagramMode === 'seq' ? arch.sequence_diagram : arch.mermaid_diagram;
  const renderVersion = ++diagramVersion;
  if (!code) {
    elements.mermaidContainer.textContent = 'No supported Python call site was found in the scanned files.';
    return;
  }

  let clean = code.trim().replace(/^```mermaid\s*/i, '').replace(/```$/i, '').trim();

  try {
    const renderId = 'mermaid-render-' + Math.floor(Math.random() * 100000);
    const { svg } = await mermaid.render(renderId, clean);
    if (renderVersion !== diagramVersion) return;
    elements.mermaidContainer.innerHTML = svg;
    if (state.diagramMode === 'flow') {
      for (const node of elements.mermaidContainer.querySelectorAll('g.node')) {
        const id = node.id.match(/^flowchart-(file\d+_\d+)-\d+$/)?.[1];
        const path = arch.node_files?.[id];
        if (!path) continue;
        node.dataset.source = path;
        node.setAttribute('role', 'button');
        node.setAttribute('tabindex', '0');
        node.setAttribute('aria-label', 'Open ' + path);
        node.classList.toggle('mapped-file', state.activeFilePath === path);
        node.addEventListener('click', () => {
          if (elements.mermaidContainer.classList.contains('expanded')) {
            document.getElementById('diagramExpand').click();
          }
          openFileInViewer(path);
        });
        node.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            node.dispatchEvent(new MouseEvent('click'));
          }
        });
      }
    }
    diagramZoom = 1; applyDiagramZoom();
  } catch (err) {
    if (renderVersion !== diagramVersion) return;
    console.warn('Mermaid render warning:', err);
    elements.mermaidContainer.innerHTML = `<pre class="text-xs text-charcoal-muted font-mono bg-sidebar p-4 rounded-lg overflow-auto border border-border max-w-full">${escapeHTML(clean)}</pre>`;
  }
}

// Diagram Mode Toggles
elements.modeFlowBtn.addEventListener('click', async () => {
  state.diagramMode = 'flow';
  elements.modeFlowBtn.className = 'px-2.5 py-1 rounded-md text-[11px] font-semibold bg-surface text-charcoal shadow-sm transition';
  elements.modeSeqBtn.className = 'px-2.5 py-1 rounded-md text-[11px] font-semibold text-charcoal-muted hover:text-charcoal transition';
  await renderActiveDiagram();
});

elements.modeSeqBtn.addEventListener('click', async () => {
  state.diagramMode = 'seq';
  elements.modeSeqBtn.className = 'px-2.5 py-1 rounded-md text-[11px] font-semibold bg-surface text-charcoal shadow-sm transition';
  elements.modeFlowBtn.className = 'px-2.5 py-1 rounded-md text-[11px] font-semibold text-charcoal-muted hover:text-charcoal transition';
  await renderActiveDiagram();
});

// Render File Tree Explorer
function renderFileTree() {
  if (!state.fileTree) return;
  elements.fileTreeContainer.innerHTML = '';
  let visibleCount = 0;

  function buildNode(node, depth = 0) {
    const isMatchingModule = state.activeFilter === 'all' || node.module === state.activeFilter;
    const isMatchingSearch = !state.searchQuery || node.name.toLowerCase().includes(state.searchQuery.toLowerCase()) || node.path.toLowerCase().includes(state.searchQuery.toLowerCase());

    if (node.type === 'file') {
      if (!isMatchingModule || !isMatchingSearch) return null;
      visibleCount++;

      const div = document.createElement('div');
      div.className = `tree-node ${state.activeFilePath === node.path ? 'active-file' : ''}`;
      div.style.paddingLeft = `${depth * 12 + 6}px`;

      div.innerHTML = `
        <span class="mr-1.5 opacity-70">📄</span>
        <span class="truncate flex-1">${escapeHTML(node.name)}</span>
        <span class="text-[10px] text-charcoal-light ml-1 font-mono">${escapeHTML(node.loc)}L</span>
      `;

      if (embedded) {
        div.tabIndex = 0;
        div.setAttribute('role','button');
        const ext=node.name.split('.').pop().toLowerCase();
        const badge=div.firstElementChild;
        badge.className='sourceGlyph';
        badge.textContent=({py:'Py',tsx:'TS',jsx:'JS',js:'JS',ts:'TS',json:'{}',md:'M',css:'#',html:'<>',sql:'DB'})[ext]||'◇';
        div.onkeydown = e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();div.click();}};
      }
      div.addEventListener('click', () => openFileInViewer(node.path));
      return div;
    } else {
      const container = document.createElement('div');
      const header = document.createElement('div');
      header.className = 'tree-node font-semibold text-charcoal';
      header.style.paddingLeft = `${depth * 12 + 6}px`;

      const childrenContainer = document.createElement('div');
      childrenContainer.className = 'space-y-0.5';

      let hasVisibleChild = false;
      (node.children || []).forEach((child) => {
        const childEl = buildNode(child, depth + 1);
        if (childEl) {
          hasVisibleChild = true;
          childrenContainer.appendChild(childEl);
        }
      });

      if (!hasVisibleChild && state.searchQuery) return null;

      header.innerHTML = `
        <i data-lucide="chevron-down" class="w-3.5 h-3.5 mr-1 text-charcoal-light transition-transform"></i>
        <span class="mr-1.5 opacity-70">📁</span>
        <span class="truncate flex-1">${escapeHTML(node.name)}</span>
        <span class="text-[10px] text-charcoal-light ml-1">${escapeHTML(node.loc)}L</span>
      `;

      if (embedded) {
        header.tabIndex = 0;
        header.setAttribute('role','button');
        header.setAttribute('aria-expanded','true');
        header.onkeydown = e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();header.click();}};
      }
      let isOpen = !node.folded || !!state.searchQuery;
      childrenContainer.hidden=false;
      childrenContainer.style.display=isOpen?'block':'none';
      header.setAttribute('aria-expanded',String(isOpen));
      header.addEventListener('click', () => {
        isOpen = !isOpen;
        node.folded=!isOpen;
        header.setAttribute('aria-expanded',String(isOpen));
        childrenContainer.style.display = isOpen ? 'block' : 'none';
        const chevron = header.querySelector('i');
        if (chevron) {
          chevron.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(-90deg)';
        }
      });

      container.appendChild(header);
      container.appendChild(childrenContainer);
      return container;
    }
  }

  (state.fileTree.children || []).forEach((child) => {
    const el = buildNode(child, 0);
    if (el) elements.fileTreeContainer.appendChild(el);
  });

  elements.treeCountBadge.textContent = `${visibleCount} files`;
  if (window.lucide) lucide.createIcons();
}

// Module Filters
document.querySelectorAll('.mod-filter').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mod-filter').forEach((b) => {
      b.classList.remove('active', 'bg-sage', 'text-white');
      b.classList.add('bg-surface', 'text-charcoal-muted');
    });
    btn.classList.add('active', 'bg-sage', 'text-white');
    btn.classList.remove('bg-surface', 'text-charcoal-muted');
    state.activeFilter = btn.getAttribute('data-mod');
    renderFileTree();
  });
});

// Tree Search Filter
elements.treeSearchInput.addEventListener('input', (e) => {
  state.searchQuery = e.target.value.trim();
  renderFileTree();
});

// Open File in Code Viewer
let fileRequest = 0;
async function openFileInViewer(filePath, startLine = null, endLine = null) {
  if (!state.repoId) return;

  if (narrowStudio.matches) compactPanels(6);
  elements.codeViewerBlock.parentElement.querySelector('.lineNumbers')?.remove();
  explorer?.clear();
  const request = ++fileRequest;
  elements.codeViewerBlock.parentElement.querySelector('.cited-lines')?.remove();
  const normalizedPath = filePath.replace(/\\/g, '/');
  state.activeFilePath = normalizedPath;
  for (const node of elements.mermaidContainer.querySelectorAll('[data-source]')) {
    node.classList.toggle('mapped-file', node.dataset.source === normalizedPath);
  }
  renderFileTree();

  elements.codeTabLabel.textContent = normalizedPath.split('/').pop();
  elements.activeFilePath.textContent = normalizedPath;
  elements.codeFileInfo.classList.remove('hidden');

  navigateStudio(7);
  switchTab('code');
  elements.codeViewerBlock.textContent = '// Loading file content...';

  try {
    const res = await analyzerFetch(`/api/repo/${state.repoId}/file?path=${encodeURIComponent(normalizedPath)}`);
    if (!res.ok) throw new Error('File not found');

    const data = await res.json();
    if (request !== fileRequest) return;
    elements.codeLangBadge.textContent = data.language;
    elements.codeLineCount.textContent = `${data.loc} lines`;

    const langMap = {
      'Python': 'python',
      'TypeScript': 'typescript',
      'TypeScript (React)': 'tsx',
      'JavaScript': 'javascript',
      'JavaScript (React)': 'jsx',
      'Go': 'go',
      'Rust': 'rust',
      'Java': 'java',
      'C++': 'cpp',
      'SQL': 'sql',
      'JSON': 'json',
      'YAML': 'yaml',
      'HTML': 'html',
      'CSS': 'css'
    };

    const prismClass = `language-${langMap[data.language] || 'clike'}`;
    elements.codeViewerBlock.className = prismClass;
    elements.codeViewerBlock.textContent = data.content;
    if (window.Prism && data.content.length<=100000) Prism.highlightElement(elements.codeViewerBlock);
    explorer?.loaded(data,normalizedPath,startLine,endLine);
    if (embedded) {
      const gutter = document.createElement('span');
      gutter.className = 'lineNumbers';
      gutter.setAttribute('aria-hidden','true');
      gutter.textContent = data.content.split('\n').slice(0,data.loc).map((_,index)=>index+1).join('\n');
      elements.codeViewerBlock.before(gutter);
    }

    if (startLine && endLine >= startLine && endLine <= data.loc) {
      const code = elements.codeViewerBlock;
      const marker = document.createElement('span');
      marker.className = 'cited-lines';
      marker.setAttribute('aria-hidden', 'true');
      marker.dataset.start = String(startLine);
      marker.dataset.end = String(endLine);
      const height = parseFloat(getComputedStyle(code).lineHeight);
      marker.style.top = `${code.offsetTop + (startLine - 1) * height}px`;
      marker.style.height = `${(endLine - startLine + 1) * height}px`;
      code.parentElement.appendChild(marker);
      marker.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block: 'center', inline: 'nearest'});
      elements.activeFilePath.textContent = `${normalizedPath} · lines ${startLine}–${endLine}`;
    }
  } catch (err) {
    if (request !== fileRequest) return;
    elements.codeViewerBlock.textContent = `// Error loading file: ${err.message}`;
  }
}
window.openFileInViewer = openFileInViewer;

// Tab Switching
function switchTab(tab) {
  if (tab === 'arch') {
    elements.tabArchBtn.classList.add('active', 'text-sage', 'bg-sage-subtle', 'border-sage-border');
    elements.tabArchBtn.classList.remove('text-charcoal-muted');
    elements.tabCodeBtn.classList.remove('active', 'text-sage', 'bg-sage-subtle', 'border-sage-border');
    elements.tabCodeBtn.classList.add('text-charcoal-muted');

    elements.tabArchView.classList.remove('hidden');
    elements.tabCodeView.classList.add('hidden');
  } else {
    elements.tabCodeBtn.classList.add('active', 'text-sage', 'bg-sage-subtle', 'border-sage-border');
    elements.tabCodeBtn.classList.remove('text-charcoal-muted');
    elements.tabArchBtn.classList.remove('active', 'text-sage', 'bg-sage-subtle', 'border-sage-border');
    elements.tabArchBtn.classList.add('text-charcoal-muted');

    elements.tabCodeView.classList.remove('hidden');
    elements.tabArchView.classList.add('hidden');
  }
}
elements.tabArchBtn.addEventListener('click', () => switchTab('arch'));
elements.tabCodeBtn.addEventListener('click', () => switchTab('code'));

// Copy Code Button
elements.copyCodeBtn.addEventListener('click', () => {
  const code = elements.codeViewerBlock.textContent;
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      showToast('Code copied to clipboard');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(elements.codeViewerBlock);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      showToast(document.execCommand('copy') ? 'Code copied to clipboard' : 'Code selected. Press Ctrl+C to copy.');
    }
  }
  copy();
});

// Render Suggested Questions
function renderSuggestedQuestions(questions) {
  if (!questions || questions.length === 0) return;
  elements.suggestedChips.innerHTML = '';
  questions.forEach((q) => {
    const btn = document.createElement('button');
    btn.className = 'suggest-btn text-left text-xs bg-surface hover:bg-subtle text-charcoal p-1.5 rounded-lg border border-border transition flex items-center space-x-1.5';
    btn.innerHTML = `<i data-lucide="help-circle" class="w-3.5 h-3.5 text-sage shrink-0"></i><span>${escapeHTML(q)}</span>`;
    btn.addEventListener('click', () => {
      elements.chatInput.value = q;
      submitChatMessage();
    });
    elements.suggestedChips.appendChild(btn);
  });
  if (window.lucide) lucide.createIcons();
}

// Chat Handlers
function addUserMessage(text) {
  const div = document.createElement('div');
  div.className = 'flex justify-end';
  div.innerHTML = `
    <div class="bg-sage text-white px-3 py-2 rounded-xl rounded-tr-none text-xs leading-relaxed max-w-[85%] shadow-sm">
      ${escapeHTML(text)}
    </div>
  `;
  elements.chatMessages.appendChild(div);
  elements.chatMessages.scrollTop = elements.chatMessages.scrollHeight;
}

function addBotMessage(text) {
  const div = document.createElement('div');
  div.className = 'flex items-start space-x-2';
  div.innerHTML = `
    <div class="w-6 h-6 rounded-md bg-sage text-white flex items-center justify-center shrink-0">
      <i data-lucide="bot" class="w-3.5 h-3.5"></i>
    </div>
    <div class="bg-surface border border-border rounded-xl rounded-tl-none p-3 text-charcoal leading-relaxed max-w-[88%] shadow-sm space-y-1">
      <div class="markdown-body">${renderMarkdown(text)}</div>
    </div>
  `;
  elements.chatMessages.appendChild(div);
  elements.chatMessages.scrollTop = elements.chatMessages.scrollHeight;
  if (window.lucide) lucide.createIcons();
  return div;
}

async function submitChatMessage() {
  const query = elements.chatInput.value.trim();
  if (!query || state.isProcessing) return;

  if (!state.repoId) {
    showToast('Please analyze a repository first.', 'error');
    return;
  }

  if(copilot){
    if(destination===9) navigateStudio(8);
    if(elements.chatForm.parentElement!==composerHome)setPanel('copilot',true);
    return copilot.submit(query);
  }
  const repoId = state.repoId;
  addUserMessage(query);
  elements.chatInput.value = '';
  elements.retrievalStatus.textContent = 'Finding source matches…';

  const botBubble = addBotMessage('Preparing an answer…');

  try {
    const res = await analyzerFetch('/api/chat/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        repo_id: state.repoId,
        query: query,
        history: state.chatHistory,
      }),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.detail || 'Query failed');
    }

    const data = await res.json();
    if (repoId !== state.repoId || !botBubble.isConnected) return;
    state.chatHistory.push({ role: 'user', content: query });
    state.chatHistory.push({ role: 'assistant', content: data.answer });

    // Sanitize model output, then add citation controls using DOM APIs.
    const body = botBubble.querySelector('.markdown-body');
    body.innerHTML = renderMarkdown(data.answer);
    for (const citation of (data.citations || [])) {
      if (!citation.file_path) continue;
      const button = document.createElement('button');
      button.className = 'citation-link';
      button.textContent = `${citation.file_path}:${citation.start_line}-${citation.end_line}`;
      button.addEventListener('click', () => openFileInViewer(citation.file_path, citation.start_line, citation.end_line));
      body.appendChild(button);
    }

    const provider = document.createElement('small');
    provider.className = 'answer-provider';
    provider.textContent = data.provider;
    body.after(provider);

    // Render nested diagrams in chat
    const mermaidNodes = botBubble.querySelectorAll('.language-mermaid');
    for (const node of mermaidNodes) {
      const code = node.textContent.trim();
      const mDiv = document.createElement('div');
      mDiv.className = 'my-2 bg-sidebar p-2 rounded-lg border border-border';
      const mId = 'chat-m-' + Math.floor(Math.random() * 100000);
      try {
        const { svg } = await mermaid.render(mId, code);
        mDiv.innerHTML = svg;
      } catch (e) {
        mDiv.innerHTML = `<pre class="text-[11px] font-mono text-charcoal-muted">${escapeHTML(code)}</pre>`;
      }
      node.parentElement.replaceWith(mDiv);
    }
  } catch (err) {
    const body = botBubble.querySelector('.markdown-body');
    body.textContent = err.message + ' ';
    const retry = document.createElement('button');
    retry.textContent = 'Retry';
    retry.className = 'citation-link';
    retry.onclick = () => {
      if (state.repoId !== repoId) return;
      elements.chatInput.value = query;
      submitChatMessage();
    };
    body.appendChild(retry);
  } finally {
    elements.retrievalStatus.textContent = '';
    if (window.lucide) lucide.createIcons();
  }
}

// Clear Chat
elements.clearChatBtn.addEventListener('click', () => {
  if(copilot)return copilot.clear();
  elements.chatMessages.innerHTML = '';
  state.chatHistory = [];
  addBotMessage('Chat history cleared. What would you like to explore next?');
});

// Chat Form submit & Enter key
elements.chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  submitChatMessage();
});

elements.chatInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    submitChatMessage();
  }
});

// Ingest Submissions
elements.heroAnalyzeBtn.addEventListener('click', () => {
  const url = elements.heroRepoInput.value.trim();
  if (!url) return showToast('Please enter a GitHub repository URL.', 'error');
  analyzeRepository({ repo_url: url });
});

elements.heroRepoInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    // Opening the dialog focuses Cancel. Consume Enter before focus moves.
    e.preventDefault();
    const url = elements.heroRepoInput.value.trim();
    if (!url) return showToast('Please enter a GitHub repository URL.', 'error');
    analyzeRepository({ repo_url: url });
  }
});

elements.analyzeBtn.addEventListener('click', () => {
  const url = elements.repoInput.value.trim();
  if (!url) return showToast('Please enter a GitHub repository URL.', 'error');
  analyzeRepository({ repo_url: url });
});

elements.repoInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    const url = elements.repoInput.value.trim();
    if (!url) return showToast('Please enter a GitHub repository URL.', 'error');
    analyzeRepository({ repo_url: url });
  }
});

// Sample buttons
document.querySelectorAll('.sample-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.getAttribute('data-key');
    analyzeRepository({ sample_key: key });
  });
});

// Initialization
window.addEventListener('DOMContentLoaded', () => {
  checkSystemStatus();
  if (window.lucide) lucide.createIcons();
});

// Workspace controls: keep the architecture panel as the flexible centre.
for (const [buttonId, panelId] of [['toggleExplorer','explorerPanel'],['toggleCopilot','copilotPanel']]) {
  const button = document.getElementById(buttonId);
  button.addEventListener('click', () => {
    if (embedded && narrowStudio.matches) {
      const opening = document.getElementById(panelId).classList.contains('hidden');
      compactPanels(6);
      if (opening) setPanel(panelId.replace('Panel',''),true);
      return;
    }
    const hidden = document.getElementById(panelId).classList.toggle('hidden');
    if(panelId==='copilotPanel')positionComposer(!hidden);
      button.setAttribute('aria-expanded', String(!hidden));
  });
}
document.getElementById('chatWidth').addEventListener('input', e => elements.workspaceView.style.setProperty('--chat-width', `${e.target.value}%`));
let diagramZoom = 1;
function applyDiagramZoom() {
  const svg = elements.mermaidContainer.querySelector('svg');
  if (!svg) return;
  const base = Math.max(elements.mermaidContainer.clientWidth, svg.viewBox.baseVal.width || 640);
  svg.style.width = `${Math.max(1, base * diagramZoom)}px`;
}
document.getElementById('zoomIn').onclick = () => { diagramZoom = Math.min(4, diagramZoom * 1.25); applyDiagramZoom(); };
document.getElementById('zoomOut').onclick = () => { diagramZoom = Math.max(.15, diagramZoom / 1.25); applyDiagramZoom(); };
document.getElementById('zoomReset').onclick = () => {
  const panel = elements.mermaidContainer;
  const svg = panel.querySelector('svg');
  if (!svg) return;
  diagramZoom = panel.clientWidth / Math.max(panel.clientWidth, svg.viewBox.baseVal.width || 640);
  applyDiagramZoom();
};
new ResizeObserver(applyDiagramZoom).observe(elements.mermaidContainer);
document.getElementById('diagramExpand').onclick = e => { const expanded = elements.mermaidContainer.classList.toggle('expanded'); e.target.textContent = expanded ? 'Close expanded view' : 'Expand'; };
