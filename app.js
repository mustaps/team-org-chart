/* ═══════════════════════════════════════════════════════════
   Team Organisation Chart — app.js
   All data is persisted in localStorage.
═══════════════════════════════════════════════════════════ */

'use strict';

// ─── State ────────────────────────────────────────────────
let members      = [];          // Array of member objects
let editingId    = null;        // ID of member being edited (null = new)
let detailId     = null;        // ID shown in detail modal
let deleteId     = null;        // ID queued for deletion
let currentView  = 'grid';      // 'grid' | 'list' | 'hierarchy'
let skillTags        = [];      // Tags in the skill input
let strengthTags     = [];      // Tags in the strength input
let achievementTags  = [];      // Tags in the achievement input

const STORAGE_KEY = 'orgChartMembers';

// ─── DOM refs ─────────────────────────────────────────────
const orgChartGrid   = document.getElementById('orgChartGrid');
const orgHierarchy   = document.getElementById('orgHierarchy');
const emptyState     = document.getElementById('emptyState');
const searchInput    = document.getElementById('searchInput');
const roleFilter     = document.getElementById('roleFilter');

// Stats
const totalMembersEl = document.getElementById('totalMembers');
const totalRolesEl   = document.getElementById('totalRoles');
const avgBaxterEl    = document.getElementById('avgBaxter');

// Add/Edit modal
const modalOverlay   = document.getElementById('modalOverlay');
const modalTitle     = document.getElementById('modalTitle');
const memberForm     = document.getElementById('memberForm');
const photoInput     = document.getElementById('photoInput');
const photoPreview   = document.getElementById('photoPreview');
const removePhotoBtn = document.getElementById('removePhotoBtn');
const memberName     = document.getElementById('memberName');
const employeeId     = document.getElementById('employeeId');
const jobRole        = document.getElementById('jobRole');
const designation    = document.getElementById('designation');
const managerSelect  = document.getElementById('managerSelect');
const baxterExp      = document.getElementById('baxterExp');
const overallExp     = document.getElementById('overallExp');
const skillInput         = document.getElementById('skillInput');
const strengthInput      = document.getElementById('strengthInput');
const achievementInput   = document.getElementById('achievementInput');
const skillTagsEl        = document.getElementById('skillTags');
const strengthTagsEl     = document.getElementById('strengthTags');
const achievementTagsEl  = document.getElementById('achievementTags');
const responsibilities   = document.getElementById('responsibilities');
const careerPath         = document.getElementById('careerPath');
const additionalNotes    = document.getElementById('additionalNotes');

// Detail modal
const detailOverlay      = document.getElementById('detailOverlay');
const detailBody         = document.getElementById('detailBody');
const editFromDetailBtn  = document.getElementById('editFromDetailBtn');
const deleteFromDetailBtn= document.getElementById('deleteFromDetailBtn');

// Delete modal
const deleteOverlay   = document.getElementById('deleteOverlay');
const deleteNameLabel = document.getElementById('deleteNameLabel');
const confirmDeleteBtn= document.getElementById('confirmDeleteBtn');

// Toast
const toast = document.getElementById('toast');

// ─── Utility ──────────────────────────────────────────────
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function showToast(msg, duration = 2800) {
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), duration);
}

function openOverlay(el)  { el.classList.add('open'); }
function closeOverlay(el) { el.classList.remove('open'); }

// ─── Persistence ──────────────────────────────────────────
function saveToStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(members));
}

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    members = raw ? JSON.parse(raw) : [];
  } catch {
    members = [];
  }
}

// ─── Stats ────────────────────────────────────────────────
function updateStats() {
  totalMembersEl.textContent = members.length;

  const roles = new Set(members.map(m => m.jobRole).filter(Boolean));
  totalRolesEl.textContent = roles.size;

  const avg = members.length
    ? (members.reduce((s, m) => s + (parseFloat(m.baxterExp) || 0), 0) / members.length).toFixed(1)
    : 0;
  avgBaxterEl.textContent = avg;
}

// ─── Filters ──────────────────────────────────────────────
function populateFilters() {
  const roles = [...new Set(members.map(m => m.jobRole).filter(Boolean))].sort();

  const prevRole = roleFilter.value;
  roleFilter.innerHTML = '<option value="">All Roles</option>';
  roles.forEach(r => {
    const o = document.createElement('option');
    o.value = r;
    o.textContent = r;
    if (r === prevRole) o.selected = true;
    roleFilter.appendChild(o);
  });
}

function populateManagerSelect() {
  const prevValue = managerSelect.value;
  managerSelect.innerHTML = '<option value="">No Manager (Top Level)</option>';
  
  members.forEach(m => {
    if (m.id !== editingId) {  // Don't allow self-assignment
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = `${m.name} (${m.jobRole})`;
      managerSelect.appendChild(opt);
    }
  });
  
  managerSelect.value = prevValue;
}

function getFilteredMembers() {
  const q    = searchInput.value.trim().toLowerCase();
  const role = roleFilter.value;

  return members.filter(m => {
    const matchSearch = !q ||
      m.name.toLowerCase().includes(q) ||
      m.employeeId.toLowerCase().includes(q) ||
      (m.jobRole || '').toLowerCase().includes(q) ||
      (m.designation || '').toLowerCase().includes(q) ||
      (m.skills || []).some(s => s.toLowerCase().includes(q)) ||
      (m.strengths || []).some(s => s.toLowerCase().includes(q)) ||
      (m.achievements || []).some(s => s.toLowerCase().includes(q)) ||
      (m.responsibilities || '').toLowerCase().includes(q) ||
      (m.careerPath || '').toLowerCase().includes(q) ||
      (m.additionalNotes || '').toLowerCase().includes(q);

    const matchRole = !role || m.jobRole === role;

    return matchSearch && matchRole;
  });
}

// ─── Render Cards ─────────────────────────────────────────
function renderCards() {
  let filtered = getFilteredMembers();

  // Move Senthil Kumar Kanakasabai to first position
  filtered.sort((a, b) => {
    if (a.name === 'Senthil Kumar Kanakasabai') return -1;
    if (b.name === 'Senthil Kumar Kanakasabai') return 1;
    return 0;
  });

  orgChartGrid.innerHTML = '';

  if (filtered.length === 0) {
    emptyState.classList.add('visible');
    return;
  }
  emptyState.classList.remove('visible');

  filtered.forEach(m => {
    const card = buildCard(m);
    orgChartGrid.appendChild(card);
  });
}

