'use strict';

var seoSettings = {};
var _seoDirty = false;

async function loadSeoSettings() {
  try {
    var r = await fetch(API + 'seo-settings.php');
    var d = await r.json();
    if (d.success && d.settings) seoSettings = d.settings;
    else seoSettings = {};
  } catch (e) {
    seoSettings = {};
  }
  renderSeoSettings();
}

function renderSeoSettings() {
  var container = document.getElementById('seo-settings-form');
  if (!container) return;
  var s = seoSettings || {};

  container.innerHTML = ''
    + renderSeoSection('SEO & Search Engine', renderSeoFields(s))
    + renderSeoSection('Social Media Metadata', renderSocialFields(s))
    + renderSeoSection('Branding & Identity Assets', renderBrandingFields(s))
    + renderSeoSection('Structured Data / Schema', renderSchemaFields(s))
    + renderSeoSection('Technical & Verification', renderTechFields(s))
    + '<div class="seo-save-bar" id="seo-save-bar" style="display:none">'
    + '<span style="color:var(--text-muted)">Unsaved changes</span>'
    + '<button class="btn btn-sm btn-primary" onclick="saveSeoSettings()">Save All Settings</button>'
    + '</div>';
}

function renderSeoSection(title, fieldsHtml) {
  return '<div class="seo-section">'
    + '<div class="seo-section-header" onclick="toggleSeoSection(this)">'
    + '<h3>' + title + '</h3>'
    + '<i data-lucide="chevron-down" class="seo-section-icon"></i>'
    + '</div>'
    + '<div class="seo-section-body">'
    + fieldsHtml
    + '</div>'
    + '</div>';
}

function toggleSeoSection(header) {
  var body = header.nextElementSibling;
  var icon = header.querySelector('.seo-section-icon');
  if (body) body.classList.toggle('collapsed');
  if (icon) icon.classList.toggle('rotated');
}

function seoField(name, label, type, opts) {
  opts = opts || {};
  var val = seoSettings[name] || opts.default || '';
  var id = 'seo-' + name;
  var requiredAttr = opts.required ? ' required' : '';
  var placeholder = opts.placeholder || '';
  var helpText = opts.help || '';
  var inputHtml = '';

  if (type === 'textarea') {
    inputHtml = '<textarea id="' + id + '" class="form-control seo-input" data-key="' + name + '" placeholder="' + placeholder + '"' + requiredAttr + ' rows="3">' + esc(val) + '</textarea>';
  } else if (type === 'image') {
    inputHtml = '<div class="seo-image-wrap">'
      + '<div class="seo-image-preview" id="' + id + '-preview">'
      + (val ? '<img src="' + esc(val) + '" alt="" />' : '<span class="seo-no-image">No image</span>')
      + '</div>'
      + '<div class="seo-image-actions">'
      + '<input type="hidden" id="' + id + '" class="seo-input" data-key="' + name + '" value="' + esc(val) + '" />'
      + '<button class="btn btn-sm btn-outline" onclick="uploadBrandingImage(\'' + name + '\')">Choose File</button>'
      + (val ? '<button class="btn btn-sm btn-outline" onclick="clearBrandingImage(\'' + name + '\')" style="color:var(--red)">Remove</button>' : '')
      + '</div>'
      + '</div>';
  } else if (type === 'checkbox') {
    var checked = val === '1' || val === 'true' ? ' checked' : '';
    inputHtml = '<label class="seo-checkbox-wrap"><input type="checkbox" id="' + id + '" class="seo-input" data-key="' + name + '"' + checked + ' /> <span>' + label + '</span></label>';
  } else if (type === 'select') {
    var options = opts.options || [];
    inputHtml = '<select id="' + id + '" class="form-control seo-input" data-key="' + name + '">';
    options.forEach(function (o) {
      var selected = val === o.value ? ' selected' : '';
      inputHtml += '<option value="' + o.value + '"' + selected + '>' + esc(o.label) + '</option>';
    });
    inputHtml += '</select>';
  } else if (type === 'text') {
    inputHtml = '<input type="text" id="' + id + '" class="form-control seo-input" data-key="' + name + '" value="' + esc(val) + '" placeholder="' + placeholder + '"' + requiredAttr + ' />';
  }

  var helpHtml = helpText ? '<div class="seo-help">' + helpText + '</div>' : '';

  if (type === 'checkbox') {
    return '<div class="seo-field">' + inputHtml + helpHtml + '</div>';
  }

  return '<div class="seo-field">'
    + '<label class="seo-label" for="' + id + '">' + label + '</label>'
    + inputHtml
    + helpHtml
    + '</div>';
}

