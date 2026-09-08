import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const expectedRoutes = [
  "/page",
  "/learn/page",
  "/learn/daily/page",
  "/learn/conversation/page",
  "/me/page",
  "/analytics/page",
  "/grammar/page",
  "/ipa/page",
  "/leaderboard/page",
  "/login/page",
  "/practice/page",
  "/quiz/page",
  "/quiz/play/page",
  "/register/page",
  "/roadmap/page",
  "/review/page",
  "/review/session/page",
  "/settings/page",
];

test("Next.js production build contains every EVOLVE route", () => {
  const manifestPath = new URL("../.next/server/app-paths-manifest.json", import.meta.url);
  assert.equal(existsSync(manifestPath), true, "Run `npm run build` before the artifact test.");

  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  for (const route of expectedRoutes) {
    assert.equal(route in manifest, true, `Missing built route: ${route}`);
  }
  for (const page of ["index.html", "learn/index.html", "learn/daily/index.html", "learn/conversation/index.html", "me/index.html", "review/index.html", "review/session/index.html", "quiz/index.html", "quiz/play/index.html", "practice/index.html"]) {
    assert.equal(existsSync(new URL(`../out/${page}`, import.meta.url)), true, `Missing static Netlify page: ${page}`);
  }
});

test("the CEFR roadmap covers every level from A1 to C2", () => {
  const source = readFileSync(new URL("../lib/roadmap.ts", import.meta.url), "utf8");
  for (const level of ["A1", "A2", "B1", "B2", "C1", "C2"]) assert.equal(source.includes(`level: "${level}"`), true, `Missing CEFR level: ${level}`);
  for (const skill of ["listening", "speaking", "reading", "writing"]) assert.equal(source.includes(`${skill}:`), true, `Missing roadmap skill: ${skill}`);
});

test("registration requires a CEFR level and learning goal", () => {
  const auth = readFileSync(new URL("../components/AuthPanel.tsx", import.meta.url), "utf8");
  const storage = readFileSync(new URL("../lib/storage.ts", import.meta.url), "utf8");
  for (const contract of ["Trình độ hiện tại", "Mục tiêu học", "learningGoal", "level"]) assert.equal(auth.includes(contract), true, `Missing registration roadmap contract: ${contract}`);
  assert.equal(storage.includes("currentLevel: level"), true, "The selected registration level must be saved to the learner profile.");
});

