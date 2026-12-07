const SCORE_STORAGE_KEY = "agent-interview-scores-v1";

function readSavedScores() {
  try {
    const saved = JSON.parse(localStorage.getItem(SCORE_STORAGE_KEY) || "{}");
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};

    const scores = Object.fromEntries(
      Object.entries(saved).filter(([, score]) => Number.isInteger(score) && score >= 0 && score <= 5),
    );

    if (Number.isInteger(scores["codex-long-term-memory"]) && !Number.isInteger(scores["coding-agent-long-term-memory"])) {
      scores["coding-agent-long-term-memory"] = scores["codex-long-term-memory"];
    }
    delete scores["codex-long-term-memory"];

    return scores;
  } catch {
    return {};
  }
}

function persistScores() {
  try {
    localStorage.setItem(SCORE_STORAGE_KEY, JSON.stringify(state.scores));
    return true;
  } catch {
    return false;
  }
}

const state = {
  questions: [],
  categories: [],
  activeCategory: "全部",
  query: "",
  scoring: null,
  scores: readSavedScores(),
  referenceTrigger: null,
};

const elements = {
  categoryList: document.querySelector("#category-list"),
  questionList: document.querySelector("#question-list"),
  resultCount: document.querySelector("#result-count"),
  emptyState: document.querySelector("#empty-state"),
  emptyTitle: document.querySelector("#empty-title"),
  emptyDescription: document.querySelector("#empty-description"),
  loadError: document.querySelector("#load-error"),
  errorMessage: document.querySelector("#error-message"),
  searchInput: document.querySelector("#search-input"),
  clearSearch: document.querySelector("#clear-search"),
  toggleAll: document.querySelector("#toggle-all"),
  toggleAllLabel: document.querySelector("#toggle-all-label"),
  heroQuestionCount: document.querySelector("#hero-question-count"),
  heroCategoryCount: document.querySelector("#hero-category-count"),
  scoreSummary: document.querySelector("#score-summary"),
  scoringNote: document.querySelector("#scoring-note"),
  referenceDialog: document.querySelector("#reference-dialog"),
  referenceEyebrow: document.querySelector("#reference-eyebrow"),
  referenceTitle: document.querySelector("#reference-title"),
  referenceIntro: document.querySelector("#reference-intro"),
  referenceMethods: document.querySelector("#reference-methods"),
  referenceNote: document.querySelector("#reference-note"),
  referenceClose: document.querySelector("#reference-close"),
  referenceDone: document.querySelector("#reference-done"),
};

function normalize(value) {
  return String(value ?? "").toLocaleLowerCase();
}

function getAnswerParagraphs(answer) {
  if (Array.isArray(answer)) {
    return answer.filter((paragraph) => typeof paragraph === "string" && paragraph.trim());
  }

  if (typeof answer === "string") {
    return answer.split(/\n+/).map((paragraph) => paragraph.trim()).filter(Boolean);
  }

  return [];
}

function getSearchableText(question) {
  const answer = getAnswerParagraphs(question.answer);
  const keyPoints = Array.isArray(question.keyPoints) ? question.keyPoints : [];
  const methods = Array.isArray(question.reference?.methods) ? question.reference.methods : [];
  const referenceText = [
    question.reference?.eyebrow,
    question.reference?.title,
    question.reference?.intro,
    question.reference?.note,
    ...methods.flatMap((method) => [
      method.title,
      method.kind,
      method.principle,
      method.when,
      method.tradeoff,
      method.codeNote,
      ...(Array.isArray(method.code) ? method.code : [method.code]),
    ]),
  ];

  return normalize([
    question.question,
    question.category,
    question.interviewTip,
    ...answer,
    ...keyPoints,
    ...referenceText,
    ...(Array.isArray(question.keywords) ? question.keywords : []),
  ].join(" "));
}

function getDifficultyInfo(question) {
  const level = state.scoring?.difficultyLevels?.find((item) => item.level === question.difficulty);
  return level || { level: question.difficulty, label: "未分级" };
}

