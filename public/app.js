// SAKR AI Product Data Entry - Client Controller

let currentUploadedImage = {
  base64: null,
  mimeType: null,
  previewUrl: null
};

let currentProduct = null;
let candidateImages = [];
let selectedImageUrls = [];

// Initialization on DOM Load
document.addEventListener('DOMContentLoaded', () => {
  if (window.lucide) {
    lucide.createIcons();
  }

  loadStoredSettings();
  setupDropzone();
  setupClipboardPaste();
  updateCostCalculation();
});

window.addEventListener('load', () => {
  if (window.lucide) {
    lucide.createIcons();
  }
});

// Setup drag and drop for image files
function setupDropzone() {
  const dropzone = document.getElementById('dropzone');
  const input = document.getElementById('imageInput');

  input.addEventListener('change', (e) => {
    if (e.target.files && e.target.files[0]) {
      handleImageFile(e.target.files[0]);
    }
  });

  ['dragenter', 'dragover'].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropzone.classList.add('dropzone-active');
    });
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropzone.classList.remove('dropzone-active');
    });
  });

  dropzone.addEventListener('drop', (e) => {
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImageFile(e.dataTransfer.files[0]);
    }
  });
}

// Setup clipboard image paste (Ctrl+V)
function setupClipboardPaste() {
  document.addEventListener('paste', (e) => {
    const items = (e.clipboardData || window.clipboardData).items;
    for (let index = 0; index < items.length; index++) {
      const item = items[index];
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        handleImageFile(file);
        showToast('Image pasted from clipboard!', 'info');
        break;
      }
    }
  });
}

function handleImageFile(file) {
  if (!file.type.startsWith('image/')) {
    showToast('Please upload a valid image file (JPG, PNG, WEBP)', 'error');
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    const dataUrl = e.target.result;
    const base64Data = dataUrl.split(',')[1];
    
    currentUploadedImage = {
      base64: base64Data,
      mimeType: file.type,
      previewUrl: dataUrl
    };

    document.getElementById('uploadPlaceholder').classList.add('hidden');
    document.getElementById('previewContainer').classList.remove('hidden');
    document.getElementById('imagePreview').src = dataUrl;
  };
  reader.readAsDataURL(file);
}

function clearUploadedImage(e) {
  if (e) e.stopPropagation();
  currentUploadedImage = { base64: null, mimeType: null, previewUrl: null };
  document.getElementById('imageInput').value = '';
  document.getElementById('uploadPlaceholder').classList.remove('hidden');
  document.getElementById('previewContainer').classList.add('hidden');
}

let currentInputMode = 'image'; // 'image' or 'text'

// Toggle between Image Upload Mode and Identifier / Search Mode
function switchInputMode(mode) {
  currentInputMode = mode;
  const tabImage = document.getElementById('tabModeImage');
  const tabText = document.getElementById('tabModeText');
  const viewImage = document.getElementById('viewImageMode');
  const viewText = document.getElementById('viewTextMode');

  if (mode === 'image') {
    viewImage.classList.remove('hidden');
    viewText.classList.add('hidden');
    tabImage.className = "flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-black transition-all bg-white text-sakr-black shadow-sm border border-sakr-border";
    tabText.className = "flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-black transition-all text-sakr-gray hover:text-sakr-black";
  } else {
    viewImage.classList.add('hidden');
    viewText.classList.remove('hidden');
    tabText.className = "flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-black transition-all bg-white text-sakr-black shadow-sm border border-sakr-border";
    tabImage.className = "flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-black transition-all text-sakr-gray hover:text-sakr-black";
    
    // Focus search input automatically
    setTimeout(() => {
      const input = document.getElementById('textSearchInput');
      if (input) input.focus();
    }, 50);
  }

  if (window.lucide) {
    lucide.createIcons();
  }
}

// Quick Brand Selector Chip Click
function selectBrandChip(brandName) {
  const searchInput = document.getElementById('textSearchInput');
  if (!searchInput) return;
  const currentVal = searchInput.value.trim();
  if (currentVal.toLowerCase().startsWith(brandName.trim().toLowerCase())) {
    searchInput.focus();
    return;
  }
  searchInput.value = `${brandName}${currentVal}`.trim() + ' ';
  searchInput.focus();
}