test("Grammar Hub has dedicated A1-C2 exercises and saved progress", () => {
  const data = readFileSync(new URL("../lib/grammar.ts", import.meta.url), "utf8");
  const enrichment = readFileSync(new URL("../lib/topicEnrichment.ts", import.meta.url), "utf8");
  const hub = readFileSync(new URL("../components/GrammarHub.tsx", import.meta.url), "utf8");
  for (const level of ["A1", "A2", "B1", "B2", "C1", "C2"]) assert.equal(data.includes(`level: "${level}"`), true, `Missing grammar data for ${level}`);
  assert.equal((data.match(/e\("[a-z0-9-]+"/g) ?? []).length >= 60, true, "Grammar exercise bank should contain at least 60 dedicated questions.");
  assert.equal((enrichment.match(/q\("t[a-z]+-[0-9]+"/g) ?? []).length, 33, "Every vocabulary topic should have three contextual grammar questions.");
  assert.equal((enrichment.match(/topic: "/g) ?? []).length, 11, "Every vocabulary topic should have a grammar lesson.");
  for (const contract of ["grammar-answer-grid", "grammar-explanation", "evolve.grammarProgress.v1"]) assert.equal(hub.includes(contract), true, `Missing Grammar Hub contract: ${contract}`);
});

test("Skill Lab uses staged modes, V2 catalog data and optimized topic artwork", () => {
  const lab = readFileSync(new URL("../components/PracticeLab.tsx", import.meta.url), "utf8");
  const catalog = readFileSync(new URL("../lib/catalog.ts", import.meta.url), "utf8");
  for (const contract of ["Flashcards", "Matching", "Spelling", "Quiz", "Listening", "Speaking", "Bắt đầu luyện", "Xem tất cả", "topicSelected", "Learning target", "Active scope"]) assert.equal(lab.includes(contract), true, `Missing Skill Lab mode: ${contract}`);
  for (const contract of ["VocabularyDatasetV2", "SentenceDatasetV2", "status === \"published\"", "data/v2/vocabulary", "data/v2/sentences"]) assert.equal(catalog.includes(contract), true, `Missing V2 runtime contract: ${contract}`);
  assert.equal((catalog.match(/image: "(?:panorama|sprite)-/g) ?? []).length >= 11, true, "Every vocabulary topic needs artwork.");
  assert.equal(existsSync(new URL("../public/images/topics/vocabulary-panorama.jpg", import.meta.url)), true);
  assert.equal(existsSync(new URL("../public/images/topics/vocabulary-sprite.jpg", import.meta.url)), true);
});

test("Skill Lab supports laptop carousel controls and random all-topic sessions", () => {
  const lab = readFileSync(new URL("../components/PracticeLab.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  for (const contract of ["ALL_TOPICS", "scrollTopics", "startTopicDrag", "moveTopicDrag", "Random · tất cả chủ đề", "topicCarouselRef"]) assert.equal(lab.includes(contract), true, `Missing Skill Lab carousel/random contract: ${contract}`);
  for (const contract of [".topic-carousel-arrow", "cursor: grab", "scrollbar-width: none", ".skill-pill-tabs"]) assert.equal(css.includes(contract), true, `Missing Skill Lab interaction style: ${contract}`);
  const pointerStart = lab.slice(lab.indexOf("function startTopicDrag"), lab.indexOf("function moveTopicDrag"));
  assert.equal(pointerStart.includes("setPointerCapture"), false, "Pointer capture on pointer-down prevents desktop topic cards from receiving clicks.");
});

test("topic enrichment adds curated vocabulary across the complete library", () => {
  const enrichment = readFileSync(new URL("../lib/topicEnrichment.ts", import.meta.url), "utf8");
  for (const topic of ["travel", "food", "jobs", "daily-life", "family", "hobbies", "technology", "education", "health", "nature", "dreams"]) assert.equal(enrichment.includes(`${topic.includes("-") ? `\"${topic}\"` : topic}: [`), true, `Missing vocabulary enrichment for ${topic}`);
  assert.equal((enrichment.match(/word: "/g) ?? []).length, 22);
});

test("the EVOLVE logo is the canonical public app icon", () => {
  const logoPath = new URL("../public/Evolve-logo.png", import.meta.url);
  const oldFaviconPath = new URL("../public/favicon.svg", import.meta.url);
  assert.equal(existsSync(logoPath), true);
  assert.equal(existsSync(oldFaviconPath), false);
  assert.equal(readFileSync(logoPath).byteLength < 500_000, true, "The canonical logo should stay compressed for Netlify bandwidth.");
});

test("interactive controls keep one consistent sizing and alignment system", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  for (const contract of [
    "--control-height: 44px",
    "--control-height-sm: 38px",
    "--control-radius: 12px",
    ".shortcut-card { position: relative; display: flex",
    "margin-top: auto",
    "repeat(auto-fit, minmax(150px, 1fr))",
    "button:focus-visible",
  ]) assert.equal(css.includes(contract), true, `Missing button-system contract: ${contract}`);
  assert.equal(css.includes(".shortcut-card.core > a"), false, "Dashboard shortcut CTAs must not use a one-off visual variant.");
  assert.equal(css.includes(".preview-actions button:last-child"), false, "Quiz actions must not force the final button onto an extra row.");
});

test("Git and Netlify keep reproducible Node configuration without generated output", () => {
  const packageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  const nodeVersion = readFileSync(new URL("../.nvmrc", import.meta.url), "utf8").trim();
  const netlify = readFileSync(new URL("../../netlify.toml", import.meta.url), "utf8");
  const gitignore = readFileSync(new URL("../../.gitignore", import.meta.url), "utf8");
  assert.equal(packageJson.engines.node, `>=${nodeVersion}`);
  assert.equal(netlify.includes(`NODE_VERSION = "${nodeVersion}"`), true);
  assert.equal(netlify.includes('publish = "out"'), true, "Netlify must publish the static Next.js export.");
  for (const ignored of ["frontend/node_modules/", "frontend/.next/", "frontend/.env.*"]) assert.equal(gitignore.includes(ignored), true, `Missing generated/private ignore rule: ${ignored}`);
});

test("the IPA catalog contains the complete 44-sound learning set", () => {
  const source = readFileSync(new URL("../lib/ipa.ts", import.meta.url), "utf8");
  assert.equal((source.match(/\{ sound:/g) ?? []).length, 44);
});

test("live quiz UI keeps the required room controls", () => {
  const studio = readFileSync(new URL("../components/QuizStudio.tsx", import.meta.url), "utf8");
  const player = readFileSync(new URL("../components/QuizPlayer.tsx", import.meta.url), "utf8");
  for (const contract of ["Nhập mã phòng", "Mở phòng chờ", "Bắt đầu đồng thời", "Trắc nghiệm A/B/C/D", "Random · trộn mọi chủ đề"]) assert.equal(studio.includes(contract), true, `Missing Quiz Studio contract: ${contract}`);
  for (const contract of ["Mật khẩu phòng chưa đúng", "Đang chờ chủ phòng bắt đầu", "Thoát phòng", "Đáp án đúng", "Xem xếp hạng"]) assert.equal(player.includes(contract), true, `Missing Quiz Player contract: ${contract}`);
});

test("multi-device quiz rooms use Firestore realtime subscriptions", () => {
  const repository = readFileSync(new URL("../lib/firebaseQuizRooms.ts", import.meta.url), "utf8");
  const firebase = readFileSync(new URL("../lib/firebase.ts", import.meta.url), "utf8");
  const rules = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
  const player = readFileSync(new URL("../components/QuizPlayer.tsx", import.meta.url), "utf8");
  for (const contract of ["onSnapshot", "runTransaction", "participants", "ensureFirebaseUser", "limit(30)", "joinSharedRoom", "leaveSharedRoom", "startSharedRoom", "updateSharedParticipant"]) assert.equal(repository.includes(contract), true, `Missing Firestore room contract: ${contract}`);
  assert.equal(firebase.includes("signInAnonymously"), true, "Quiz rooms must identify each device with Firebase Anonymous Auth.");
  assert.equal(rules.includes("resource.data.hostUid == request.auth.uid"), true, "Only the room owner may control a shared room.");
  assert.equal(rules.includes("participantId == request.auth.uid"), true, "A player may only create/update their own participant record.");
  assert.equal(player.includes("answersRef.current"), true, "Remote room completion must grade the latest answers instead of a stale render.");
  assert.equal(existsSync(new URL("../firestore.rules", import.meta.url)), true);
});

test("light mode controls use the native light color scheme", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.equal(css.includes('html[data-theme="light"] { color-scheme: light;'), true);
});

test("Phase 4 keeps one guided primary navigation", () => {
  const shell = readFileSync(new URL("../components/AppShell.tsx", import.meta.url), "utf8");
  for (const contract of ['href: "/"', 'href: "/learn"', 'href: "/review"', 'href: "/me"']) assert.equal(shell.includes(contract), true, `Missing primary navigation contract: ${contract}`);
  for (const route of ["/grammar", "/ipa", "/analytics", "/quiz"]) assert.equal(shell.includes(`href: "${route}"`), false, `${route} must stay out of primary navigation.`);
});

test("Phase 4 mistake recovery persists a bounded delayed retrieval queue", () => {
  const lesson = readFileSync(new URL("../lib/learning/dailyLesson.ts", import.meta.url), "utf8");
  const player = readFileSync(new URL("../components/GuidedLesson.tsx", import.meta.url), "utf8");
  const storage = readFileSync(new URL("../lib/storage.ts", import.meta.url), "utf8");
  for (const contract of ["queueLessonRecovery", "activityIndex + 3", "Object.keys(session.recoveries).length >= 2", "recoveryOf"]) assert.equal(lesson.includes(contract), true, `Missing recovery contract: ${contract}`);
  for (const contract of ["attempts === 1", "attempts >= 2", "revealAnswer", "coachUiVi.actions.unknown", "recovered"]) assert.equal(player.includes(contract), true, `Missing guided recovery UI: ${contract}`);
  assert.equal(storage.includes("results.some((item) => item.id === result.id)"), true, "Progress writes must be idempotent.");
});

test("Phase 4 result, Learn, Review and Me keep their intended hierarchy", () => {
  const lesson = readFileSync(new URL("../components/GuidedLesson.tsx", import.meta.url), "utf8");
  const learn = readFileSync(new URL("../components/LearnHub.tsx", import.meta.url), "utf8");
  const review = readFileSync(new URL("../components/ReviewPanel.tsx", import.meta.url), "utf8");
  const me = readFileSync(new URL("../components/MeHub.tsx", import.meta.url), "utf8");
  for (const contract of ["correctActivities", "durationSeconds", "recoveredContentIds", 'href="/"']) assert.equal(lesson.includes(contract), true, `Missing real lesson result: ${contract}`);
  for (const contract of ["Practice a skill", "Vocabulary", "Sentence", "Pronunciation / IPA", "Quiz Studio"]) assert.equal(learn.includes(contract), true, `Missing Learn entry: ${contract}`);
  for (const contract of ["Smart Review", "getSmartReviewItems", "Bắt đầu ôn", "reviewReason", 'href="/review/session"']) assert.equal(review.includes(contract), true, `Missing Review hierarchy: ${contract}`);
  for (const contract of ["calculateCurrentStreak", 'href="/analytics"', 'href="/roadmap"', 'href="/settings"']) assert.equal(me.includes(contract), true, `Missing Me progress destination: ${contract}`);
});