function renderSeoFields(s) {
  return '<div class="seo-fieldset">'
    + seoField('site_title', 'Site Title', 'text', { placeholder: 'Halal Map | Hannover', required: true })
    + seoField('site_description', 'Meta Description', 'textarea', { placeholder: 'Brief description of your website...' })
    + seoField('meta_keywords', 'Default Keywords', 'text', { placeholder: 'halal, map, restaurants, shops, ...', help: 'Comma-separated keywords (optional)' })
    + '</div>'
    + '<div class="seo-fieldset">'
    + '<h4 class="seo-subheading">Page-Specific Overrides</h4>'
    + '<div class="seo-page-overrides" id="seo-page-overrides">'
    + renderPageOverrides(s)
    + '</div>'
    + '<button class="btn btn-sm btn-outline" onclick="addPageOverride()" style="margin-top:8px">+ Add Page Override</button>'
    + '</div>'
    + '<div class="seo-fieldset">'
    + seoField('canonical_url', 'Canonical Base URL', 'text', { placeholder: 'https://akramsafar.de/halal-map', help: 'Base URL for canonical links and sitemap' })
    + seoField('robots_index', 'Robots: Index', 'select', { options: [{ value: 'index', label: 'index' }, { value: 'noindex', label: 'noindex' }] })
    + seoField('robots_follow', 'Robots: Follow', 'select', { options: [{ value: 'follow', label: 'follow' }, { value: 'nofollow', label: 'nofollow' }] })
    + seoField('enable_sitemap', 'Enable XML Sitemap', 'checkbox')
    + '</div>';
}

function renderSocialFields(s) {
  return '<div class="seo-fieldset">'
    + '<h4 class="seo-subheading">Open Graph</h4>'
    + seoField('og_title', 'OG Title', 'text', { placeholder: 'Halal Map | Hannover' })
    + seoField('og_description', 'OG Description', 'textarea', { placeholder: 'Description for social sharing...' })
    + seoField('og_image', 'OG Image', 'image', { help: 'Recommended: 1200x630px' })
    + seoField('og_site_name', 'OG Site Name', 'text', { placeholder: 'Halal Map' })
    + '</div>'
    + '<div class="seo-fieldset">'
    + '<h4 class="seo-subheading">Twitter / X Card</h4>'
    + seoField('twitter_title', 'Twitter Title', 'text', { placeholder: 'Halal Map | Hannover' })
    + seoField('twitter_description', 'Twitter Description', 'textarea', { placeholder: 'Description for Twitter cards...' })
    + seoField('twitter_image', 'Twitter Image', 'image', { help: 'Recommended: 1200x600px' })
    + '</div>';
}

function renderBrandingFields(s) {
  return '<div class="seo-fieldset">'
    + '<h4 class="seo-subheading">Logos</h4>'
    + '<div class="seo-branding-grid">'
    + seoField('logo_main', 'Main Logo', 'image')
    + seoField('logo_header', 'Header Logo', 'image')
    + seoField('logo_footer', 'Footer Logo', 'image')
    + seoField('logo_mobile', 'Mobile Logo', 'image')
    + seoField('logo_dark', 'Dark Mode Logo', 'image')
    + seoField('logo_light', 'Light Mode Logo', 'image')
    + '</div>'
    + '</div>'
    + '<div class="seo-fieldset">'
    + '<h4 class="seo-subheading">Favicons & Icons</h4>'
    + '<div class="seo-branding-grid">'
    + seoField('favicon_ico', 'Favicon (.ico)', 'image', { help: '16x16 or 32x32 .ico file' })
    + seoField('favicon_png_16', 'Favicon 16x16 PNG', 'image')
    + seoField('favicon_png_32', 'Favicon 32x32 PNG', 'image')
    + seoField('apple_touch_icon', 'Apple Touch Icon', 'image', { help: '180x180px' })
    + seoField('android_icon_192', 'Android Icon 192x192', 'image')
    + seoField('android_icon_512', 'Android Icon 512x512', 'image')
    + '</div>'
    + '</div>'
    + '<div class="seo-fieldset">'
    + '<h4 class="seo-subheading">Additional Branding</h4>'
    + '<div class="seo-branding-grid">'
    + seoField('email_logo', 'Email Logo', 'image')
    + seoField('social_default_image', 'Social Share Default Image', 'image', { help: 'Default image for social sharing when no specific image set' })
    + '</div>'
    + '</div>';
}