function buildCard(m) {
  const card = document.createElement('div');
  card.className = 'member-card';
  card.dataset.id = m.id;

  // Avatar
  const avatarHTML = m.photo
    ? `<img class="card-avatar" src="${m.photo}" alt="${m.name}" />`
    : `<div class="card-avatar-placeholder">👤</div>`;

  // Skill chips (max 3 shown)
  const skills = m.skills || [];
  const shownSkills = skills.slice(0, 3);
  const extraSkills = skills.length - shownSkills.length;
  const skillChips = shownSkills.map(s =>
    `<span class="chip skill">${escHtml(s)}</span>`).join('');
  const skillMore = extraSkills > 0
    ? `<span class="chip more">+${extraSkills}</span>` : '';

  // Strength chips (max 2 shown)
  const strengths = m.strengths || [];
  const shownStr = strengths.slice(0, 2);
  const extraStr = strengths.length - shownStr.length;
  const strChips = shownStr.map(s =>
    `<span class="chip strength">${escHtml(s)}</span>`).join('');
  const strMore = extraStr > 0
    ? `<span class="chip more">+${extraStr}</span>` : '';

  card.innerHTML = `
    <div class="card-accent"></div>
    <div class="card-body">
      ${avatarHTML}
      <div class="card-info">
        <div class="card-name">${escHtml(m.name)}</div>
        <div class="card-role">${escHtml(m.jobRole || '—')}</div>
        ${m.designation ? `<div class="card-designation">${escHtml(m.designation)}</div>` : ''}
        <div class="card-id">${escHtml(m.employeeId)}</div>
        <div class="card-exp-row">
          <span class="exp-pill baxter">🏢 ${m.baxterExp ?? '—'} yrs Baxter</span>
          <span class="exp-pill overall">⭐ ${m.overallExp ?? '—'} yrs Overall</span>
        </div>
        ${skills.length ? `<div class="card-tags">${skillChips}${skillMore}</div>` : ''}
        ${strengths.length ? `<div class="card-tags">${strChips}${strMore}</div>` : ''}
      </div>
    </div>
    <div class="card-footer">
      <button class="btn btn-ghost btn-icon edit-btn"   data-id="${m.id}" title="Edit">✏️</button>
      <button class="btn btn-danger btn-icon delete-btn" data-id="${m.id}" title="Delete">🗑</button>
    </div>`;

  // Click card body → detail view
  card.querySelector('.card-body').addEventListener('click', () => openDetail(m.id));

  // Edit button
  card.querySelector('.edit-btn').addEventListener('click', e => {
    e.stopPropagation();
    openEditModal(m.id);
  });

  // Delete button
  card.querySelector('.delete-btn').addEventListener('click', e => {
    e.stopPropagation();
    openDeleteConfirm(m.id);
  });

  return card;
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ─── Render Hierarchy ────────────────────────────────────
function renderHierarchy() {
  let filtered = getFilteredMembers();
  
  // Move Senthil Kumar Kanakasabai to first position
  filtered.sort((a, b) => {
    if (a.name === 'Senthil Kumar Kanakasabai') return -1;
    if (b.name === 'Senthil Kumar Kanakasabai') return 1;
    return 0;
  });
  
  orgHierarchy.innerHTML = '';

  if (filtered.length === 0) {
    emptyState.classList.add('visible');
    return;
  }
  emptyState.classList.remove('visible');

  // Build a map of managers to their reportees
  const managerMap = new Map();
  filtered.forEach(m => {
    // Ensure managerId is set (could be undefined, null, or empty string)
    const managerId = m.managerId || null;
    if (!managerMap.has(managerId)) {
      managerMap.set(managerId, []);
    }
    managerMap.get(managerId).push(m);
  });

  // Get top-level managers (no manager assigned - use null as key)
  const topLevelManagers = managerMap.get(null) || [];

  // If there are top-level members, display each as a separate hierarchy
  if (topLevelManagers.length > 0) {
    topLevelManagers.forEach(manager => {
      const managerNode = buildHierarchyNode(manager, managerMap);
      orgHierarchy.appendChild(managerNode);
    });
  } else {
    // If no explicit top-level but we have members, display all
    if (filtered.length > 0) {
      filtered.forEach(member => {
        const managerNode = buildHierarchyNode(member, managerMap);
        orgHierarchy.appendChild(managerNode);
      });
    }
  }
}

function buildHierarchyNode(member, managerMap) {
  const container = document.createElement('div');
  container.className = 'hierarchy-node';

  // Manager card
  const card = document.createElement('div');
  card.className = 'hierarchy-card';
  card.style.cursor = 'pointer';

  const avatarHTML = member.photo
    ? `<img src="${member.photo}" alt="${member.name}" class="hierarchy-avatar" />`
    : `<div class="hierarchy-avatar-placeholder">👤</div>`;

  card.innerHTML = `
    ${avatarHTML}
    <div class="hierarchy-card-info">
      <div class="hierarchy-name">${escHtml(member.name)}</div>
      <div class="hierarchy-role">${escHtml(member.jobRole || '—')}</div>
      <div class="hierarchy-id">${escHtml(member.employeeId)}</div>
    </div>`;

  card.addEventListener('click', () => openDetail(member.id));
  container.appendChild(card);

  // Get reportees
  const reportees = managerMap.get(member.id) || [];

  if (reportees.length > 0) {
    const reporteesContainer = document.createElement('div');
    reporteesContainer.className = 'hierarchy-reportees';

    reportees.forEach((reportee, index) => {
      const reporteeNode = buildHierarchyReporteeNode(reportee, managerMap, reportees.length, index);
      reporteesContainer.appendChild(reporteeNode);
    });

    container.appendChild(reporteesContainer);
  }

  return container;
}

function buildHierarchyReporteeNode(member, managerMap, totalReportees, index) {
  const container = document.createElement('div');
  container.className = 'hierarchy-reportee';

  // Reportee card
  const card = document.createElement('div');
  card.className = 'hierarchy-reportee-card';
  card.style.cursor = 'pointer';

  const avatarHTML = member.photo
    ? `<img src="${member.photo}" alt="${member.name}" class="hierarchy-reportee-avatar" />`
    : `<div class="hierarchy-reportee-avatar-placeholder">👤</div>`;

  card.innerHTML = `
    ${avatarHTML}
    <div class="hierarchy-reportee-info">
      <div class="hierarchy-name">${escHtml(member.name)}</div>
      <div class="hierarchy-role">${escHtml(member.jobRole || '—')}</div>
    </div>`;

  card.addEventListener('click', () => openDetail(member.id));
  container.appendChild(card);

  // Get sub-reportees
  const subReportees = managerMap.get(member.id) || [];
  if (subReportees.length > 0) {
    const subReporteesContainer = document.createElement('div');
    subReporteesContainer.className = 'hierarchy-sub-reportees';

    subReportees.forEach((subReportee) => {
      const subNode = buildHierarchyReporteeNode(subReportee, managerMap, 0, 0);
      subReporteesContainer.appendChild(subNode);
    });

    container.appendChild(subReporteesContainer);
  }

  return container;
}

// ─── Full Render ───────────────────────────────────────────
function fullRender() {
  populateFilters();
  updateStats();
  if (currentView === 'hierarchy') {
    orgChartGrid.style.display = 'none';
    orgHierarchy.style.display = '';
    renderHierarchy();
  } else {
    orgChartGrid.style.display = '';
    orgHierarchy.style.display = 'none';
    renderCards();
  }
}

// ─── Photo Handling ───────────────────────────────────────
let currentPhotoDataUrl = null;

photoInput.addEventListener('change', () => {
  const file = photoInput.files[0];
  if (!file) return;

  if (file.size > 5 * 1024 * 1024) {
    showToast('⚠️ Image must be under 5 MB');
    photoInput.value = '';
    return;
  }

  const reader = new FileReader();
  reader.onload = e => {
    currentPhotoDataUrl = e.target.result;
    photoPreview.innerHTML = `<img src="${currentPhotoDataUrl}" alt="Preview" />`;
    removePhotoBtn.style.display = 'inline-flex';
  };
  reader.readAsDataURL(file);
});

removePhotoBtn.addEventListener('click', () => {
  currentPhotoDataUrl = null;
  photoPreview.innerHTML = '<span class="photo-placeholder-icon">👤</span>';
  removePhotoBtn.style.display = 'none';
  photoInput.value = '';
});

// ─── Tag Input Logic ──────────────────────────────────────
function addTag(value, type) {
  const trimmed = value.trim().replace(/,$/, '').trim();
  if (!trimmed) return;

  if (type === 'skill') {
    if (skillTags.includes(trimmed)) return;
    skillTags.push(trimmed);
    renderTags(skillTagsEl, skillTags, 'skill');
  } else if (type === 'strength') {
    if (strengthTags.includes(trimmed)) return;
    strengthTags.push(trimmed);
    renderTags(strengthTagsEl, strengthTags, 'strength');
  } else if (type === 'achievement') {
    if (achievementTags.includes(trimmed)) return;
    achievementTags.push(trimmed);
    renderTags(achievementTagsEl, achievementTags, 'achievement');
  }
}

function removeTag(value, type) {
  if (type === 'skill') {
    skillTags = skillTags.filter(t => t !== value);
    renderTags(skillTagsEl, skillTags, 'skill');
  } else if (type === 'strength') {
    strengthTags = strengthTags.filter(t => t !== value);
    renderTags(strengthTagsEl, strengthTags, 'strength');
  } else if (type === 'achievement') {
    achievementTags = achievementTags.filter(t => t !== value);
    renderTags(achievementTagsEl, achievementTags, 'achievement');
  }
}

function renderTags(container, tags, type) {
  container.innerHTML = '';
  tags.forEach(tag => {
    const chip = document.createElement('span');
    chip.className = `tag-chip ${type}-tag`;
    chip.innerHTML = `${escHtml(tag)}<button class="tag-remove" type="button" aria-label="Remove ${tag}">✕</button>`;
    chip.querySelector('.tag-remove').addEventListener('click', () => removeTag(tag, type));
    container.appendChild(chip);
  });
}

function setupTagInput(inputEl, type) {
  inputEl.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTag(inputEl.value, type);
      inputEl.value = '';
    } else if (e.key === 'Backspace' && inputEl.value === '') {
      const arr = type === 'skill' ? skillTags : type === 'strength' ? strengthTags : achievementTags;
      if (arr.length) removeTag(arr[arr.length - 1], type);
    }
  });

  inputEl.addEventListener('blur', () => {
    if (inputEl.value.trim()) {
      addTag(inputEl.value, type);
      inputEl.value = '';
    }
  });

  // Click wrapper → focus input
  inputEl.closest('.tag-input-wrapper').addEventListener('click', () => inputEl.focus());
}