// Main AI Extraction Execution
async function startProductAnalysis() {
  const apiKey = getStoredApiKey();
  const modelName = document.getElementById('geminiModel') ? document.getElementById('geminiModel').value : 'gemini-3.6-flash';

  let promptText = '';
  let imageBase64 = null;
  let imageMimeType = null;

  if (currentInputMode === 'text') {
    const searchIdentifier = document.getElementById('textSearchInput').value.trim();
    const extraNotes = document.getElementById('textExtraNotes').value.trim();

    if (!searchIdentifier) {
      showToast('Please enter a product name, model number, or brand to search.', 'warning');
      document.getElementById('textSearchInput').focus();
      return;
    }

    promptText = `Product Identifier / Search: "${searchIdentifier}". ${extraNotes ? 'Additional notes / variant specs: ' + extraNotes : ''}`.trim();
    imageBase64 = null;
    imageMimeType = null;
  } else {
    // Image Mode
    const promptContext = document.getElementById('promptContext').value.trim();
    if (!currentUploadedImage.previewUrl && !promptContext) {
      showToast('Please upload a product photo or type a model name/hint.', 'warning');
      return;
    }
    promptText = promptContext;
    imageBase64 = currentUploadedImage.base64;
    imageMimeType = currentUploadedImage.mimeType;
  }

  setLoadingState(true);

  try {
    const statusMsg = currentInputMode === 'text'
      ? `Querying AI technical database for specs & attributes...`
      : `Connecting to ${modelName} & extracting specifications...`;
    document.getElementById('loadingStatusText').innerText = statusMsg;

    const serperKey = localStorage.getItem('sakr_serper_key');
    const response = await fetch('/api/analyze-product', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apiKey: apiKey ? apiKey.trim() : undefined,
        serperApiKey: serperKey ? serperKey.trim() : undefined,
        imageBase64: imageBase64,
        imageMimeType: imageMimeType,
        promptText: promptText,
        modelName: modelName
      })
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || 'Extraction request failed');
    }

    const result = await response.json();
    currentProduct = result.product;

    // Update API usage metrics badge
    const usage = result.usage;
    if (usage) {
      document.getElementById('apiUsageBadge').innerText = 
        `Tokens: ${usage.totalTokens.toLocaleString()} • Cost: $${usage.estimatedCostUSD.toFixed(5)}`;
    }

    // Fetch official studio images via search
    document.getElementById('loadingStatusText').innerText = "Fetching candidate high-res studio photos...";
    await fetchCandidateStudioPhotos(currentProduct);

    // Populate the Review Studio
    populateReviewStudio(currentProduct);
    setLoadingState(false);

    // Scroll to review studio
    document.getElementById('reviewStudio').classList.remove('hidden');
    document.getElementById('reviewStudio').scrollIntoView({ behavior: 'smooth' });

  } catch (err) {
    setLoadingState(false);
    console.error('Analysis failed:', err);
    showToast(err.message || 'Analysis failed. Please check input or try again.', 'error');
  }
}

// Fetch Candidate Studio Images
async function fetchCandidateStudioPhotos(product) {
  try {
    const serperKey = localStorage.getItem('sakr_serper_key');
    const searchQuery = product.search_query_for_images || `${product.brand || ''} ${product.product_name || product.name || product.model_number || ''} white background product photo`.trim();
    
    const resp = await fetch('/api/search-images', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: searchQuery,
        brand: product.brand,
        modelNumber: product.model_number,
        serperApiKey: serperKey
      })
    });

    if (resp.ok) {
      const data = await resp.json();
      candidateImages = data.images || [];
    }
  } catch (e) {
    console.warn("Failed to search candidate images:", e);
    candidateImages = [];
  }
}