function renderSchemaFields(s) {
  return '<div class="seo-fieldset">'
    + seoField('org_name', 'Organization Name', 'text', { placeholder: 'Halal Map' })
    + seoField('org_url', 'Organization URL', 'text', { placeholder: 'https://akramsafar.de/halal-map' })
    + seoField('org_logo', 'Organization Logo', 'image', { help: 'Logo for schema.org structured data' })
    + seoField('social_profiles', 'Social Profile Links', 'textarea', { placeholder: '["https://facebook.com/...", "https://instagram.com/..."]', help: 'JSON array of URLs' })
    + '</div>'
    + '<div class="seo-fieldset">'
    + '<h4 class="seo-subheading">Contact Information</h4>'
    + seoField('contact_email', 'Contact Email', 'text', { placeholder: 'info@example.com' })
    + seoField('contact_phone', 'Contact Phone', 'text', { placeholder: '+49 123 456789' })
    + seoField('contact_address', 'Street Address', 'text', { placeholder: 'Musterstr. 123, 12345 Stadt' })
    + '</div>';
}

function renderTechFields(s) {
  return '<div class="seo-fieldset">'
    + seoField('theme_color', 'Theme Color', 'text', { placeholder: '#059669', help: 'Browser theme color (CSS hex)' })
    + seoField('app_name', 'Application Name', 'text', { placeholder: 'Halal Map' })
    + seoField('author', 'Author', 'text', { placeholder: 'Author name' })
    + seoField('copyright', 'Copyright', 'text', { placeholder: '© 2026 Halal Map' })
    + seoField('language', 'Language', 'select', { options: [{ value: 'de', label: 'Deutsch' }, { value: 'en', label: 'English' }, { value: 'ar', label: 'العربية' }, { value: 'tr', label: 'Türkçe' }] })
    + '</div>'
    + '<div class="seo-fieldset">'
    + '<h4 class="seo-subheading">Search Engine Verification</h4>'
    + seoField('verification_google', 'Google Site Verification', 'text', { placeholder: 'Google verification code', help: 'Content value from google-site-verification meta tag' })
    + seoField('verification_bing', 'Bing Site Verification', 'text', { placeholder: 'Bing verification code', help: 'Content value from msvalidate.01 meta tag' })
    + '</div>';
}

function renderPageOverrides(s) {
  var overrides = s.page_meta_overrides ? safeJsonParse(s.page_meta_overrides, {}) : {};
  var keys = Object.keys(overrides);
  if (!keys.length) return '<div class="seo-empty-overrides">No page overrides configured</div>';

  return keys.map(function (slug) {
    var o = overrides[slug] || {};
    return '<div class="seo-page-override">'
      + '<input type="text" class="form-control seo-override-slug" value="' + esc(slug) + '" placeholder="Page slug" style="width:140px" />'
      + '<input type="text" class="form-control seo-override-title" value="' + esc(o.title || '') + '" placeholder="Custom meta title" />'
      + '<input type="text" class="form-control seo-override-desc" value="' + esc(o.description || '') + '" placeholder="Custom meta description" />'
      + '<button class="btn btn-sm btn-outline" onclick="removePageOverride(this)" style="color:var(--red)">✕</button>'
      + '</div>';
  }).join('');
}

function safeJsonParse(str, def) {
  try { return JSON.parse(str); } catch (e) { return def; }
}

function addPageOverride() {
  var container = document.getElementById('seo-page-overrides');
  var empty = container.querySelector('.seo-empty-overrides');
  if (empty) empty.remove();
  var div = document.createElement('div');
  div.className = 'seo-page-override';
  div.innerHTML = '<input type="text" class="form-control seo-override-slug" placeholder="Page slug" style="width:140px" />'
    + '<input type="text" class="form-control seo-override-title" placeholder="Custom meta title" />'
    + '<input type="text" class="form-control seo-override-desc" placeholder="Custom meta description" />'
    + '<button class="btn btn-sm btn-outline" onclick="removePageOverride(this)" style="color:var(--red)">✕</button>';
  container.appendChild(div);
  markSeoDirty();
}

function removePageOverride(btn) {
  btn.parentElement.remove();
  markSeoDirty();
}

function markSeoDirty() {
  _seoDirty = true;
  var bar = document.getElementById('seo-save-bar');
  if (bar) bar.style.display = 'flex';
}