setupTagInput(skillInput, 'skill');
setupTagInput(strengthInput, 'strength');
setupTagInput(achievementInput, 'achievement');

// ─── Form Validation ──────────────────────────────────────
function clearErrors() {
  ['nameError','idError','roleError','designationError','baxterExpError','overallExpError'].forEach(id => {
    document.getElementById(id).textContent = '';
  });
  [memberName, employeeId, jobRole, designation, baxterExp, overallExp].forEach(el => {
    el.classList.remove('invalid');
  });
}

function validateForm() {
  clearErrors();
  let valid = true;

  const setErr = (inputEl, errId, msg) => {
    document.getElementById(errId).textContent = msg;
    inputEl.classList.add('invalid');
    valid = false;
  };

  if (!memberName.value.trim())
    setErr(memberName, 'nameError', 'Full name is required.');

  if (!employeeId.value.trim())
    setErr(employeeId, 'idError', 'Employee ID is required.');
  else if (members.some(m => m.employeeId === employeeId.value.trim() && m.id !== editingId))
    setErr(employeeId, 'idError', 'This Employee ID already exists.');

  if (!jobRole.value.trim())
    setErr(jobRole, 'roleError', 'Role is required.');

  if (!designation.value.trim())
    setErr(designation, 'designationError', 'Designation is required.');

  if (baxterExp.value === '' || baxterExp.value === null)
    setErr(baxterExp, 'baxterExpError', 'Baxter experience is required.');
  else if (parseFloat(baxterExp.value) < 0)
    setErr(baxterExp, 'baxterExpError', 'Cannot be negative.');

  if (overallExp.value === '' || overallExp.value === null)
    setErr(overallExp, 'overallExpError', 'Overall experience is required.');
  else if (parseFloat(overallExp.value) < 0)
    setErr(overallExp, 'overallExpError', 'Cannot be negative.');
  else if (parseFloat(overallExp.value) < parseFloat(baxterExp.value || 0))
    setErr(overallExp, 'overallExpError', 'Overall exp. must be ≥ Baxter exp.');

  return valid;
}