// Populate the Review & Approval Studio Form
function populateReviewStudio(prod) {
  document.getElementById('studioHeaderTitle').innerText = `${prod.brand || 'Product'} ${prod.model_number || ''} • Review & Approval`;

  document.getElementById('fieldBrand').value = prod.brand || '';
  document.getElementById('fieldModel').value = prod.model_number || '';
  document.getElementById('fieldTitle').value = prod.product_name || prod.name || '';
  document.getElementById('fieldSku').value = prod.sku || `${(prod.brand || 'SAKR').toUpperCase()}-${(prod.model_number || '001').replace(/\s+/g, '')}`;
  document.getElementById('fieldPrice').value = prod.suggested_regular_price || '';
  document.getElementById('fieldCategories').value = Array.isArray(prod.categories) ? prod.categories.join(', ') : (prod.categories || '');
  document.getElementById('fieldTags').value = Array.isArray(prod.tags) ? prod.tags.join(', ') : (prod.tags || '');
  document.getElementById('fieldShortDescription').value = prod.short_description || '';
  
  // HTML Description
  const fullHtml = prod.full_description_html || '';
  document.getElementById('fieldFullDescriptionHtml').value = fullHtml;
  document.getElementById('tabDescPreview').innerHTML = fullHtml;

  // SEO Fields
  const cleanSlug = prod.slug || (prod.product_name || prod.name || 'product')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  
  document.getElementById('fieldSlug').value = cleanSlug;
  document.getElementById('fieldMetaTitle').value = prod.meta_title || `${prod.product_name || prod.name} | SAKR Building Materials`;
  document.getElementById('fieldFocusKw').value = prod.focus_keyphrase || `${prod.brand || ''} ${prod.model_number || ''}`.trim();
  document.getElementById('fieldMetaDesc').value = prod.meta_description || (prod.short_description ? prod.short_description.substring(0, 155) : '');

  updateSerpPreview();

  // Populate Specifications Table
  renderSpecificationsTable(prod.technical_specifications || {});

  // Setup Images
  setupCandidateImagesGallery();

  if (window.lucide) {
    lucide.createIcons();
  }
}

// Live Google Search Result Simulator (SERP Preview)
function updateSerpPreview() {
  const metaTitle = document.getElementById('fieldMetaTitle').value.trim() || document.getElementById('fieldTitle').value.trim() || 'Product Title | SAKR Building Materials';
  const slug = document.getElementById('fieldSlug').value.trim() || 'product-url';
  const metaDesc = document.getElementById('fieldMetaDesc').value.trim() || document.getElementById('fieldShortDescription').value.trim() || 'Product overview, high performance specs, and commercial warranty available at SAKR Building Materials.';

  document.getElementById('serpTitlePreview').innerText = metaTitle;
  document.getElementById('serpSlugPreview').innerText = slug;
  document.getElementById('serpDescPreview').innerText = metaDesc;

  // Update Character Counters
  const titleLen = metaTitle.length;
  const descLen = metaDesc.length;

  const titleCountEl = document.getElementById('metaTitleCount');
  titleCountEl.innerText = `${titleLen}/60`;
  titleCountEl.className = titleLen > 60 ? 'text-[10px] font-mono font-bold text-red-600' : 'text-[10px] font-mono text-zinc-500';

  const descCountEl = document.getElementById('metaDescCount');
  descCountEl.innerText = `${descLen}/155`;
  descCountEl.className = (descLen > 155 || descLen < 120) && descLen > 0 ? 'text-[10px] font-mono font-bold text-amber-600' : 'text-[10px] font-mono text-zinc-500';
}

