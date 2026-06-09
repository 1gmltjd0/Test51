const statusEl = document.getElementById("status");
const listEl = document.getElementById("memo-list");
const formEl = document.getElementById("memo-form");
const formTitleEl = document.getElementById("form-title");
const submitButtonEl = document.getElementById("submit-button");
const cancelEditEl = document.getElementById("cancel-edit");
const searchInputEl = document.getElementById("search-input");
const sortSelectEl = document.getElementById("sort-select");

let editingId = null;
let latestMemos = [];

function setStatus(message) {
  statusEl.textContent = message || "";
}

async function apiRequest(url, options = {}) {
  const res = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    ...options
  });

  const json = await res.json().catch(() => ({}));

  if (!res.ok || json.success === false) {
    throw new Error(json.message || res.statusText || "요청 실패");
  }

  return json;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function renderMemoList(memos) {
  listEl.innerHTML = "";

  if (memos.length === 0) {
    listEl.innerHTML = '<li class="empty">아직 메모가 없습니다.</li>';
    return;
  }

  for (const memo of memos) {
    const item = document.createElement("li");
    item.className = "memo-card";
    item.innerHTML = `
      <div class="memo-main">
        <div class="memo-title-row">
          <strong>${memo.pinned ? "핀 " : ""}${escapeHtml(memo.title)}</strong>
          <time>${escapeHtml(memo.updated_at || memo.created_at || "")}</time>
        </div>
        <p>${escapeHtml(memo.content || "")}</p>
        ${
          memo.image_url
            ? `<img src="${escapeHtml(memo.image_url)}" alt="${escapeHtml(memo.title)} 이미지" loading="lazy" />`
            : ""
        }
      </div>
      <div class="memo-actions">
        <button type="button" data-action="edit" data-id="${memo.id}">수정</button>
        <button type="button" data-action="pin" data-id="${memo.id}">
          ${memo.pinned ? "핀 해제" : "핀"}
        </button>
        <button type="button" data-action="delete" data-id="${memo.id}" class="danger">삭제</button>
      </div>
    `;
    listEl.appendChild(item);
  }
}

async function loadMemos() {
  const params = new URLSearchParams({
    sort: sortSelectEl.value,
    limit: "100"
  });
  const keyword = searchInputEl.value.trim();

  if (keyword) {
    params.set("q", keyword);
  }

  try {
    setStatus("목록 불러오는 중...");
    const result = await apiRequest(`/memos?${params.toString()}`);
    latestMemos = result.data || [];
    renderMemoList(latestMemos);
    setStatus("");
  } catch (err) {
    setStatus(err.message);
  }
}

function getFormMemo() {
  const formData = new FormData(formEl);

  return {
    title: formData.get("title").trim(),
    content: formData.get("content").trim(),
    image_url: formData.get("image_url").trim() || null,
    pinned: formData.get("pinned") === "on"
  };
}

function resetEditMode() {
  editingId = null;
  formEl.reset();
  formTitleEl.textContent = "새 메모";
  submitButtonEl.textContent = "저장";
  cancelEditEl.hidden = true;
}

async function startEdit(id) {
  try {
    const result = await apiRequest(`/memos/${id}`);
    const memo = result.data;

    editingId = memo.id;
    formEl.elements.title.value = memo.title;
    formEl.elements.content.value = memo.content || "";
    formEl.elements.image_url.value = memo.image_url || "";
    formEl.elements.pinned.checked = Boolean(memo.pinned);
    formTitleEl.textContent = "메모 수정";
    submitButtonEl.textContent = "수정 저장";
    cancelEditEl.hidden = false;
    formEl.elements.title.focus();
  } catch (err) {
    setStatus(err.message);
  }
}

async function saveMemo(event) {
  event.preventDefault();
  const memo = getFormMemo();

  if (!memo.title) {
    setStatus("제목은 필수입니다.");
    return;
  }

  const path = editingId ? `/memos/${editingId}` : "/memos";
  const method = editingId ? "PUT" : "POST";
  const wasEditing = Boolean(editingId);

  try {
    submitButtonEl.disabled = true;
    setStatus(editingId ? "수정 중..." : "저장 중...");
    await apiRequest(path, {
      method,
      body: JSON.stringify(memo)
    });
    resetEditMode();
    await loadMemos();
    setStatus(wasEditing ? "수정했습니다." : "저장했습니다.");
  } catch (err) {
    setStatus(err.message);
  } finally {
    submitButtonEl.disabled = false;
  }
}

async function deleteMemo(id) {
  if (!confirm("정말 삭제할까요?")) return;

  try {
    setStatus("삭제 중...");
    await apiRequest(`/memos/${id}`, { method: "DELETE" });
    if (editingId === id) resetEditMode();
    await loadMemos();
    setStatus("삭제했습니다.");
  } catch (err) {
    setStatus(err.message);
  }
}

async function togglePin(id) {
  const memo = latestMemos.find((item) => item.id === id);
  if (!memo) {
    setStatus("메모를 찾을 수 없습니다.");
    return;
  }

  try {
    setStatus("핀 상태 변경 중...");
    await apiRequest(`/memos/${id}`, {
      method: "PUT",
      body: JSON.stringify({
        title: memo.title,
        content: memo.content || "",
        image_url: memo.image_url || null,
        pinned: !memo.pinned
      })
    });
    await loadMemos();
    setStatus("핀 상태를 변경했습니다.");
  } catch (err) {
    setStatus(err.message);
  }
}

formEl.addEventListener("submit", saveMemo);
cancelEditEl.addEventListener("click", resetEditMode);
sortSelectEl.addEventListener("change", loadMemos);
searchInputEl.addEventListener("input", () => {
  window.clearTimeout(searchInputEl.searchTimer);
  searchInputEl.searchTimer = window.setTimeout(loadMemos, 250);
});

listEl.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const id = Number(button.dataset.id);
  const action = button.dataset.action;

  if (action === "edit") await startEdit(id);
  if (action === "delete") await deleteMemo(id);
  if (action === "pin") await togglePin(id);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && editingId) {
    resetEditMode();
  }
});

loadMemos();