// ─── Open Add Modal ───────────────────────────────────────
function openAddModal() {
  editingId = null;
  modalTitle.textContent = 'Add Team Member';
  memberForm.reset();
  designation.value     = '';
  responsibilities.value = '';
  careerPath.value      = '';
  additionalNotes.value = '';
  managerSelect.value   = '';
  clearErrors();

  currentPhotoDataUrl = null;
  photoPreview.innerHTML = '<span class="photo-placeholder-icon">👤</span>';
  removePhotoBtn.style.display = 'none';
  photoInput.value = '';

  skillTags       = [];
  strengthTags    = [];
  achievementTags = [];
  renderTags(skillTagsEl,       skillTags,       'skill');
  renderTags(strengthTagsEl,    strengthTags,    'strength');
  renderTags(achievementTagsEl, achievementTags, 'achievement');

  populateManagerSelect();
  openOverlay(modalOverlay);
  setTimeout(() => memberName.focus(), 100);
}

// ─── Open Edit Modal ──────────────────────────────────────
function openEditModal(id) {
  const m = members.find(x => x.id === id);
  if (!m) return;

  editingId = id;
  modalTitle.textContent = 'Edit Team Member';
  clearErrors();

  memberName.value   = m.name;
  employeeId.value   = m.employeeId;
  jobRole.value          = m.jobRole || '';
  designation.value      = m.designation || '';
  baxterExp.value        = m.baxterExp ?? '';
  overallExp.value       = m.overallExp ?? '';
  responsibilities.value = m.responsibilities || '';
  careerPath.value       = m.careerPath || '';
  additionalNotes.value  = m.additionalNotes || '';

  // Photo
  currentPhotoDataUrl = m.photo || null;
  if (m.photo) {
    photoPreview.innerHTML = `<img src="${m.photo}" alt="Preview" />`;
    removePhotoBtn.style.display = 'inline-flex';
  } else {
    photoPreview.innerHTML = '<span class="photo-placeholder-icon">👤</span>';
    removePhotoBtn.style.display = 'none';
  }
  photoInput.value = '';

  // Tags
  skillTags       = [...(m.skills        || [])];
  strengthTags    = [...(m.strengths     || [])];
  achievementTags = [...(m.achievements  || [])];
  renderTags(skillTagsEl,       skillTags,       'skill');
  renderTags(strengthTagsEl,    strengthTags,    'strength');
  renderTags(achievementTagsEl, achievementTags, 'achievement');

  // Manager
  populateManagerSelect();
  managerSelect.value = m.managerId || '';

  closeOverlay(detailOverlay);
  openOverlay(modalOverlay);
  setTimeout(() => memberName.focus(), 100);
}

// ─── Save Member ──────────────────────────────────────────
memberForm.addEventListener('submit', e => {
  e.preventDefault();
  if (!validateForm()) return;

  const memberData = {
    id:         editingId || uid(),
    name:       memberName.value.trim(),
    employeeId: employeeId.value.trim(),
    jobRole:     jobRole.value.trim(),
    designation: designation.value.trim(),
    baxterExp:   parseFloat(baxterExp.value),
    overallExp: parseFloat(overallExp.value),
    photo:            currentPhotoDataUrl,
    managerId:        managerSelect.value || null,
    skills:           [...skillTags],
    strengths:        [...strengthTags],
    achievements:     [...achievementTags],
    responsibilities: responsibilities.value.trim(),
    careerPath:       careerPath.value.trim(),
    additionalNotes:  additionalNotes.value.trim(),
    createdAt:  editingId
                  ? members.find(m => m.id === editingId)?.createdAt
                  : new Date().toISOString(),
    updatedAt:  new Date().toISOString(),
  };

  if (editingId) {
    const idx = members.findIndex(m => m.id === editingId);
    members[idx] = memberData;
    showToast('✅ Member updated successfully!');
  } else {
    members.push(memberData);
    showToast('✅ Member added successfully!');
  }

  saveToStorage();
  closeOverlay(modalOverlay);
  fullRender();
});