function renderSpecificationsTable(specs) {
  const tbody = document.getElementById('specsTableBody');
  tbody.innerHTML = '';

  Object.entries(specs).forEach(([key, val], idx) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><input type="text" value="${escapeHtml(key)}" class="w-full text-xs font-semibold px-2.5 py-1.5 rounded border border-slate-200 focus:ring-1 focus:ring-blue-500 spec-key"></td>
      <td><input type="text" value="${escapeHtml(String(val))}" class="w-full text-xs px-2.5 py-1.5 rounded border border-slate-200 focus:ring-1 focus:ring-blue-500 spec-val"></td>
      <td class="text-center">
        <button onclick="removeSpecRow(this)" class="text-red-500 hover:text-red-700 p-1">
          <i data-lucide="trash-2" class="w-4 h-4"></i>
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  if (window.lucide) {
    lucide.createIcons();
  }
}

function addSpecificationRow() {
  const tbody = document.getElementById('specsTableBody');
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td><input type="text" placeholder="e.g. Max RPM" class="w-full text-xs font-semibold px-2.5 py-1.5 rounded border border-slate-200 focus:ring-1 focus:ring-blue-500 spec-key"></td>
    <td><input type="text" placeholder="e.g. 2,100 rpm" class="w-full text-xs px-2.5 py-1.5 rounded border border-slate-200 focus:ring-1 focus:ring-blue-500 spec-val"></td>
    <td class="text-center">
      <button onclick="removeSpecRow(this)" class="text-red-500 hover:text-red-700 p-1">
        <i data-lucide="trash-2" class="w-4 h-4"></i>
      </button>
    </td>
  `;
  tbody.appendChild(tr);
  if (window.lucide) lucide.createIcons();
}

function removeSpecRow(btn) {
  btn.closest('tr').remove();
}

// Setup Candidate Images Gallery & Selection
function setupCandidateImagesGallery() {
  const grid = document.getElementById('candidateImagesGrid');
  grid.innerHTML = '';
  selectedImageUrls = [];

  // Default candidate images if none returned
  if (!candidateImages || candidateImages.length === 0) {
    if (currentUploadedImage.previewUrl) {
      candidateImages = [{ id: 'user_uploaded', url: currentUploadedImage.previewUrl, thumbnail: currentUploadedImage.previewUrl, title: 'Uploaded Photo' }];
    }
  }

  if (candidateImages.length > 0) {
    // Select first image by default
    selectedImageUrls.push(candidateImages[0].url);
    document.getElementById('primaryImagePreview').src = candidateImages[0].url;
  }

  candidateImages.forEach((img, idx) => {
    const isSelected = selectedImageUrls.includes(img.url);
    const div = document.createElement('div');
    div.className = `relative aspect-square rounded-xl border-2 overflow-hidden cursor-pointer transition ${isSelected ? 'border-sakr-red ring-2 ring-red-400 bg-white' : 'border-sakr-border opacity-75 hover:opacity-100 bg-white'}`;
    div.onclick = () => toggleSelectImage(img.url, div);
    div.innerHTML = `
      <img src="${img.thumbnail || img.url}" alt="${escapeHtml(img.title || '')}" class="w-full h-full object-contain p-1">
      ${isSelected ? '<span class="absolute top-1 right-1 bg-sakr-red text-white rounded-full p-0.5 shadow-sm"><svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path></svg></span>' : ''}
    `;
    grid.appendChild(div);
  });

  updateSelectedImageCount();
}

function toggleSelectImage(url, el) {
  if (selectedImageUrls.includes(url)) {
    if (selectedImageUrls.length === 1) {
      showToast('At least 1 image must be selected', 'warning');
      return;
    }
    selectedImageUrls = selectedImageUrls.filter(u => u !== url);
    el.classList.remove('border-sakr-red', 'ring-2', 'ring-red-400');
    el.classList.add('border-sakr-border', 'opacity-75');
    const badge = el.querySelector('span');
    if (badge) badge.remove();
  } else {
    selectedImageUrls.push(url);
    el.classList.add('border-sakr-red', 'ring-2', 'ring-red-400');
    el.classList.remove('border-sakr-border', 'opacity-75');
    el.innerHTML += '<span class="absolute top-1 right-1 bg-sakr-red text-white rounded-full p-0.5 shadow-sm"><svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path></svg></span>';
  }

  if (selectedImageUrls.length > 0) {
    document.getElementById('primaryImagePreview').src = selectedImageUrls[0];
  }
  updateSelectedImageCount();
}

function addCustomImage() {
  const urlInput = document.getElementById('customImageUrl');
  const url = urlInput.value.trim();
  if (!url) return;

  candidateImages.unshift({
    id: `custom_${Date.now()}`,
    url: url,
    thumbnail: url,
    title: 'Custom Image'
  });
  urlInput.value = '';
  setupCandidateImagesGallery();
  showToast('Custom image added to gallery', 'info');
}

function updateSelectedImageCount() {
  document.getElementById('selectedImageCount').innerText = `${selectedImageUrls.length} selected`;
}

// Live Visual Editor Synchronization & Formatting
function syncEditorFromVisual() {
  const visual = document.getElementById('tabDescPreview');
  const htmlInput = document.getElementById('fieldFullDescriptionHtml');
  if (visual && htmlInput) {
    htmlInput.value = visual.innerHTML;
  }
}

function syncEditorFromHtml() {
  const visual = document.getElementById('tabDescPreview');
  const htmlInput = document.getElementById('fieldFullDescriptionHtml');
  if (visual && htmlInput) {
    visual.innerHTML = htmlInput.value;
  }
}

function formatEditor(command, value = null) {
  const editor = document.getElementById('tabDescPreview');
  if (!editor) return;
  editor.focus();
  document.execCommand(command, false, value);
  syncEditorFromVisual();
}

// Switch Full Description Tabs (Visual Editor vs HTML Code)
function switchDescTab(tab) {
  const previewTab = document.getElementById('tabDescPreview');
  const htmlTab = document.getElementById('tabDescHtml');
  const previewBtn = document.getElementById('tabDescPreviewBtn');
  const htmlBtn = document.getElementById('tabDescHtmlBtn');

  if (tab === 'preview') {
    previewTab.innerHTML = document.getElementById('fieldFullDescriptionHtml').value;
    previewTab.classList.remove('hidden');
    htmlTab.classList.add('hidden');
    previewBtn.className = "text-xs px-3 py-1 font-bold rounded-lg bg-sakr-red text-white";
    htmlBtn.className = "text-xs px-3 py-1 font-bold rounded-lg text-sakr-gray hover:bg-zinc-100";
  } else {
    document.getElementById('fieldFullDescriptionHtml').value = previewTab.innerHTML;
    previewTab.classList.add('hidden');
    htmlTab.classList.remove('hidden');
    htmlBtn.className = "text-xs px-3 py-1 font-bold rounded-lg bg-sakr-red text-white";
    previewBtn.className = "text-xs px-3 py-1 font-bold rounded-lg text-sakr-gray hover:bg-zinc-100";
  }
}

// Collect current form data into clean product object
function getFormData() {
  syncEditorFromVisual();
  const keys = Array.from(document.querySelectorAll('.spec-key')).map(i => i.value.trim());
  const vals = Array.from(document.querySelectorAll('.spec-val')).map(i => i.value.trim());
  const specsMap = {};
  keys.forEach((k, idx) => {
    if (k) specsMap[k] = vals[idx] || '';
  });

  const fullHtmlContent = document.getElementById('fieldFullDescriptionHtml') 
    ? document.getElementById('fieldFullDescriptionHtml').value.trim() 
    : '';

  return {
    brand: document.getElementById('fieldBrand').value.trim(),
    model_number: document.getElementById('fieldModel').value.trim(),
    product_name: document.getElementById('fieldTitle').value.trim(),
    slug: document.getElementById('fieldSlug').value.trim(),
    meta_title: document.getElementById('fieldMetaTitle').value.trim(),
    meta_description: document.getElementById('fieldMetaDesc').value.trim(),
    focus_keyphrase: document.getElementById('fieldFocusKw').value.trim(),
    sku: document.getElementById('fieldSku').value.trim(),
    suggested_regular_price: document.getElementById('fieldPrice').value.trim(),
    categories: document.getElementById('fieldCategories').value.split(',').map(s => s.trim()).filter(Boolean),
    tags: document.getElementById('fieldTags').value.split(',').map(s => s.trim()).filter(Boolean),
    short_description: document.getElementById('fieldShortDescription').value.trim(),
    full_description_html: fullHtmlContent,
    technical_specifications: specsMap,
    selected_images: selectedImageUrls
  };
}

// Export to JSON
function exportJSON() {
  const data = getFormData();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${data.sku || 'product'}-sakr-export.json`;
  a.click();
  showToast('JSON Exported Successfully', 'success');
}

// Export to WooCommerce / WP All Import CSV (Full SEO support)
function exportCSV() {
  const data = getFormData();
  const headers = [
    "Title",
    "SKU",
    "Slug",
    "Meta Title",
    "Meta Description",
    "Focus Keyword",
    "Regular Price",
    "Short Description",
    "Description",
    "Categories",
    "Tags",
    "Images"
  ];
  const row = [
    `"${(data.product_name || '').replace(/"/g, '""')}"`,
    `"${(data.sku || '').replace(/"/g, '""')}"`,
    `"${(data.slug || '').replace(/"/g, '""')}"`,
    `"${(data.meta_title || '').replace(/"/g, '""')}"`,
    `"${(data.meta_description || '').replace(/"/g, '""')}"`,
    `"${(data.focus_keyphrase || '').replace(/"/g, '""')}"`,
    `"${data.suggested_regular_price || ''}"`,
    `"${(data.short_description || '').replace(/"/g, '""')}"`,
    `"${(data.full_description_html || '').replace(/"/g, '""')}"`,
    `"${data.categories.join('|')}"`,
    `"${data.tags.join(',')}"`,
    `"${data.selected_images.join('|')}"`
  ];

  const csvContent = headers.join(',') + '\n' + row.join(',');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${data.sku || 'product'}-woocommerce-import.csv`;
  a.click();
  showToast('WooCommerce CSV Exported Successfully', 'success');
}

// Publish to WooCommerce REST API
async function publishToWooCommerce(status = 'draft') {
  const wcUrl = localStorage.getItem('sakr_wc_url');
  const wcKey = localStorage.getItem('sakr_wc_key');
  const wcSecret = localStorage.getItem('sakr_wc_secret');

  if (!wcUrl || !wcKey || !wcSecret) {
    showToast('WooCommerce API credentials not configured. Open Settings to configure.', 'warning');
    openSettingsModal();
    return;
  }

  const payload = getFormData();
  showToast(`Pushing product to WooCommerce (${status})...`, 'info');

  try {
    const resp = await fetch('/api/publish-wc', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        siteUrl: wcUrl,
        consumerKey: wcKey,
        consumerSecret: wcSecret,
        productData: payload,
        status: status
      })
    });

    const result = await resp.json();
    if (!resp.ok) {
      throw new Error(result.error || 'Failed to publish product to WooCommerce');
    }

    showToast(`Successfully created in WooCommerce! ID: #${result.productId}`, 'success');
    if (result.permalink) {
      window.open(result.permalink, '_blank');
    }
  } catch (err) {
    console.error('WooCommerce Sync Error:', err);
    showToast(err.message, 'error');
  }
}

