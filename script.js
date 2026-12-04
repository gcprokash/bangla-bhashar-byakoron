/* SSC বাংলা ভাষার ব্যাকরণ — মূল জাভাস্ক্রিপ্ট */
(function () {
  "use strict";
  const state = { topics: [], currentTopicId: null, topicData: null, activeCategory: "all", activeSubtype: "all", searchQuery: "", defsExpanded: true };
  const dom = {
    topicNav: document.getElementById("topicNav"), footerTopic: document.getElementById("footerTopic"), footerYear: document.getElementById("footerYear"), footerTopBtn: document.getElementById("footerTopBtn"), statusBox: document.getElementById("statusBox"), chapterBadge: document.getElementById("chapterBadge"), topicTitle: document.getElementById("topicTitle"), topicSource: document.getElementById("topicSource"),
    statExamples: document.getElementById("statExamples"), statCategories: document.getElementById("statCategories"), statDefinitions: document.getElementById("statDefinitions"), definitionsGrid: document.getElementById("definitionsGrid"), toggleDefsBtn: document.getElementById("toggleDefsBtn"),
    searchInput: document.getElementById("searchInput"), clearSearchBtn: document.getElementById("clearSearchBtn"), subtypeSelect: document.getElementById("subtypeSelect"), categoryChips: document.getElementById("categoryChips"), resultsCount: document.getElementById("resultsCount"),
    examplesContainer: document.getElementById("examplesContainer"), printBtn: document.getElementById("printBtn"), themeToggleBtn: document.getElementById("themeToggleBtn"), backToTopBtn: document.getElementById("backToTopBtn"), footerProgressFill: document.getElementById("footerProgressFill"), footerProgressText: document.getElementById("footerProgressText")
  };
  const BN_DIGITS = ["০","১","২","৩","৪","৫","৬","৭","৮","৯"];
  function toBnNum(num) { return String(num).replace(/\d/g, d => BN_DIGITS[Number(d)]); }
  function getTotalExamples(meta, categories) {
    const declared = meta.totalExamples ?? meta.total_examples;
    if (declared !== undefined && declared !== null && Number.isFinite(Number(declared))) return Number(declared);
    return categories.reduce((sum, category) => sum + (category.examples || []).length, 0);
  }
  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;");
  }
  function highlightText(text, query) {
    const safe = escapeHtml(text);
    if (!query) return safe;
    const escapedQuery = query.replace(/[.*+?^\u0024{}()|[\]\\]/g, "\\$&");
    return safe.replace(new RegExp("(" + escapedQuery + ")", "gi"), "<mark>$1</mark>");
  }
  let copyToastTimer;
  function showCopyToast(message) {
    let toast = document.getElementById("copyToast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "copyToast";
      toast.className = "copy-toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add("visible");
    clearTimeout(copyToastTimer);
    copyToastTimer = setTimeout(() => toast.classList.remove("visible"), 1600);
  }
  function showStatus(msg) { dom.statusBox.innerHTML = msg; dom.statusBox.classList.remove("hidden"); }
  function hideStatus() { dom.statusBox.classList.add("hidden"); }
  function initTheme() {
    let saved = "light";
    try { saved = localStorage.getItem("ssc_grammar_theme") || "light"; } catch (_) {}
    document.documentElement.setAttribute("data-theme", saved);
    dom.themeToggleBtn.textContent = saved === "dark" ? "☀️" : "🌙";
  }
  function toggleTheme() {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("ssc_grammar_theme", next); } catch (_) {}
    dom.themeToggleBtn.textContent = next === "dark" ? "☀️" : "🌙";
  }
  function setMeta(selector, attribute, value) {
    let el = document.head.querySelector(selector);
    if (!el) { el = document.createElement("meta"); const parts = selector.match(/\[(name|property)="([^"]+)"\]/); if (parts) el.setAttribute(parts[1], parts[2]); document.head.appendChild(el); }
    el.setAttribute(attribute, value);
  }
  function updateSeoMetadata(meta, topic) {
    const title = (meta.title || topic.title) + " | SSC বাংলা ভাষার ব্যাকরণ | GCP";
    const description = "GCP-এর SSC বাংলা ভাষার ব্যাকরণে " + (meta.title || topic.title) + " অধ্যায়ের সংজ্ঞা, " +
      toBnNum(meta.totalDefinitions || state.topicData.definitions.length) + "টি সংজ্ঞা/পরিভাষা এবং " +
      toBnNum(getTotalExamples(meta, state.topicData.categories)) + "টি উদাহরণসহ পড়ুন ও অনুশীলন করুন।";
    const canonical = new URL(window.location.pathname, window.location.origin);
    canonical.searchParams.set("topic", topic.id);
    let link = document.head.querySelector('link[rel="canonical"]');
    if (!link) { link = document.createElement("link"); link.rel = "canonical"; document.head.appendChild(link); }
    link.href = canonical.toString();
    setMeta('meta[name="description"]', "content", description);
    setMeta('meta[property="og:title"]', "content", title);
    setMeta('meta[property="og:description"]', "content", description);
    setMeta('meta[property="og:url"]', "content", canonical.toString());
    setMeta('meta[name="twitter:title"]', "content", title);
    setMeta('meta[name="twitter:description"]', "content", description);
    let schema = document.getElementById("gcpStructuredData");
    if (!schema) { schema = document.createElement("script"); schema.id = "gcpStructuredData"; schema.type = "application/ld+json"; document.head.appendChild(schema); }
    schema.textContent = JSON.stringify({
      "@context":"https://schema.org",
      "@type":"LearningResource",
      "name":title,
      "description":description,
      "inLanguage":"bn",
      "learningResourceType":"Study guide",
      "educationalLevel":"Secondary",
      "provider":{"@type":"Organization","name":"GCP | GC Prokash","url":"https://gcprokash.github.io/"},
      "url":canonical.toString()
    });
  }
  async function loadTopics() {
    try {
      const res = await fetch("data/topics.json");
      if (!res.ok) throw new Error("topics.json লোড করা যায়নি।");
      state.topics = await res.json();
      if (!Array.isArray(state.topics) || !state.topics.length) throw new Error("topics.json-এ কোনো অধ্যায় পাওয়া যায়নি।");
      renderTopicNav();
      const requested = new URLSearchParams(window.location.search).get("topic");
      const matched = state.topics.find(t => t.id === requested) || state.topics[0];
      await loadTopicData(matched);
    } catch (err) {
      showStatus("<strong>ডাটা লোড করতে সমস্যা হয়েছে:</strong> JSON ফাইল লোড করতে ওয়েবসাইটটি GitHub Pages বা লোকাল সার্ভারে চালাও; সরাসরি file:// থেকে খুললে fetch কাজ নাও করতে পারে।");
      console.error(err);
    }
  }
  function renderTopicNav() {
    dom.topicNav.innerHTML = "";
    state.topics.forEach(topic => {
      const btn = document.createElement("button");
      btn.type = "button"; btn.className = "topic-tab" + (topic.id === state.currentTopicId ? " active" : ""); btn.textContent = topic.title;
      btn.addEventListener("click", () => { if (topic.id !== state.currentTopicId) loadTopicData(topic); });
      dom.topicNav.appendChild(btn);
    });
  }
  async function loadTopicData(topic) {
    try {
      hideStatus(); state.currentTopicId = topic.id; state.activeCategory = "all"; state.activeSubtype = "all"; state.searchQuery = "";
      dom.searchInput.value = ""; dom.clearSearchBtn.classList.add("hidden"); renderTopicNav();
      const res = await fetch(topic.file);
      if (!res.ok) throw new Error(topic.file + " লোড করা যায়নি।");
      const data = await res.json();
      if (!data.meta || !Array.isArray(data.categories) || !Array.isArray(data.definitions)) throw new Error("অধ্যায়ের JSON কাঠামো সঠিক নয়।");
      state.topicData = data;
      if (dom.footerTopic) dom.footerTopic.textContent = "বর্তমান অধ্যায়: " + (data.meta.title || topic.title);
      document.title = (data.meta.title || topic.title) + " | SSC বাংলা ভাষার ব্যাকরণ | GCP";
      updateSeoMetadata(data.meta, topic);
      if (window.history && window.history.replaceState) { const url = new URL(window.location.href); url.searchParams.set("topic", topic.id); window.history.replaceState({}, "", url.toString()); }
      renderHero(); renderDefinitions(); renderCategoryChips(); populateSubtypeDropdown(); renderExamples();
    } catch (err) { showStatus("<strong>ত্রুটি:</strong> " + escapeHtml(err.message)); console.error(err); }
  }
  function renderHero() {
    const {meta,categories,definitions} = state.topicData;
    dom.chapterBadge.textContent = meta.chapter || ""; dom.topicTitle.textContent = meta.title || ""; dom.topicSource.textContent = meta.source || "";
    dom.statExamples.textContent = toBnNum(getTotalExamples(meta,categories)); dom.statCategories.textContent = toBnNum(categories.length); dom.statDefinitions.textContent = toBnNum(definitions.length);
  }
  function renderDefinitions() {
    dom.definitionsGrid.innerHTML = state.topicData.definitions.map(d => '<article class="def-card">' +
      (d.type ? '<span class="def-type">' + escapeHtml(d.type) + '</span>' : '') +
      '<h4 class="def-title">' + escapeHtml(d.title) + '</h4><p class="def-desc">' + escapeHtml(d.desc) + '</p>' +
      (d.note ? '<p class="def-note"><strong>নোট:</strong> ' + escapeHtml(d.note) + '</p>' : '') + '</article>').join("");
  }
  function renderCategoryChips() {
    const {categories,meta} = state.topicData;
    const chips = [{key:"all",label:"সবগুলো",count:getTotalExamples(meta,categories)}, ...categories.map(cat => ({key:cat.name,label:cat.name,count:(cat.examples || []).length}))];
    dom.categoryChips.innerHTML = "";
    chips.forEach(item => {
      const btn = document.createElement("button"); btn.type = "button"; btn.className = "chip" + (state.activeCategory === item.key ? " active" : "");
      btn.innerHTML = '<span>' + escapeHtml(item.label) + '</span><span class="chip-count">' + toBnNum(item.count) + '</span>';
      btn.addEventListener("click", () => { state.activeCategory = item.key; state.activeSubtype = "all"; renderCategoryChips(); populateSubtypeDropdown(); renderExamples(); });
      dom.categoryChips.appendChild(btn);
    });
  }
  function populateSubtypeDropdown() {
    const cats = state.activeCategory === "all" ? state.topicData.categories : state.topicData.categories.filter(c => c.name === state.activeCategory);
    const subtypes = []; const seen = new Set();
    cats.forEach(cat => (cat.examples || []).forEach(ex => { if (ex.subType && !seen.has(ex.subType)) { seen.add(ex.subType); subtypes.push(ex.subType); } }));
    dom.subtypeSelect.innerHTML = '<option value="all">সব উপ-প্রকার (' + toBnNum(subtypes.length) + ')</option>' + subtypes.map(s => '<option value="' + escapeHtml(s) + '">' + escapeHtml(s) + '</option>').join("");
    if (!subtypes.includes(state.activeSubtype)) state.activeSubtype = "all";
    dom.subtypeSelect.value = state.activeSubtype;
  }
  function renderExamples() {
    const {categories,meta} = state.topicData; const query = state.searchQuery.trim(); const q = query.toLocaleLowerCase("bn");
    const wordLabel = meta.wordLabel || "সমস্ত পদ"; const analysisLabel = meta.analysisLabel || "ব্যাসবাক্য";
    let totalShown = 0; const htmlParts = [];
    categories.forEach(cat => {
      if (state.activeCategory !== "all" && cat.name !== state.activeCategory) return;
      const matched = (cat.examples || []).filter(ex => {
        if (state.activeSubtype !== "all" && ex.subType !== state.activeSubtype) return false;
        if (!q) return true;
        return [ex.word,ex.analysis,ex.subType,ex.rule,ex.note].some(v => v && String(v).toLocaleLowerCase("bn").includes(q));
      });
      if (!matched.length) return; totalShown += matched.length;
      const subMap = new Map();
      matched.forEach(ex => { const key = ex.subType || "সাধারণ"; if (!subMap.has(key)) subMap.set(key, []); subMap.get(key).push(ex); });
      const subBlocks = [];
      const bengaliSubLabels = ["ক","খ","গ","ঘ","ঙ","চ","ছ","জ","ঝ","ঞ","ট","ঠ","ড","ঢ","ণ","ত","থ","দ","ধ","ন","প","ফ","ব","ভ","ম","য","র","ল","শ","ষ","স","হ"];
      const allSubtypes = [...new Set((cat.examples || []).map(ex => ex.subType || "সাধারণ"))];
      const subtypeLabelMap = new Map(allSubtypes.map((name,index) => [name,bengaliSubLabels[index] || toBnNum(index+1)]));
      subMap.forEach((items,subName) => {
        const rows = items.map((item,idx) => {
          const copyPayload = [item.word, analysisLabel + ": " + item.analysis, item.rule ? "নিয়ম / চেনার সূত্র: " + item.rule : "", item.note ? "বিশেষ নোট: " + item.note : ""].filter(Boolean).join("\n");
          return '<tr class="copyable-example" data-copy-content="' + escapeHtml(copyPayload) + '" title="কপি করতে ক্লিক করুন"><td class="col-sl">' + toBnNum(idx+1) + '</td><td class="col-word">' + highlightText(item.word,query) + '</td><td class="col-analysis"><span class="answer-text">' + highlightText(item.analysis,query) + '</span></td><td class="col-rule">' + highlightText(item.rule || "",query) + '</td><td class="col-note">' + (item.note ? '<span class="note-pill">' + highlightText(item.note,query) + '</span>' : '') + '</td></tr>';
        }).join("");
        const mobileCards = items.map((item,idx) => {
          const copyPayload = [item.word, analysisLabel + ": " + item.analysis, item.rule ? "নিয়ম / চেনার সূত্র: " + item.rule : "", item.note ? "বিশেষ নোট: " + item.note : ""].filter(Boolean).join("\n");
          return '<article class="mobile-example-card copyable-example" data-copy-content="' + escapeHtml(copyPayload) + '" title="কপি করতে ট্যাপ করুন"><h4 class="mobile-example-word">' + toBnNum(idx+1) + '. ' + highlightText(item.word,query) + '</h4><div class="mobile-example-field"><span class="mobile-example-label">' + escapeHtml(analysisLabel) + '</span><span class="mobile-example-value answer-text">' + highlightText(item.analysis,query) + '</span></div>' + (item.rule ? '<div class="mobile-example-field"><span class="mobile-example-label">নিয়ম / চেনার সূত্র</span><span class="mobile-example-value">' + highlightText(item.rule,query) + '</span></div>' : '') + (item.note ? '<div class="mobile-example-field"><span class="mobile-example-label">বিশেষ নোট</span><span class="mobile-example-note">' + highlightText(item.note,query) + '</span></div>' : '') + '</article>';
        }).join("");
        subBlocks.push('<div class="subtype-group"><div class="subtype-bar"><span class="subtype-name">' + subtypeLabelMap.get(subName) + '. ' + highlightText(subName,query) + ' (' + toBnNum(items.length) + ')</span></div><div class="table-wrap"><table class="examples-table"><thead><tr><th class="col-sl">ক্রম</th><th class="col-word">' + escapeHtml(wordLabel) + '</th><th class="col-analysis">' + escapeHtml(analysisLabel) + '</th><th class="col-rule">নিয়ম / চেনার সূত্র</th><th class="col-note">বিশেষ নোট</th></tr></thead><tbody>' + rows + '</tbody></table></div><div class="mobile-example-list">' + mobileCards + '</div></div>');
      });
      htmlParts.push('<section class="category-block"><div class="category-head"><div class="category-heading"><h3 class="category-title">' + escapeHtml(cat.title || cat.name) + '</h3><p class="category-rule">' + escapeHtml(cat.rule || "") + '</p></div><div class="category-actions"><div class="category-badges">' + (cat.meaning ? '<span class="meta-badge">' + escapeHtml(cat.meaning) + '</span>' : '') + '<span class="meta-badge">' + toBnNum(matched.length) + 'টি উদাহরণ</span></div><div class="category-button-row"><button type="button" class="category-practice-btn no-print" aria-pressed="false">প্র্যাকটিস মোড</button></div></div></div><div class="category-content">' + subBlocks.join("") + '</div></section>');
    });
    dom.resultsCount.textContent = 'দেখানো হচ্ছে: ' + toBnNum(totalShown) + 'টি উদাহরণ (মোট ' + toBnNum(getTotalExamples(meta,categories)) + 'টির মধ্যে)';
    dom.examplesContainer.innerHTML = totalShown === 0 ? '<div class="empty-state"><p><strong>কোনো উদাহরণ পাওয়া যায়নি।</strong></p><p>অন্য কোনো শব্দ দিয়ে সার্চ করুন অথবা ফিল্টার রিসেট করুন।</p></div>' : htmlParts.join("");
  }
  function bindEvents() {
    const siteHeader = document.querySelector(".site-header");
    const updateHeaderState = () => siteHeader && siteHeader.classList.toggle("is-scrolled", window.scrollY > 28);
    const updateReadingProgress = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const progress = scrollable > 0 ? Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100)) : 0;
      if (dom.footerProgressFill) dom.footerProgressFill.style.width = progress.toFixed(1) + "%";
      if (dom.footerProgressText) dom.footerProgressText.textContent = toBnNum(Math.round(progress)) + "%";
    };
    updateHeaderState(); updateReadingProgress();
    window.addEventListener("scroll", () => { updateHeaderState(); updateReadingProgress(); }, { passive: true });
    window.addEventListener("resize", updateReadingProgress, { passive: true });
    dom.searchInput.addEventListener("input", e => { state.searchQuery = e.target.value; dom.clearSearchBtn.classList.toggle("hidden", !state.searchQuery); renderExamples(); });
    dom.clearSearchBtn.addEventListener("click", () => { state.searchQuery = ""; dom.searchInput.value = ""; dom.clearSearchBtn.classList.add("hidden"); dom.searchInput.focus(); renderExamples(); });
    dom.subtypeSelect.addEventListener("change", e => { state.activeSubtype = e.target.value; renderExamples(); });
    dom.toggleDefsBtn.addEventListener("click", () => { state.defsExpanded = !state.defsExpanded; dom.definitionsGrid.classList.toggle("hidden", !state.defsExpanded); dom.toggleDefsBtn.textContent = state.defsExpanded ? "সংকুচিত করুন ▲" : "বিস্তারিত দেখুন ▼"; dom.toggleDefsBtn.setAttribute("aria-expanded", String(state.defsExpanded)); });
    dom.examplesContainer.addEventListener("click", async e => {
      const practiceButton = e.target.closest(".category-practice-btn");
      if (practiceButton) {
        const category = practiceButton.closest(".category-block");
        if (!category) return;
        const active = category.classList.toggle("category-practice-mode");
        practiceButton.textContent = active ? "উত্তর দেখুন" : "প্র্যাকটিস মোড";
        practiceButton.setAttribute("aria-pressed", String(active));
        return;
      }
      if (e.target.closest("button, a, input, select, textarea")) return;
      const example = e.target.closest(".copyable-example");
      if (!example) return;
      const textToCopy = example.getAttribute("data-copy-content");
      if (!textToCopy) return;
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(textToCopy);
        } else {
          const temp = document.createElement("textarea");
          temp.value = textToCopy;
          temp.setAttribute("readonly", "");
          temp.style.position = "fixed";
          temp.style.opacity = "0";
          document.body.appendChild(temp);
          temp.select();
          const copied = document.execCommand("copy");
          temp.remove();
          if (!copied) throw new Error("Copy command failed");
        }
        showCopyToast("কপি হয়েছে");
      } catch (err) {
        showCopyToast("কপি করা যায়নি");
        console.error("Copy failed:", err);
      }
    });
    dom.printBtn.addEventListener("click", () => window.print()); dom.themeToggleBtn.addEventListener("click",toggleTheme);
    const updateFooterProgress = () => {
          const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
          const percent = Math.min(100, Math.max(0, Math.round((window.scrollY / maxScroll) * 100)));
          if (dom.footerProgressFill) dom.footerProgressFill.style.width = percent + "%";
          if (dom.footerProgressText) dom.footerProgressText.textContent = toBnNum(percent) + "%";
          const footer = document.querySelector(".site-footer");
          const footerIsVisible = footer && footer.getBoundingClientRect().top < window.innerHeight;
          dom.backToTopBtn.classList.toggle("hidden", window.scrollY < 350 || footerIsVisible);
        };
        updateFooterProgress();
        window.addEventListener("scroll", updateFooterProgress, { passive: true });
        window.addEventListener("resize", updateFooterProgress);
        dom.backToTopBtn.addEventListener("click", () => window.scrollTo({top:0,behavior:"smooth"}));
    if (dom.footerTopBtn) dom.footerTopBtn.addEventListener("click", () => window.scrollTo({top:0,behavior:"smooth"}));
  }
  if (dom.footerYear) dom.footerYear.textContent = new Date().getFullYear();
  initTheme(); bindEvents(); loadTopics();
})();