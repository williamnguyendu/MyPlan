function renderGroupsPage() {
  const tbody = document.getElementById('groupsTableBody');
  if (!state.groups.length) { tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#64748b;">Chưa có nhóm công việc nào.</td></tr>`; return; }
  tbody.innerHTML = state.groups.map((g) => `<tr><td><strong>${escapeHtml(g.tenNhomCongViec)}</strong></td><td>${getGroupTypeBadgeHtml(g.loaiCongViec)}</td><td>${g.thuTuHienThi}</td><td><span class="${g.trangThaiSuDung ? 'badge-active' : 'badge-inactive'}">${g.trangThaiSuDung ? 'TRUE (Đang hiển thị)' : 'FALSE (Đang ẩn)'}</span></td><td><div class="group-actions-cell"><button type="button" class="btn-outline" data-edit-group="${escapeHtml(g.maNhomCongViec)}">Chỉnh sửa</button><button type="button" class="btn-danger" data-delete-group="${escapeHtml(g.maNhomCongViec)}">Xoá</button></div></td></tr>`).join('');
  tbody.querySelectorAll('[data-edit-group]').forEach((b) => b.addEventListener('click', () => { const grp = state.groups.find((g) => g.maNhomCongViec === b.dataset.editGroup); if (grp) openGroupModal(grp); }));
  tbody.querySelectorAll('[data-delete-group]').forEach((b) => b.addEventListener('click', () => { const grp = state.groups.find((g) => g.maNhomCongViec === b.dataset.deleteGroup); if (grp) handleDeleteGroup(grp); }));
}

function openGroupModal(group = null) {
  state.editingGroup = group;
  document.getElementById('groupModalError').classList.add('hidden');
  document.getElementById('groupModalTitle').textContent = group ? 'Chỉnh sửa nhóm công việc' : 'Thêm nhóm công việc mới';
  document.getElementById('groupCode').value = group ? group.maNhomCongViec : '';
  document.getElementById('groupName').value = group ? group.tenNhomCongViec : '';
  document.getElementById('groupOrder').value = group ? group.thuTuHienThi : state.groups.length + 1;
  document.getElementById('groupActive').checked = group ? group.trangThaiSuDung : true;
  document.querySelectorAll('input[name="groupTypeRadio"]').forEach((r) => { r.checked = r.value === (group && group.loaiCongViec === 'Công ty' ? 'Công ty' : 'Cá nhân'); });
  document.getElementById('btnDeleteGroupInModal').classList.toggle('hidden', !group);
  document.getElementById('groupModal').classList.remove('hidden');
  setTimeout(() => document.getElementById('groupName').focus(), 40);
}

function closeGroupModal() { document.getElementById('groupModal').classList.add('hidden'); }

async function handleSaveGroupSubmit(e) {
  e.preventDefault();
  const err = document.getElementById('groupModalError'); err.classList.add('hidden');
  const loaiCongViec = document.querySelector('input[name="groupTypeRadio"]:checked')?.value || '';
  const res = await callApi('saveGroup', { isEdit: Boolean(state.editingGroup), maNhomCongViec: document.getElementById('groupCode').value.trim(), tenNhomCongViec: document.getElementById('groupName').value.trim(), thuTuHienThi: Number(document.getElementById('groupOrder').value), trangThaiSuDung: document.getElementById('groupActive').checked, loaiCongViec });
  if (!res.success) { err.textContent = res.message || 'Không thể lưu nhóm.'; err.classList.remove('hidden'); return; }
  state.groups = res.groups || []; populateGroupFilterSelects(); closeGroupModal(); renderCurrentPage();
}

async function handleDeleteGroup(group) {
  if (!(await openConfirmPopup({ title: 'Xoá nhóm công việc', message: `Bạn có chắc chắn muốn xoá nhóm "${group.tenNhomCongViec}"?`, confirmLabel: 'Xoá nhóm' }))) return;
  closeGroupModal();
  const res = await callApi('deleteGroup', { maNhomCongViec: group.maNhomCongViec });
  if (!res || !res.success) { openGroupModal(group); const err = document.getElementById('groupModalError'); err.textContent = (res && res.message) || 'Không thể xoá nhóm.'; err.classList.remove('hidden'); return; }
  state.groups = res.groups || []; populateGroupFilterSelects(); renderCurrentPage();
}

function bindGroupEvents() {
  document.getElementById('btnOpenNewGroup').addEventListener('click', () => openGroupModal(null));
  document.getElementById('btnCloseGroupModal').addEventListener('click', closeGroupModal);
  document.getElementById('btnCancelGroup').addEventListener('click', closeGroupModal);
  document.getElementById('groupForm').addEventListener('submit', handleSaveGroupSubmit);
  document.getElementById('btnDeleteGroupInModal').addEventListener('click', () => { if (state.editingGroup) handleDeleteGroup(state.editingGroup); });
}