function updateScoreSummary() {
  if (!elements.scoreSummary) return;

  const total = state.questions.length;
  let ratedCount = 0;
  let weightedScore = 0;
  let weightedMaximum = 0;

  for (const question of state.questions) {
    const score = state.scores[question.id];
    if (!Number.isInteger(score) || score < 0 || score > 5) continue;

    const weight = Number(state.scoring?.difficultyWeights?.[String(question.difficulty)]) || 1;
    ratedCount += 1;
    weightedScore += score * weight;
    weightedMaximum += 5 * weight;
  }

  if (total === 0) {
    elements.scoreSummary.textContent = "题库还没有题目";
  } else if (ratedCount === 0) {
    elements.scoreSummary.textContent = `自评 0 / ${total} 道 · 完成后显示难度加权得分`;
  } else {
    const percentage = Math.round((weightedScore / weightedMaximum) * 100);
    elements.scoreSummary.textContent = `已自评 ${ratedCount} / ${total} 道 · 难度加权 ${percentage}%`;
  }

  elements.scoreSummary.title = state.scoring?.formula || "分数保存在当前浏览器中。";
}

function countForCategory(category) {
  if (category === "全部") return state.questions.length;
  return state.questions.filter((question) => question.category === category).length;
}

function renderCategories() {
  elements.categoryList.replaceChildren();

  const categories = ["全部", ...state.categories];

  for (const category of categories) {
    const button = document.createElement("button");
    button.className = "category-button";
    button.type = "button";
    button.dataset.category = category;
    button.setAttribute("aria-pressed", String(state.activeCategory === category));

    const name = document.createElement("span");
    name.className = "category-name";
    name.textContent = category;

    const count = document.createElement("span");
    count.className = "category-count";
    count.textContent = String(countForCategory(category));
    count.setAttribute("aria-label", `${count.textContent} 道题`);

    button.append(name, count);
    button.addEventListener("click", () => {
      state.activeCategory = category;
      renderCategories();
      renderQuestions();
    });
    elements.categoryList.append(button);
  }
}

function appendAnswerContent(container, question) {
  const answerLabel = document.createElement("p");
  answerLabel.className = "answer-label";
  answerLabel.textContent = "参考思路";
  container.append(answerLabel);

  const answerCopy = document.createElement("div");
  answerCopy.className = "answer-copy";
  const paragraphs = getAnswerParagraphs(question.answer);

  for (const text of paragraphs) {
    const paragraph = document.createElement("p");
    paragraph.textContent = text;
    answerCopy.append(paragraph);
  }

  if (paragraphs.length === 0) {
    const paragraph = document.createElement("p");
    paragraph.textContent = "还没有填写答案，请在 data/questions.json 中补充。";
    answerCopy.append(paragraph);
  }

  container.append(answerCopy);

  if (Array.isArray(question.keyPoints) && question.keyPoints.length > 0) {
    const list = document.createElement("ul");
    list.className = "key-points";

    for (const point of question.keyPoints) {
      if (typeof point !== "string" || !point.trim()) continue;
      const item = document.createElement("li");
      item.textContent = point;
      list.append(item);
    }

    if (list.childElementCount > 0) container.append(list);
  }

  if (typeof question.interviewTip === "string" && question.interviewTip.trim()) {
    const tip = document.createElement("div");
    tip.className = "interview-tip";
    const label = document.createElement("strong");
    label.textContent = "表达提示";
    const text = document.createElement("span");
    text.textContent = question.interviewTip;
    tip.append(label, text);
    container.append(tip);
  }

  appendReferenceEntry(container, question);
}

function appendReferenceEntry(container, question) {
  const reference = question.reference;
  if (!reference || !Array.isArray(reference.methods) || reference.methods.length === 0) return;

  const entry = document.createElement("div");
  entry.className = "reference-entry";

  const button = document.createElement("button");
  button.className = "reference-trigger";
  button.type = "button";
  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-controls", "reference-dialog");
  button.textContent = reference.buttonLabel || `查看 ${reference.methods.length} 种常见切分方式`;
  button.addEventListener("click", () => openReferenceDrawer(question, button));

  const hint = document.createElement("span");
  hint.className = "reference-entry-hint";
  hint.textContent = reference.hint || "原理 · 适用场景 · 取舍";

  entry.append(button, hint);
  container.append(entry);
}

function createReferenceDetail(labelText, value) {
  const detail = document.createElement("div");
  detail.className = "reference-method-detail";

  const label = document.createElement("span");
  label.className = "reference-detail-label";
  label.textContent = labelText;

  const copy = document.createElement("p");
  copy.textContent = value || "—";

  detail.append(label, copy);
  return detail;
}

