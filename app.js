const API_ROOT = "https://images-api.nasa.gov";
let state = { q: "", media: "image", page: 1, total: 0, items: [] };

const els = {
  form: document.getElementById("searchForm"),
  q: document.getElementById("q"),
  media: document.getElementById("mediaType"),
  results: document.getElementById("results"),
  status: document.getElementById("status"),
  prev: document.getElementById("prev"),
  next: document.getElementById("next"),
  pageLabel: document.getElementById("pageLabel"),
};

els.form.addEventListener("submit", (e) => {
  e.preventDefault();
  state.q = els.q.value.trim();
  state.media = els.media.value;
  state.page = 1;
  search();
});

els.prev.addEventListener("click", () => {
  if (state.page > 1) { state.page--; search(); }
});
els.next.addEventListener("click", () => {
  state.page++; search();
});

async function search() {
  if (!state.q) { setStatus("Enter a search term"); return; }
  setStatus("Loading…");
  els.results.innerHTML = "";

  const url = new URL(`${API_ROOT}/search`);
  url.searchParams.set("q", state.q);
  url.searchParams.set("media_type", state.media);
  url.searchParams.set("page", String(state.page));

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    const collection = data.collection || {};
    state.items = Array.isArray(collection.items) ? collection.items : [];
    state.total = Number(collection.metadata?.total_hits || 0);

    render();
    setStatus(`${state.total.toLocaleString()} result(s)`);
  } catch (err) {
    setStatus(`Error: ${err.message}`);
    console.error(err);
  }
}

function render() {
  els.results.innerHTML = "";
  els.pageLabel.textContent = `Page ${state.page}`;
  els.prev.disabled = state.page <= 1;
  // Next is optimistic; NASA caps around 100 pages—adjust if you want to check edges
  els.next.disabled = state.items.length === 0;

  for (const item of state.items) {
    const d = (item.data && item.data[0]) || {};
    const l = (item.links && item.links[0]) || {};
    const nasaId = d.nasa_id;
    const title = d.title || "Untitled";
    const center = d.center || "";
    const date = (d.date_created || "").slice(0, 10);
    const thumb = l.href || "";

    const card = document.createElement("article");
    card.className = "card";

    const img = document.createElement("img");
    img.className = "thumb";
    img.src = thumb;
    img.alt = title;

    const meta = document.createElement("div");
    meta.className = "meta";
    meta.innerHTML = `
      <div class="title">${escapeHTML(title)}</div>
      <div class="center">${escapeHTML(center)}</div>
      <div class="date">${escapeHTML(date)}</div>
    `;

    const actions = document.createElement("div");
    actions.className = "actions";

    const viewBtn = document.createElement("button");
    viewBtn.textContent = "View HD";
    viewBtn.addEventListener("click", () => openBestAsset(nasaId));

    const metaLink = document.createElement("a");
    metaLink.href = `${API_ROOT}/metadata/${encodeURIComponent(nasaId)}`;
    metaLink.target = "_blank";
    metaLink.rel = "noopener";
    metaLink.textContent = "Metadata";

    actions.append(viewBtn, metaLink);
    meta.appendChild(actions);

    card.append(img, meta);
    els.results.appendChild(card);
  }
}

async function openBestAsset(nasaId) {
  try {
    // /asset/{nasa_id} returns a list of file URLs (various sizes, JSON, etc.)
    const res = await fetch(`${API_ROOT}/asset/${encodeURIComponent(nasaId)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const items = data.collection?.items || [];

    // Prefer an original/large JPG; fall back to first item
    const pick =
      items.find(i => /\.jpg$/i.test(i.href) && /orig/i.test(i.href)) ||
      items.find(i => /\.jpg$/i.test(i.href)) ||
      items[0];

    if (pick?.href) {
      // Opening images in a new tab doesn't require CORS for <img> navigation.
      window.open(pick.href, "_blank", "noopener");
    } else {
      alert("No asset found for this item.");
    }
  } catch (err) {
    console.error(err);
    alert("Could not load asset manifest.");
  }
}

function setStatus(text) { els.status.textContent = text; }

function escapeHTML(s="") {
  return s.replace(/[&<>"']/g, c =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;', "'":'&#39;'}[c])
  );
}


state.q = "moon";
search();