// ─── Detail View ──────────────────────────────────────────
function openDetail(id) {
  const m = members.find(x => x.id === id);
  if (!m) return;
  detailId = id;

  const avatarHTML = m.photo
    ? `<img class="detail-avatar" src="${m.photo}" alt="${m.name}" />`
    : `<div class="detail-avatar-placeholder">👤</div>`;

  const managerInfo = m.managerId
    ? (() => {
        const mgr = members.find(x => x.id === m.managerId);
        return mgr ? `<div class="detail-manager-info">👔 Reports to: <strong>${escHtml(mgr.name)}</strong></div>` : '';
      })()
    : '';

  const skillsHTML = (m.skills || []).length
    ? (m.skills.map(s => `<span class="detail-chip skill">${escHtml(s)}</span>`).join(''))
    : '<span class="no-tags">No skills added</span>';

  const strengthsHTML = (m.strengths || []).length
    ? (m.strengths.map(s => `<span class="detail-chip strength">${escHtml(s)}</span>`).join(''))
    : '<span class="no-tags">No strengths added</span>';

  const achievementsHTML = (m.achievements || []).length
    ? (m.achievements.map(s => `<span class="detail-chip achievement">${escHtml(s)}</span>`).join(''))
    : '<span class="no-tags">No achievements added</span>';

  const responsibilitiesHTML = m.responsibilities
    ? `<div class="detail-prose">${escHtml(m.responsibilities).replace(/\n/g, '<br>')}</div>`
    : '<span class="no-tags">Not specified</span>';

  const careerPathHTML = m.careerPath
    ? `<div class="detail-prose">${escHtml(m.careerPath).replace(/\n/g, '<br>')}</div>`
    : '<span class="no-tags">Not specified</span>';

  const additionalNotesHTML = m.additionalNotes
    ? `<div class="detail-prose">${escHtml(m.additionalNotes).replace(/\n/g, '<br>')}</div>`
    : '<span class="no-tags">None</span>';

  detailBody.innerHTML = `
    <div class="detail-hero">
      ${avatarHTML}
      <div class="detail-hero-info">
        <h3>${escHtml(m.name)}</h3>
        <span class="detail-role-badge">${escHtml(m.jobRole || '—')}</span>
        ${m.designation ? `<span class="detail-designation-badge">${escHtml(m.designation)}</span>` : ''}
        <div class="detail-id">ID: ${escHtml(m.employeeId)}</div>
        ${managerInfo}
      </div>
    </div>

    <div class="detail-info-grid">
      <div class="detail-info-item baxter">
        <div class="info-label">🏢 Baxter Experience</div>
        <div class="info-value">${m.baxterExp ?? '—'} years</div>
      </div>
      <div class="detail-info-item overall">
        <div class="info-label">⭐ Overall Experience</div>
        <div class="info-value">${m.overallExp ?? '—'} years</div>
      </div>
    </div>

    <div class="detail-tag-section">
      <div class="section-title">Skill Set</div>
      <div class="detail-tags">${skillsHTML}</div>
    </div>

    <div class="detail-tag-section">
      <div class="section-title">Strengths</div>
      <div class="detail-tags">${strengthsHTML}</div>
    </div>

    <div class="detail-tag-section">
      <div class="section-title">📋 Current Responsibilities</div>
      ${responsibilitiesHTML}
    </div>

    <div class="detail-tag-section">
      <div class="section-title">🚀 Career Path</div>
      ${careerPathHTML}
    </div>

    <div class="detail-tag-section">
      <div class="section-title">🏆 Achievements</div>
      <div class="detail-tags">${achievementsHTML}</div>
    </div>

    <div class="detail-tag-section">
      <div class="section-title">📝 Additional Notes</div>
      ${additionalNotesHTML}
    </div>`;

  openOverlay(detailOverlay);
}

// ─── Delete Flow ──────────────────────────────────────────
function openDeleteConfirm(id) {
  const m = members.find(x => x.id === id);
  if (!m) return;
  deleteId = id;
  deleteNameLabel.textContent = m.name;
  openOverlay(deleteOverlay);
}

confirmDeleteBtn.addEventListener('click', () => {
  members = members.filter(m => m.id !== deleteId);
  saveToStorage();
  closeOverlay(deleteOverlay);
  closeOverlay(detailOverlay);
  showToast('🗑 Member removed.');
  fullRender();
  deleteId = null;
});

// ─── View Toggle ──────────────────────────────────────────
document.getElementById('gridViewBtn').addEventListener('click', () => {
  currentView = 'grid';
  orgChartGrid.style.display = '';
  orgHierarchy.style.display = 'none';
  orgChartGrid.classList.remove('list-view');
  document.getElementById('gridViewBtn').classList.add('active');
  document.getElementById('listViewBtn').classList.remove('active');
  document.getElementById('hierarchyViewBtn').classList.remove('active');
});

document.getElementById('listViewBtn').addEventListener('click', () => {
  currentView = 'list';
  orgChartGrid.style.display = '';
  orgHierarchy.style.display = 'none';
  orgChartGrid.classList.add('list-view');
  document.getElementById('listViewBtn').classList.add('active');
  document.getElementById('gridViewBtn').classList.remove('active');
  document.getElementById('hierarchyViewBtn').classList.remove('active');
});

document.getElementById('hierarchyViewBtn').addEventListener('click', () => {
  currentView = 'hierarchy';
  orgChartGrid.style.display = 'none';
  orgHierarchy.style.display = '';
  renderHierarchy();
  document.getElementById('hierarchyViewBtn').classList.add('active');
  document.getElementById('gridViewBtn').classList.remove('active');
  document.getElementById('listViewBtn').classList.remove('active');
});

// ═══════════════════════════════════════════════════════════
//  WORD DOCUMENT IMPORT ENGINE
// ═══════════════════════════════════════════════════════════

const importOverlay    = document.getElementById('importOverlay');
const dropzone         = document.getElementById('dropzone');
const docxInput        = document.getElementById('docxInput');
const importStep1      = document.getElementById('importStep1');
const importStep2      = document.getElementById('importStep2');
const importStep3      = document.getElementById('importStep3');
const parsingLabel     = document.getElementById('parsingLabel');
const reviewGrid       = document.getElementById('reviewGrid');
const reviewFileInfo   = document.getElementById('reviewFileInfo');
const reviewStatus     = document.getElementById('reviewStatus');
const confirmImportBtn = document.getElementById('confirmImportBtn');
const importFooter     = document.getElementById('importFooter');

// ── Extracted data held here during review ──
let importedData = {};

// ── Open / close import modal ──
function openImportModal() {
  resetImportModal();
  openOverlay(importOverlay);
}

function resetImportModal() {
  importedData = {};
  importStep1.style.display = '';
  importStep2.style.display = 'none';
  importStep3.style.display = 'none';
  confirmImportBtn.style.display = 'none';
  dropzone.classList.remove('dragover', 'error');
  docxInput.value = '';
  reviewGrid.innerHTML = '';
  document.getElementById('importModalTitle').textContent = '📄 Import Profile from Word';
}

// ── Drag-and-drop wiring ──
dropzone.addEventListener('click', () => docxInput.click());

dropzone.addEventListener('dragover', e => {
  e.preventDefault();
  dropzone.classList.add('dragover');
});

dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));

dropzone.addEventListener('drop', e => {
  e.preventDefault();
  dropzone.classList.remove('dragover');
  const file = e.dataTransfer.files[0];
  if (file) handleDocxFile(file);
});

docxInput.addEventListener('change', () => {
  if (docxInput.files[0]) handleDocxFile(docxInput.files[0]);
});