// Use event delegation for all input changes
document.addEventListener('input', function (e) {
  if (e.target.closest('.seo-input') || e.target.closest('.seo-page-override')) {
    markSeoDirty();
  }
});

async function uploadBrandingImage(field) {
  var input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.onchange = async function () {
    var file = input.files[0];
    if (!file) return;
    var formData = new FormData();
    formData.append('file', file);
    formData.append('field', field);
    try {
      var r = await secureFetch(API + 'upload-branding.php', {
        method: 'POST',
        body: formData
      });
      var d = await r.json();
      if (d.success && d.url) {
        // Update hidden input and preview
        var hidden = document.getElementById('seo-' + field);
        if (hidden) {
          hidden.value = d.url;
          var event = new Event('input', { bubbles: true });
          hidden.dispatchEvent(event);
        }
        var preview = document.getElementById('seo-' + field + '-preview');
        if (preview) preview.innerHTML = '<img src="' + esc(d.url) + '" alt="" />';
        // Add remove button if missing
        var actions = preview.parentElement.querySelector('.seo-image-actions');
        if (actions && !actions.querySelector('button[onclick*="clearBrandingImage"]')) {
          var rmBtn = document.createElement('button');
          rmBtn.className = 'btn btn-sm btn-outline';
          rmBtn.style.color = 'var(--red)';
          rmBtn.textContent = 'Remove';
          rmBtn.onclick = function () { clearBrandingImage(field); };
          actions.appendChild(rmBtn);
        }
        markSeoDirty();
      } else {
        alert('Upload failed: ' + (d.error || 'Unknown error'));
      }
    } catch (e) {
      alert('Upload error: ' + e.message);
    }
  };
  input.click();
}

function clearBrandingImage(field) {
  var hidden = document.getElementById('seo-' + field);
  if (hidden) {
    hidden.value = '';
    var event = new Event('input', { bubbles: true });
    hidden.dispatchEvent(event);
  }
  var preview = document.getElementById('seo-' + field + '-preview');
  if (preview) preview.innerHTML = '<span class="seo-no-image">No image</span>';
  var actions = preview.parentElement.querySelector('.seo-image-actions');
  if (actions) {
    var rmBtn = actions.querySelector('button[onclick*="clearBrandingImage"]');
    if (rmBtn) rmBtn.remove();
  }
  markSeoDirty();
}

async function saveSeoSettings() {
  // Collect all fields
  var data = {};
  document.querySelectorAll('.seo-input').forEach(function (el) {
    var key = el.getAttribute('data-key');
    if (!key) return;
    if (el.type === 'checkbox') {
      data[key] = el.checked ? '1' : '0';
    } else {
      data[key] = el.value;
    }
  });

  // Collect page overrides
  var overrides = {};
  document.querySelectorAll('.seo-page-override').forEach(function (row) {
    var slug = row.querySelector('.seo-override-slug');
    var title = row.querySelector('.seo-override-title');
    var desc = row.querySelector('.seo-override-desc');
    if (slug && slug.value.trim()) {
      overrides[slug.value.trim()] = {
        title: title ? title.value : '',
        description: desc ? desc.value : ''
      };
    }
  });
  data.page_meta_overrides = JSON.stringify(overrides);

  try {
    var btn = document.querySelector('#seo-save-bar .btn-primary');
    if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }

    var r = await secureFetch(API + 'seo-settings.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    var d = await r.json();
    if (d.success) {
      seoSettings = data;
      _seoDirty = false;
      var bar = document.getElementById('seo-save-bar');
      if (bar) bar.style.display = 'none';
      if (btn) { btn.disabled = false; btn.textContent = 'Save All Settings'; }
      showSeoToast('Settings saved successfully');
    } else {
      alert('Error saving: ' + (d.error || 'Unknown error'));
      if (btn) { btn.disabled = false; btn.textContent = 'Save All Settings'; }
    }
  } catch (e) {
    alert('Error saving settings: ' + e.message);
    if (btn) { btn.disabled = false; btn.textContent = 'Save All Settings'; }
  }
}

function showSeoToast(msg) {
  var toast = document.createElement('div');
  toast.className = 'seo-toast';
  toast.textContent = msg;
  document.body.appendChild(toast);
  setTimeout(function () { toast.classList.add('show'); }, 10);
  setTimeout(function () {
    toast.classList.remove('show');
    setTimeout(function () { toast.remove(); }, 300);
  }, 3000);
}