function appendReferenceCode(article, method) {
  const lines = Array.isArray(method.code)
    ? method.code.filter((line) => typeof line === "string")
    : typeof method.code === "string"
      ? [method.code]
      : [];
  if (lines.length === 0) return;

  const disclosure = document.createElement("details");
  disclosure.className = "reference-code";

  const summary = document.createElement("summary");
  summary.textContent = "查看 TypeScript 示例";

  const pre = document.createElement("pre");
  const code = document.createElement("code");
  code.textContent = lines.join("\n");
  pre.append(code);
  disclosure.append(summary, pre);

  if (typeof method.codeNote === "string" && method.codeNote.trim()) {
    const note = document.createElement("p");
    note.className = "reference-code-note";
    note.textContent = method.codeNote;
    disclosure.append(note);
  }

  article.append(disclosure);
}

function openReferenceDrawer(question, trigger) {
  const reference = question.reference;
  if (!reference || !Array.isArray(reference.methods) || !elements.referenceDialog) return;

  elements.referenceEyebrow.textContent = reference.eyebrow || "参考资料";
  elements.referenceTitle.textContent = reference.title || "补充说明";
  elements.referenceClose.setAttribute("aria-label", `关闭${reference.title || "补充说明"}`);
  elements.referenceIntro.textContent = reference.intro || "";
  elements.referenceMethods.replaceChildren();
  const detailLabels = reference.detailLabels || {};

  for (const [index, method] of reference.methods.entries()) {
    const article = document.createElement("article");
    article.className = "reference-method";

    const header = document.createElement("div");
    header.className = "reference-method-header";

    const number = document.createElement("span");
    number.className = "reference-method-number";
    number.textContent = String(index + 1).padStart(2, "0");
    number.setAttribute("aria-hidden", "true");

    const heading = document.createElement("div");
    heading.className = "reference-method-heading";

    const title = document.createElement("h3");
    title.textContent = method.title || `切分方式 ${index + 1}`;

    const kind = document.createElement("span");
    kind.className = "reference-method-kind";
    kind.textContent = method.kind || "切分方式";

    heading.append(title, kind);
    header.append(number, heading);

    const details = document.createElement("div");
    details.className = "reference-method-details";
    details.append(
      createReferenceDetail(detailLabels.principle || "原理", method.principle),
      createReferenceDetail(detailLabels.when || "适用场景", method.when),
      createReferenceDetail(detailLabels.tradeoff || "取舍", method.tradeoff),
    );

    article.append(header, details);
    appendReferenceCode(article, method);
    elements.referenceMethods.append(article);
  }

  const hasNote = typeof reference.note === "string" && reference.note.trim();
  elements.referenceNote.textContent = hasNote ? reference.note : "";
  elements.referenceNote.hidden = !hasNote;

  state.referenceTrigger = trigger;
  elements.referenceDialog.showModal();
  document.documentElement.classList.add("reference-dialog-open");
  elements.referenceClose.focus({ preventScroll: true });
}

function appendSelfRating(container, question) {
  if (!Array.isArray(state.scoring?.scoreLevels)) return;

  const rating = document.createElement("div");
  rating.className = "self-rating";

  const copy = document.createElement("div");
  copy.className = "score-copy";

  const label = document.createElement("label");
  label.className = "score-label";
  label.htmlFor = `self-score-${question.id}`;
  label.textContent = "给自己的回答打分";

  const help = document.createElement("p");
  help.className = "score-help";
  help.textContent = "0–5 分；按完整度、取舍和落地验证自评。";
  copy.append(label, help);

  const controls = document.createElement("div");
  controls.className = "score-controls";

  const select = document.createElement("select");
  select.id = `self-score-${question.id}`;
  select.setAttribute("aria-label", `给题目“${question.question}”自评，0 到 5 分`);

  const notRated = document.createElement("option");
  notRated.value = "";
  notRated.textContent = "暂不评分";
  select.append(notRated);

  for (const level of state.scoring.scoreLevels) {
    const option = document.createElement("option");
    option.value = String(level.value);
    option.textContent = `${level.value} · ${level.label}`;
    option.title = level.description || "";
    select.append(option);
  }

  const savedScore = state.scores[question.id];
  select.value = Number.isInteger(savedScore) ? String(savedScore) : "";

  const saveStatus = document.createElement("span");
  saveStatus.className = "score-save-status";
  saveStatus.setAttribute("aria-live", "polite");
  saveStatus.textContent = Number.isInteger(savedScore) ? "已保存在本机" : "保存在本机";

  select.addEventListener("change", () => {
    if (select.value === "") {
      delete state.scores[question.id];
    } else {
      state.scores[question.id] = Number(select.value);
    }

    saveStatus.textContent = persistScores() ? "已保存在本机" : "浏览器未允许本地保存";
    updateScoreSummary();
  });

  controls.append(select, saveStatus);
  rating.append(copy, controls);
  container.append(rating);
}