// Test WooCommerce Connection
async function testWcConnection() {
  const wcUrl = document.getElementById('inputWcUrl').value.trim();
  const wcKey = document.getElementById('inputWcKey').value.trim();
  const wcSecret = document.getElementById('inputWcSecret').value.trim();

  if (!wcUrl || !wcKey || !wcSecret) {
    showToast('Please fill in Store URL, Consumer Key, and Consumer Secret', 'warning');
    return;
  }

  try {
    const resp = await fetch('/api/test-wc', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ siteUrl: wcUrl, consumerKey: wcKey, consumerSecret: wcSecret })
    });

    const result = await resp.json();
    if (!resp.ok) throw new Error(result.error || 'Connection failed');

    showToast(`WooCommerce Connected: ${result.siteTitle} (${result.environment})`, 'success');
    setWcStatus(true, result.siteTitle);
  } catch (e) {
    showToast(e.message, 'error');
    setWcStatus(false);
  }
}

function setWcStatus(connected, title = '') {
  const dot = document.getElementById('wcStatusDot');
  const text = document.getElementById('wcStatusText');
  if (connected) {
    dot.className = "w-2 h-2 rounded-full bg-emerald-500 animate-pulse";
    text.innerText = `WooCommerce: Connected (${title})`;
  } else {
    dot.className = "w-2 h-2 rounded-full bg-slate-400";
    text.innerText = "WooCommerce: Standby";
  }
}

