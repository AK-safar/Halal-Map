'use strict';

var allPages = [];
var _cmsEditSlug = null;

async function loadAdminPages() {
  try {
    const r = await fetch(API + 'cms-pages.php');
    const data = await r.json();
    if (Array.isArray(data)) allPages = data;
    else allPages = [];
  } catch (e) {
    allPages = [];
  }
  renderAdminPages();
}

function renderAdminPages() {
  const body = document.getElementById('cms-pages-body');
  const empty = document.getElementById('cms-pages-empty');
  if (!body) return;

  body.innerHTML = allPages.map(function (p) {
    var updated = p.updated_at ? formatDate(p.updated_at) : '—';
    return '<tr>'
      + '<td>' + esc(p.slug) + '</td>'
      + '<td>' + esc(p.title) + '</td>'
      + '<td style="color:var(--text-muted);font-size:0.85em">' + updated + '</td>'
      + '<td class="table-actions-cell">'
        + '<button class="btn btn-sm btn-outline" onclick="openPageEditor(\'' + esc(p.slug) + '\')">Edit</button>'
      + '</td>'
      + '</tr>';
  }).join('');
  if (empty) empty.classList.toggle('hidden', allPages.length > 0);
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

var _cmsSourceMode = false;

async function openPageEditor(slug) {
  _cmsEditSlug = slug;
  _cmsSourceMode = false;
  try {
    const r = await fetch(API + 'cms-pages.php?slug=' + encodeURIComponent(slug));
    const page = await r.json();
    if (!page || !page.content) throw new Error('Page not found');

    var html = '<div class="cms-editor-wrap"><div class="cms-editor cms-editor-full">'
      + '<div class="cms-editor-header">'
      + '<h3 style="margin:0">Edit: ' + esc(page.title) + '</h3>'
      + '<div class="cms-editor-actions">'
      + '<button class="btn btn-sm btn-outline" onclick="toggleCmsSource()" id="cms-source-btn" title="Toggle HTML source">⟨/⟩ Source</button>'
      + '<button class="btn btn-sm btn-outline" onclick="toggleCmsFullscreen()" id="cms-fs-btn" title="Toggle fullscreen">⛶ Fullscreen</button>'
      + '<button class="btn btn-sm btn-outline" onclick="resetPageDefaults(\'' + esc(slug) + '\')" style="color:var(--amber)" title="Reset to defaults">↺ Reset</button>'
      + '</div>'
      + '</div>'
      + '<div class="cms-editor-body">'
      + '<div class="form-group">'
      + '<label>Page Title</label>'
      + '<input type="text" id="cms-edit-title" class="form-control" value="' + esc(page.title) + '" />'
      + '</div>'
      + '<div class="form-group">'
      + '<label>Subtitle <span style="color:var(--text-muted)">(optional)</span></label>'
      + '<input type="text" id="cms-edit-subtitle" class="form-control" value="' + esc(page.subtitle || '') + '" />'
      + '</div>'
      + '<div class="form-group cms-editor-group">'
      + '<label>Content</label>'
      + '<div class="cms-toolbar" id="cms-toolbar">'
      + '<button type="button" onclick="execCmd(\'bold\')" title="Bold"><b>B</b></button>'
      + '<button type="button" onclick="execCmd(\'italic\')" title="Italic"><i>I</i></button>'
      + '<button type="button" onclick="execCmd(\'underline\')" title="Underline"><u>U</u></button>'
      + '<span class="cms-tb-sep"></span>'
      + '<button type="button" onclick="execCmd(\'insertUnorderedList\')" title="Bullet list">•</button>'
      + '<button type="button" onclick="execCmd(\'insertOrderedList\')" title="Numbered list">1.</button>'
      + '<span class="cms-tb-sep"></span>'
      + '<button type="button" onclick="execCmd(\'formatBlock\', \'h2\')" title="Heading 2">H2</button>'
      + '<button type="button" onclick="execCmd(\'formatBlock\', \'h3\')" title="Heading 3">H3</button>'
      + '<button type="button" onclick="execCmd(\'formatBlock\', \'p\')" title="Paragraph">¶</button>'
      + '<span class="cms-tb-sep"></span>'
      + '<button type="button" onclick="execCmd(\'createLink\', prompt(\'Link URL:\'))" title="Insert link">🔗</button>'
      + '<button type="button" onclick="execCmd(\'unlink\')" title="Remove link">✂</button>'
      + '</div>'
      + '<div class="cms-editor-content cms-editor-visual" id="cms-editor-content" contenteditable="true">' + page.content + '</div>'
      + '<textarea class="cms-editor-source" id="cms-editor-source" style="display:none" spellcheck="false"></textarea>'
      + '</div>'
      + '</div>'
      + '<div class="cms-editor-footer">'
      + '<span class="cms-editor-status" id="cms-editor-status"></span>'
      + '<div class="cms-editor-footer-actions">'
      + '<button class="btn btn-sm btn-outline" onclick="closeModal()">Cancel</button>'
      + '<button class="btn btn-sm btn-primary" onclick="saveCmsPage()">Save Changes</button>'
      + '</div>'
      + '</div>'
      + '</div></div>';
    showModal(html);
    document.getElementById('modal-overlay').classList.add('cms-modal-active');
    document.getElementById('cms-editor-content').addEventListener('input', updateCmsStatus);
  } catch (e) {
    alert('Error loading page: ' + e.message);
  }
}

function toggleCmsSource() {
  var visual = document.getElementById('cms-editor-content');
  var source = document.getElementById('cms-editor-source');
  var btn = document.getElementById('cms-source-btn');
  var toolbar = document.getElementById('cms-toolbar');
  if (!visual || !source) return;
  _cmsSourceMode = !_cmsSourceMode;
  if (_cmsSourceMode) {
    source.value = visual.innerHTML;
    visual.style.display = 'none';
    source.style.display = 'block';
    if (toolbar) toolbar.style.display = 'none';
    if (btn) btn.textContent = '👁 Visual';
  } else {
    visual.innerHTML = source.value;
    source.style.display = 'none';
    visual.style.display = 'block';
    if (toolbar) toolbar.style.display = '';
    if (btn) btn.textContent = '⟨/⟩ Source';
  }
}

function toggleCmsFullscreen() {
  var wrap = document.querySelector('.cms-editor-wrap');
  var btn = document.getElementById('cms-fs-btn');
  if (!wrap) return;
  wrap.classList.toggle('cms-editor-fs');
  if (btn) btn.textContent = wrap.classList.contains('cms-editor-fs') ? '✕ Exit' : '⛶ Fullscreen';
}

function updateCmsStatus() {
  var el = document.getElementById('cms-editor-status');
  if (!el) return;
  var visual = document.getElementById('cms-editor-content');
  if (visual) {
    var text = visual.textContent || '';
    var words = text.trim() ? text.trim().split(/\s+/).length : 0;
    el.textContent = '~' + words + ' words, ' + visual.innerHTML.length + ' chars';
  }
}

function execCmd(command, value) {
  var editor = document.getElementById('cms-editor-content');
  if (!editor) return;
  editor.focus();
  if (command === 'formatBlock') {
    document.execCommand('formatBlock', false, value);
  } else if (command === 'createLink' && value) {
    document.execCommand('createLink', false, value);
  } else {
    document.execCommand(command, false, null);
  }
}

async function saveCmsPage() {
  if (!_cmsEditSlug) return;
  var title = document.getElementById('cms-edit-title');
  var subtitle = document.getElementById('cms-edit-subtitle');
  var editor = document.getElementById('cms-editor-content');
  if (!title || !editor) return;

  var payload = {
    slug: _cmsEditSlug,
    title: title.value.trim() || _cmsEditSlug,
    subtitle: subtitle ? subtitle.value.trim() : '',
    content: editor.innerHTML
  };

  try {
    var btn = document.querySelector('#modal-content .btn-primary');
    if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
    var r = await secureFetch(API + 'cms-pages.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    var result = await r.json();
    if (result.success) {
      closeModal();
      loadAdminPages();
    } else {
      alert('Error saving: ' + (result.error || 'Unknown error'));
    }
  } catch (e) {
    alert('Error saving page: ' + e.message);
  } finally {
    var btn2 = document.querySelector('#modal-content .btn-primary');
    if (btn2) { btn2.disabled = false; btn2.textContent = 'Save Changes'; }
  }
}

async function resetPageDefaults(slug) {
  if (!confirm('Reset "' + slug + '" to default content? This cannot be undone.')) return;
  try {
    var r = await fetch(API + 'cms-pages.php?default=1&slug=' + encodeURIComponent(slug));
    var def = await r.json();
    if (!def || !def.content) throw new Error('No default content found');
    var editor = document.getElementById('cms-editor-content');
    var titleInput = document.getElementById('cms-edit-title');
    var subtitleInput = document.getElementById('cms-edit-subtitle');
    if (editor) editor.innerHTML = def.content;
    if (titleInput) titleInput.value = def.title || slug;
    if (subtitleInput) subtitleInput.value = def.subtitle || '';
  } catch (e) {
    alert('Error resetting page: ' + e.message);
  }
}