function createQuestionCard(question, index) {
  const card = document.createElement("details");
  card.className = "question-card";
  card.dataset.questionId = question.id;

  const summary = document.createElement("summary");
  summary.className = "question-summary";

  const number = document.createElement("span");
  number.className = "question-number";
  number.textContent = String(index + 1).padStart(2, "0");
  number.setAttribute("aria-hidden", "true");

  const main = document.createElement("span");
  main.className = "summary-main";

  const metadata = document.createElement("span");
  metadata.className = "summary-meta";

  const category = document.createElement("span");
  category.className = "question-category";
  category.textContent = question.category;

  const difficultyInfo = getDifficultyInfo(question);
  const difficulty = document.createElement("span");
  difficulty.className = `question-difficulty difficulty-${question.difficulty}`;
  difficulty.textContent = `L${question.difficulty} · ${difficultyInfo.label}`;
  difficulty.setAttribute("aria-label", `难度 ${question.difficulty} 级：${difficultyInfo.label}`);

  const title = document.createElement("span");
  title.className = "question-title";
  title.textContent = question.question;

  metadata.append(category, difficulty);
  main.append(metadata, title);

  const chevron = document.createElement("span");
  chevron.className = "question-chevron";
  chevron.setAttribute("aria-hidden", "true");

  summary.append(number, main, chevron);

  const answer = document.createElement("div");
  answer.className = "answer-body";
  appendAnswerContent(answer, question);
  appendSelfRating(answer, question);

  card.append(summary, answer);
  card.addEventListener("toggle", updateToggleAllButton);

  return card;
}

function getVisibleQuestions() {
  const query = normalize(state.query.trim());

  return state.questions
    .map((question, index) => ({ question, index }))
    .filter(({ question }) => {
      const matchesCategory = state.activeCategory === "全部" || question.category === state.activeCategory;
      const matchesQuery = !query || getSearchableText(question).includes(query);
      return matchesCategory && matchesQuery;
    })
    .sort((left, right) => left.question.difficulty - right.question.difficulty || left.index - right.index);
}

function updateToggleAllButton() {
  const cards = [...elements.questionList.querySelectorAll(".question-card")];
  const openCount = cards.filter((card) => card.open).length;
  const allOpen = cards.length > 0 && openCount === cards.length;

  elements.toggleAll.disabled = cards.length === 0;
  elements.toggleAll.dataset.state = allOpen ? "all-open" : "not-all-open";
  elements.toggleAllLabel.textContent = allOpen
    ? "全部收起"
    : openCount > 0
      ? "展开剩余答案"
      : "展开全部答案";
}

function renderQuestions() {
  const visibleQuestions = getVisibleQuestions();
  elements.questionList.replaceChildren();
  elements.questionList.setAttribute("aria-busy", "false");
  elements.emptyState.hidden = visibleQuestions.length > 0;
  elements.questionList.hidden = visibleQuestions.length === 0;

  for (const [index, { question }] of visibleQuestions.entries()) {
    elements.questionList.append(createQuestionCard(question, index));
  }

  if (visibleQuestions.length === 0 && state.questions.length === 0) {
    elements.emptyTitle.textContent = "题库还是空的";
    elements.emptyDescription.textContent = "在 data/questions.json 中添加第一道问题，它就会显示在这里。";
  } else {
    elements.emptyTitle.textContent = "没有找到匹配的问题";
    elements.emptyDescription.textContent = "试试换一个关键词，或选择其他主题。";
  }

  const filtered = state.query.trim() !== "" || state.activeCategory !== "全部";
  elements.resultCount.textContent = filtered
    ? `显示 ${visibleQuestions.length} / ${state.questions.length} 道`
    : `共 ${state.questions.length} 道`;
  elements.clearSearch.hidden = state.query.length === 0;
  updateToggleAllButton();
  updateScoreSummary();
}