// Settings Modal Management
function openSettingsModal() {
  loadStoredSettings();
  document.getElementById('settingsModal').classList.remove('hidden');
}

function closeSettingsModal() {
  document.getElementById('settingsModal').classList.add('hidden');
}

function saveSettings() {
  const geminiKey = document.getElementById('inputGeminiApiKey').value.trim();
  const serperKey = document.getElementById('inputSerperApiKey').value.trim();
  const wcUrl = document.getElementById('inputWcUrl').value.trim();
  const wcKey = document.getElementById('inputWcKey').value.trim();
  const wcSecret = document.getElementById('inputWcSecret').value.trim();

  if (geminiKey) localStorage.setItem('sakr_gemini_key', geminiKey);
  if (serperKey) localStorage.setItem('sakr_serper_key', serperKey);
  if (wcUrl) localStorage.setItem('sakr_wc_url', wcUrl);
  if (wcKey) localStorage.setItem('sakr_wc_key', wcKey);
  if (wcSecret) localStorage.setItem('sakr_wc_secret', wcSecret);

  closeSettingsModal();
  showToast('Settings saved successfully', 'success');
}

function loadStoredSettings() {
  const geminiKey = localStorage.getItem('sakr_gemini_key') || '';
  const serperKey = localStorage.getItem('sakr_serper_key') || '';
  const wcUrl = localStorage.getItem('sakr_wc_url') || '';
  const wcKey = localStorage.getItem('sakr_wc_key') || '';
  const wcSecret = localStorage.getItem('sakr_wc_secret') || '';

  const inputGemini = document.getElementById('inputGeminiApiKey');
  const inputSerper = document.getElementById('inputSerperApiKey');
  const inputWcUrl = document.getElementById('inputWcUrl');
  const inputWcKey = document.getElementById('inputWcKey');
  const inputWcSecret = document.getElementById('inputWcSecret');

  if (inputGemini) inputGemini.value = geminiKey;
  if (inputSerper) inputSerper.value = serperKey;
  if (inputWcUrl) inputWcUrl.value = wcUrl;
  if (inputWcKey) inputWcKey.value = wcKey;
  if (inputWcSecret) inputWcSecret.value = wcSecret;

  if (wcUrl && wcKey && wcSecret) {
    setWcStatus(true, 'Configured');
  }

  // Restore selected AI model preference
  const savedModel = localStorage.getItem('sakr_gemini_model') || 'gemini-3.6-flash';
  const modelSelect = document.getElementById('geminiModel');
  if (modelSelect) {
    modelSelect.value = savedModel;
    onModelChange();
  }
}