// ── Main file handler ──
function handleDocxFile(file) {
  // Validate type
  const validTypes = [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword'
  ];
  if (!file.name.endsWith('.docx') && !validTypes.includes(file.type)) {
    dropzone.classList.add('error');
    showDropzoneError('Only .docx files are supported.');
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    dropzone.classList.add('error');
    showDropzoneError('File must be under 10 MB.');
    return;
  }

  // Show parsing step
  importStep1.style.display = 'none';
  importStep2.style.display = '';
  parsingLabel.textContent = 'Reading document…';

  const reader = new FileReader();
  reader.onload = async e => {
    try {
      parsingLabel.textContent = 'Extracting text…';
      const arrayBuffer = e.target.result;

      // Use mammoth to extract raw text
      const result = await mammoth.extractRawText({ arrayBuffer });
      const rawText = result.value;

      parsingLabel.textContent = 'Mapping fields…';
      await sleep(300); // brief pause so user sees the step

      importedData = parseDocumentText(rawText);
      importedData._fileName = file.name;

      showReviewStep(file.name, rawText);
    } catch (err) {
      importStep2.style.display = 'none';
      importStep1.style.display = '';
      dropzone.classList.add('error');
      showDropzoneError('Could not read the document. Please check the file and try again.');
      console.error('Mammoth error:', err);
    }
  };
  reader.readAsArrayBuffer(file);
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function showDropzoneError(msg) {
  const existing = dropzone.querySelector('.dropzone-error-msg');
  if (existing) existing.remove();
  const el = document.createElement('div');
  el.className = 'dropzone-error-msg';
  el.textContent = '⚠️ ' + msg;
  dropzone.appendChild(el);
}

// ── Smart text parser ──
// Segment-based: scan every line; when a label is matched it starts a new
// segment and all following non-blank lines belong to it until the next label.
function parseDocumentText(text) {

  const data = {
    name: '', employeeId: '', jobRole: '', designation: '',
    baxterExp: '', overallExp: '',
    skills: [], strengths: [], achievements: [],
    responsibilities: '', careerPath: '', additionalNotes: ''
  };

  // All recognised label aliases per field
  const labelMap = [
    { field: 'name',
      keys: ['name', 'full name', 'employee name'] },
    { field: 'employeeId',
      keys: ['employee id', 'emp id', 'emp. id', 'empid', 'employee no',
             'employee number', 'emp no', 'staff id', 'id'] },
    { field: 'jobRole',
      keys: ['role', 'job role', 'job title', 'title', 'position',
             'current role', 'current position'] },
    { field: 'designation',
      keys: ['designation', 'job designation', 'grade'] },
    { field: 'baxterExp',
      keys: ['baxter experience', 'baxter exp', 'baxter exp.',
             'experience at baxter', 'years at baxter', 'baxter years',
             'tenure at baxter', 'baxter tenure'] },
    { field: 'overallExp',
      keys: ['overall experience', 'total experience', 'overall exp',
             'total exp', 'years of experience', 'total years',
             'work experience', 'total work experience',
             'years of work experience'] },
    { field: 'skills',
      keys: ['skills', 'skill set', 'skillset', 'key skills',
             'technical skills', 'core skills', 'skill-set'] },
    { field: 'strengths',
      keys: ['strengths', 'key strengths', 'core strengths',
             'personal strengths', 'strength'] },
    { field: 'responsibilities',
      keys: ['responsibilities', 'current responsibilities',
             'key responsibilities', 'job responsibilities',
             'roles and responsibilities', 'current responsibility'] },
    { field: 'careerPath',
      keys: ['career path', 'career progression', 'career goals',
             'career development', 'career aspiration',
             'career aspirations', 'career plan', 'career'] },
    { field: 'achievements',
      keys: ['achievements', 'key achievements', 'accomplishments',
             'notable achievements', 'achievement',
             'awards and achievements', 'awards'] },
    { field: 'additionalNotes',
      keys: ['notes', 'additional notes', 'comments', 'other notes',
             'remarks', 'additional information', 'other information',
             'additional'] },
  ];

  const listFields  = new Set(['skills', 'strengths', 'achievements']);
  const proseFields = new Set(['responsibilities', 'careerPath', 'additionalNotes']);

  // Normalise a raw string for label matching:
  // strips bold/italic markers, leading bullets, trailing punctuation.
  function normLabel(raw) {
    return raw
      .replace(/[*_~#]+/g, '')                          // bold/italic/heading
      .replace(/^[-\u2022\u2023\u25e6\u2043\u2219>\s]+/, '') // leading bullets
      .replace(/[:\-.\u2013\u2014]+$/, '')               // trailing punctuation
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  // Try to match a line as a field label.
  // Returns { field, inlineValue } or null.
  function matchLabel(line) {
    if (!line.trim()) return null;

    // Try "Label: value" — split on FIRST colon only
    const ci = line.indexOf(':');
    if (ci > 0) {
      const lp = normLabel(line.slice(0, ci));
      const vp = line.slice(ci + 1).trim();
      const e  = labelMap.find(x => x.keys.includes(lp));
      if (e) return { field: e.field, inlineValue: vp };
    }

    // Try bare heading (whole line is a label)
    const norm = normLabel(line);
    const e    = labelMap.find(x => x.keys.includes(norm));
    if (e) return { field: e.field, inlineValue: '' };

    return null;
  }

  // Parse a single content line into list items
  function parseListItems(line) {
    const s = line
      .replace(/^[-\u2022\u2023\u25e6\u2043\u2219*>]+\s*/, '') // leading bullet
      .replace(/^\d+[.)\s]+/, '')                               // leading number
      .trim();
    if (!s) return [];
    if (s.includes(',') || s.includes(';')) {
      return s.split(/[,;]+/).map(x => x.trim()).filter(Boolean);
    }
    return [s];
  }

  // ── Build segments ──────────────────────────────────────────────────────
  // Each segment = { field, inlineValue, bodyLines[] }
  const segments = [];
  let current    = null;

  for (const rawLine of text.split(/\r?\n/)) {
    const line    = rawLine.trim();
    const matched = matchLabel(line);

    if (matched) {
      current = { field: matched.field, inlineValue: matched.inlineValue, bodyLines: [] };
      segments.push(current);
    } else if (current && line.length > 0) {
      current.bodyLines.push(line);
    }
    // blank lines are silently skipped
  }

  // ── Process segments into data ──────────────────────────────────────────
  for (const { field, inlineValue, bodyLines } of segments) {

    if (listFields.has(field)) {
      const items = [];
      if (inlineValue) items.push(...parseListItems(inlineValue));
      for (const bl of bodyLines) items.push(...parseListItems(bl));
      // Merge (handles duplicate headings in the doc)
      data[field] = [...new Set([...data[field], ...items].filter(Boolean))];

    } else if (proseFields.has(field)) {
      const parts = [];
      if (inlineValue) parts.push(inlineValue);
      parts.push(...bodyLines);
      const joined = parts.join('\n').trim();
      data[field] = data[field] ? data[field] + '\n' + joined : joined;

    } else {
      // Scalar — only set once (first occurrence wins)
      if (!data[field]) {
        const raw = inlineValue || bodyLines[0] || '';
        data[field] = cleanExpValue(field, raw.trim());
      }
    }
  }

  return data;
}

function splitListValue(str) {
  return str.split(/[,;|]+/).map(s => s.trim()).filter(Boolean);
}

function cleanExpValue(field, val) {
  if (field === 'baxterExp' || field === 'overallExp') {
    // Extract numeric part: "5 years", "5.5 yrs", "5"
    const num = parseFloat(val.replace(/[^\d.]/g, ''));
    return isNaN(num) ? '' : String(num);
  }
  return val;
}

// ── Review Step ──
function showReviewStep(fileName, rawText) {
  importStep2.style.display = 'none';
  importStep3.style.display = '';
  confirmImportBtn.style.display = 'inline-flex';

  // Wire up the raw-text debug panel
  const rawTextPanel = document.getElementById('rawTextPanel');
  const rawTextBody  = document.getElementById('rawTextBody');
  const showRawBtn   = document.getElementById('showRawBtn');
  const hideRawBtn   = document.getElementById('hideRawBtn');
  if (rawTextBody)  rawTextBody.textContent = rawText;
  if (showRawBtn)   showRawBtn.onclick = () => { rawTextPanel.style.display = ''; showRawBtn.style.display = 'none'; };
  if (hideRawBtn)   hideRawBtn.onclick = () => { rawTextPanel.style.display = 'none'; showRawBtn.style.display = ''; };
  if (rawTextPanel) rawTextPanel.style.display = 'none';

  reviewFileInfo.innerHTML =
    `<span class="review-file-icon">📄</span> <strong>${escHtml(fileName)}</strong>`;

  const filledCount = countFilledFields(importedData);
  const totalFields = 12;
  reviewStatus.innerHTML =
    `<span class="review-badge ${filledCount >= 9 ? 'good' : filledCount >= 5 ? 'partial' : 'low'}">
      ${filledCount}/${totalFields} fields extracted
    </span>`;

  // Build editable review grid
  reviewGrid.innerHTML = '';

  const fieldDefs = [
    { key: 'name',             label: 'Full Name',                type: 'text',     required: true },
    { key: 'employeeId',       label: 'Employee ID',              type: 'text',     required: true },
    { key: 'jobRole',          label: 'Role',                     type: 'text',     required: true },
    { key: 'designation',      label: 'Designation',              type: 'text',     required: true },
    { key: 'baxterExp',        label: 'Baxter Experience',        type: 'number',   required: true, suffix: 'yrs' },
    { key: 'overallExp',       label: 'Overall Experience',       type: 'number',   required: true, suffix: 'yrs' },
    { key: 'skills',           label: 'Skill Set',                type: 'tags',     required: false },
    { key: 'strengths',        label: 'Strengths',                type: 'tags',     required: false },
    { key: 'responsibilities', label: 'Current Responsibilities', type: 'textarea', required: false },
    { key: 'careerPath',       label: 'Career Path',              type: 'textarea', required: false },
    { key: 'achievements',     label: 'Achievements',             type: 'tags',     required: false },
    { key: 'additionalNotes',  label: 'Additional Notes',         type: 'textarea', required: false },
  ];

  fieldDefs.forEach(def => {
    const val = importedData[def.key];
    const isEmpty = def.type === 'tags' ? (!val || val.length === 0) : !val;
    const row = document.createElement('div');
    row.className = `review-row ${isEmpty && def.required ? 'review-row-missing' : isEmpty ? 'review-row-empty' : 'review-row-filled'}`;

    let inputHTML = '';
    if (def.type === 'tags') {
      const tagStr = (val || []).join(', ');
      inputHTML = `
        <input class="review-input" type="text"
          data-key="${def.key}" data-type="tags"
          value="${escHtml(tagStr)}"
          placeholder="Comma-separated values…" />
        <span class="review-input-hint">Separate multiple values with commas</span>`;
    } else if (def.type === 'textarea') {
      inputHTML = `
        <textarea class="review-input review-textarea"
          data-key="${def.key}" data-type="textarea"
          rows="3"
          placeholder="Enter ${def.label.toLowerCase()}…">${escHtml(String(val || ''))}</textarea>`;
    } else if (def.suffix) {
      inputHTML = `
        <div class="review-suffix-wrap">
          <input class="review-input" type="number"
            data-key="${def.key}" data-type="number"
            value="${escHtml(String(val || ''))}"
            min="0" max="60" step="0.5"
            placeholder="0" />
          <span class="review-suffix">${def.suffix}</span>
        </div>`;
    } else {
      inputHTML = `
        <input class="review-input" type="text"
          data-key="${def.key}" data-type="text"
          value="${escHtml(String(val || ''))}"
          placeholder="Enter ${def.label.toLowerCase()}…" />`;
    }

    row.innerHTML = `
      <div class="review-row-label">
        ${def.required ? `<span class="required">*</span>` : ''}
        ${escHtml(def.label)}
        ${isEmpty && def.required ? '<span class="missing-badge">Missing</span>' : ''}
        ${!isEmpty ? '<span class="found-badge">✓ Found</span>' : ''}
      </div>
      <div class="review-row-input">${inputHTML}</div>`;

    reviewGrid.appendChild(row);
  });

  // Live-sync inputs back to importedData
  reviewGrid.querySelectorAll('.review-input').forEach(input => {
    input.addEventListener('input', () => {
      const key  = input.dataset.key;
      const type = input.dataset.type;
      if (type === 'tags') {
        importedData[key] = input.value.split(',').map(s => s.trim()).filter(Boolean);
      } else {
        importedData[key] = input.value;
      }
    });
  });
}

function countFilledFields(d) {
  let n = 0;
  if (d.name)                                    n++;
  if (d.employeeId)                              n++;
  if (d.jobRole)                                 n++;
  if (d.designation)                             n++;
  if (d.baxterExp)                               n++;
  if (d.overallExp)                              n++;
  if (d.skills        && d.skills.length)        n++;
  if (d.strengths     && d.strengths.length)     n++;
  if (d.responsibilities)                        n++;
  if (d.careerPath)                              n++;
  if (d.achievements  && d.achievements.length)  n++;
  if (d.additionalNotes)                         n++;
  return n;
}

// ── Confirm import → create member ──
confirmImportBtn.addEventListener('click', () => {
  // Sync latest values from review inputs
  reviewGrid.querySelectorAll('.review-input').forEach(input => {
    const key  = input.dataset.key;
    const type = input.dataset.type;
    if (type === 'tags') {
      importedData[key] = input.value.split(',').map(s => s.trim()).filter(Boolean);
    } else {
      importedData[key] = input.value;
    }
  });

  // Basic required-field check
  const required = ['name', 'employeeId', 'jobRole', 'designation', 'baxterExp', 'overallExp'];
  const missing  = required.filter(k => !importedData[k]);
  if (missing.length) {
    showToast(`⚠️ Please fill in: ${missing.join(', ')}`);
    // Highlight missing rows
    reviewGrid.querySelectorAll('.review-input').forEach(input => {
      if (missing.includes(input.dataset.key)) {
        input.style.borderColor = 'var(--danger)';
        input.focus();
      }
    });
    return;
  }

  // Duplicate ID check
  if (members.some(m => m.employeeId === importedData.employeeId)) {
    showToast('⚠️ Employee ID already exists. Please update it in the review form.');
    reviewGrid.querySelectorAll('.review-input').forEach(input => {
      if (input.dataset.key === 'employeeId') {
        input.style.borderColor = 'var(--danger)';
        input.focus();
      }
    });
    return;
  }

  const memberData = {
    id:               uid(),
    name:             importedData.name,
    employeeId:       importedData.employeeId,
    jobRole:          importedData.jobRole,
    designation:      importedData.designation,
    baxterExp:        parseFloat(importedData.baxterExp) || 0,
    overallExp:       parseFloat(importedData.overallExp) || 0,
    photo:            null,
    managerId:        null,  // Add managerId for new imported members
    skills:           importedData.skills           || [],
    strengths:        importedData.strengths         || [],
    achievements:     importedData.achievements      || [],
    responsibilities: importedData.responsibilities  || '',
    careerPath:       importedData.careerPath        || '',
    additionalNotes:  importedData.additionalNotes   || '',
    createdAt:        new Date().toISOString(),
    updatedAt:        new Date().toISOString(),
  };

  members.push(memberData);
  saveToStorage();
  closeOverlay(importOverlay);
  fullRender();
  showToast(`✅ Profile created for ${memberData.name}!`);
});

// ── Template download ──
document.getElementById('downloadTemplateBtn').addEventListener('click', () => {
  const template = [
    'TEAM MEMBER PROFILE',
    '====================',
    '',
    'Name: Jane Smith',
    'Employee ID: EMP-0042',
    'Role: Senior Software Engineer',
    'Designation: Associate Manager',
    'Baxter Experience: 3 years',
    'Overall Experience: 8 years',
    '',
    'Skills:',
    '- Python',
    '- SQL',
    '- Azure',
    '- Agile',
    '',
    'Strengths:',
    '- Problem Solving',
    '- Team Collaboration',
    '- Communication',
    '',
    'Current Responsibilities:',
    'Leading the backend development team and overseeing sprint planning.',
    'Collaborating with cross-functional teams to deliver product features.',
    '',
    'Career Path:',
    'Started as a Junior Developer in 2016, promoted to Senior Engineer in 2020.',
    'Aspiring to move into an Engineering Manager role within 2 years.',
    '',
    'Achievements:',
    '- Delivered Project X 2 weeks ahead of schedule',
    '- Reduced system latency by 40%',
    '- Mentored 3 junior engineers',
    '',
    'Additional Notes:',
    'Currently enrolled in an AWS Solutions Architect certification program.',
  ].join('\n');

  const blob = new Blob([template], { type: 'text/plain' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = 'profile_template.txt';
  a.click();
  URL.revokeObjectURL(url);
  showToast('📥 Template downloaded!');
});

// ── Import modal close wiring ──
document.getElementById('openImportBtn').addEventListener('click', openImportModal);
document.getElementById('closeImportBtn').addEventListener('click', () => closeOverlay(importOverlay));
document.getElementById('cancelImportBtn').addEventListener('click', () => closeOverlay(importOverlay));
importOverlay.addEventListener('click', e => { if (e.target === importOverlay) closeOverlay(importOverlay); });

// ─── Event Wiring ─────────────────────────────────────────
document.getElementById('openModalBtn').addEventListener('click', openAddModal);
document.getElementById('emptyAddBtn').addEventListener('click', openAddModal);

document.getElementById('closeModalBtn').addEventListener('click', () => closeOverlay(modalOverlay));
document.getElementById('cancelBtn').addEventListener('click',     () => closeOverlay(modalOverlay));

document.getElementById('closeDetailBtn').addEventListener('click', () => closeOverlay(detailOverlay));
editFromDetailBtn.addEventListener('click',   () => openEditModal(detailId));
deleteFromDetailBtn.addEventListener('click', () => {
  closeOverlay(detailOverlay);
  openDeleteConfirm(detailId);
});

document.getElementById('closeDeleteBtn').addEventListener('click',  () => closeOverlay(deleteOverlay));
document.getElementById('cancelDeleteBtn').addEventListener('click', () => closeOverlay(deleteOverlay));

// Close on backdrop click
[modalOverlay, detailOverlay, deleteOverlay].forEach(overlay => {
  overlay.addEventListener('click', e => {
    if (e.target === overlay) closeOverlay(overlay);
  });
});

// Search & filter
searchInput.addEventListener('input', () => {
  if (currentView === 'hierarchy') {
    renderHierarchy();
  } else {
    renderCards();
  }
});
roleFilter.addEventListener('change', () => {
  if (currentView === 'hierarchy') {
    renderHierarchy();
  } else {
    renderCards();
  }
});

// ─── Boot ─────────────────────────────────────────────────
loadFromStorage();
fullRender();