function validateData(data) {
  if (!data || !Array.isArray(data.questions)) {
    throw new Error("数据格式不正确：questions 必须是数组。");
  }

  if (!data.scoring || !Array.isArray(data.scoring.scoreLevels) || !Array.isArray(data.scoring.difficultyLevels)) {
    throw new Error("数据格式不正确：请提供 scoring.scoreLevels 和 scoring.difficultyLevels。");
  }

  const ids = new Set();
  for (const [index, question] of data.questions.entries()) {
    const valid = question
      && typeof question.id === "string"
      && typeof question.category === "string"
      && typeof question.question === "string"
      && Number.isInteger(question.difficulty)
      && question.difficulty >= 1
      && question.difficulty <= 5
      && (typeof question.answer === "string" || Array.isArray(question.answer));

    if (!valid) {
      throw new Error(`第 ${index + 1} 道题缺少必填字段，请检查 id、category、difficulty（1–5）、question 和 answer。`);
    }

    if (ids.has(question.id)) {
      throw new Error(`题目 id 重复：${question.id}。请给每道题设置唯一 id。`);
    }
    ids.add(question.id);
  }
}

async function loadQuestions() {
  try {
    const response = await fetch("./data/questions.json", { cache: "no-cache" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}：找不到 data/questions.json。`);
    }

    const data = await response.json();
    validateData(data);

    state.questions = data.questions;
    state.scoring = data.scoring;
    elements.scoringNote.textContent = data.scoring.uiHint || "每题可自评 0–5 分；未自评题不计入加权总分。";
    const declaredCategories = Array.isArray(data.categories) ? data.categories : [];
    const questionCategories = state.questions.map((question) => question.category);
    state.categories = [...new Set([...declaredCategories, ...questionCategories])]
      .filter((category) => typeof category === "string" && category.trim() && category !== "全部");

    elements.heroQuestionCount.textContent = String(state.questions.length).padStart(2, "0");
    elements.heroCategoryCount.textContent = String(state.categories.length).padStart(2, "0");
    renderCategories();
    renderQuestions();
  } catch (error) {
    console.error("读取 Agent 面试题库失败：", error);
    elements.questionList.hidden = true;
    elements.questionList.setAttribute("aria-busy", "false");
    elements.emptyState.hidden = true;
    elements.loadError.hidden = false;
    elements.errorMessage.textContent = error instanceof Error ? error.message : "请确认 data/questions.json 存在且格式有效。";
    elements.resultCount.textContent = "读取失败";
    elements.categoryList.replaceChildren();
    elements.toggleAll.disabled = true;
  }
}

elements.searchInput.addEventListener("input", () => {
  state.query = elements.searchInput.value;
  renderQuestions();
});

elements.clearSearch.addEventListener("click", () => {
  elements.searchInput.value = "";
  state.query = "";
  renderQuestions();
  elements.searchInput.focus();
});

elements.toggleAll.addEventListener("click", () => {
  const cards = [...elements.questionList.querySelectorAll(".question-card")];
  const allOpen = cards.length > 0 && cards.every((card) => card.open);

  for (const card of cards) {
    card.open = !allOpen;
  }
  updateToggleAllButton();
});

elements.referenceClose.addEventListener("click", () => elements.referenceDialog.close());
elements.referenceDone.addEventListener("click", () => elements.referenceDialog.close());
elements.referenceDialog.addEventListener("click", (event) => {
  if (event.target === elements.referenceDialog) elements.referenceDialog.close();
});
elements.referenceDialog.addEventListener("close", () => {
  document.documentElement.classList.remove("reference-dialog-open");
  const trigger = state.referenceTrigger;
  state.referenceTrigger = null;
  if (trigger?.isConnected) trigger.focus({ preventScroll: true });
});

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    elements.searchInput.focus();
  }

  if (event.key === "Escape" && document.activeElement === elements.searchInput) {
    elements.searchInput.value = "";
    state.query = "";
    renderQuestions();
  }
});

loadQuestions();