function onModelChange() {
  const select = document.getElementById('geminiModel');
  if (!select) return;
  const model = select.value;
  localStorage.setItem('sakr_gemini_model', model);
  
  const badge = document.getElementById('headerEngineBadge');
  if (badge) {
    const labels = {
      'gemini-3.6-flash': 'Gemini 3.6 Flash Active',
      'gemini-3.5-flash': 'Gemini 3.5 Flash Active',
      'gemini-3.1-flash-lite': 'Gemini 3.1 Flash Lite Active'
    };
    badge.innerText = labels[model] || `${model} Active`;
  }
}

function getStoredApiKey() {
  return localStorage.getItem('sakr_gemini_key') || '';
}

// Cost Calculator Modal
function openCostCalculator() {
  document.getElementById('costModal').classList.remove('hidden');
  updateCostCalculation();
}

function closeCostCalculator() {
  document.getElementById('costModal').classList.add('hidden');
}

function updateCostCalculation() {
  const slider = document.getElementById('calcVolumeSlider');
  const volume = parseInt(slider.value, 10);
  document.getElementById('calcVolumeDisplay').innerText = `${volume.toLocaleString()} products / day`;

  // Gemini 2.5 Flash token cost: ~$0.00048 per item
  const geminiDaily = volume * 0.00048;
  // Image search (Serper): ~$0.00100 per item
  const searchDaily = volume * 0.00100;
  const totalDaily = geminiDaily + searchDaily;

  const monthlyTotal = totalDaily * 30;
  const annualTotal = totalDaily * 365;

  document.getElementById('calcDailyTotal').innerText = `$${totalDaily.toFixed(2)}`;
  document.getElementById('calcMonthlyTotal').innerText = `$${monthlyTotal.toFixed(2)}`;
  document.getElementById('calcAnnualTotal').innerText = `$${annualTotal.toFixed(2)}`;
}

// Loading UI State
function setLoadingState(loading) {
  const btn = document.getElementById('btnAnalyze');
  const indicator = document.getElementById('loadingIndicator');

  if (loading) {
    btn.disabled = true;
    btn.classList.add('opacity-60', 'cursor-not-allowed');
    indicator.classList.remove('hidden');
  } else {
    btn.disabled = false;
    btn.classList.remove('opacity-60', 'cursor-not-allowed');
    indicator.classList.add('hidden');
  }
}

// Toast Notifications
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');

  const bgColors = {
    info: 'bg-slate-900 text-white',
    success: 'bg-emerald-600 text-white',
    warning: 'bg-amber-500 text-white',
    error: 'bg-red-600 text-white'
  };

  toast.className = `${bgColors[type] || bgColors.info} text-xs font-semibold px-4 py-3 rounded-xl shadow-xl flex items-center space-x-2 transition-all transform duration-300 translate-y-2 opacity-0`;
  toast.innerHTML = `<span>${escapeHtml(message)}</span>`;

  container.appendChild(toast);
  setTimeout(() => toast.classList.remove('translate-y-2', 'opacity-0'), 10);

  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
