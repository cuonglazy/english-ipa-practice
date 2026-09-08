import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const sentenceDir = path.join(root, "data", "v2", "sentences");
const reportPath = path.join(
  root,
  "data",
  "v2",
  "reports",
  "sentence-auto-curation-report.json",
);
const dryRun = process.argv.includes("--dry-run");

const validLevels = ["A1", "A2", "B1", "B2", "C1", "C2"];
const mutableFields = new Set(["cefr", "tags", "status"]);

const modalPattern = /\b(can|could|may|might|must|shall|should|will|would|ought to|have to|has to|had to)\b/i;
const subordinatePattern = /\b(although|because|before|after|while|whereas|unless|until|whenever|once|since|even though|so that|in order to|provided that|as long as)\b/i;
const relativePattern = /\b[a-z]+\s+(?:who|which|that)\s+(?:is|are|was|were|has|have|had|can|could|will|would|[a-z]+(?:s|ed|ing))\b/i;
const phrasalPattern = /\b(turn (?:in|down|up|on|off)|pick up|drop off|look (?:after|for|forward to|up)|find out|give up|put (?:on|off|away)|take (?:off|out|care of)|get (?:up|along|back|over)|come (?:back|across)|go (?:out|back)|run out of|work out|carry on|set up|call back|fill out|check in|check out|clean up|wake up|grow up|break down|show up|hang out)\b/i;
const advancedVocabularyPattern = /\b(afford|alternative|appropriate|circumstance|consequence|considerable|deadline|environment|essential|eventually|experience|fluently|improve|interrupt|investment|opportunity|otherwise|permission|recommend|requirement|responsibility|significant|solution|submit|sufficient|technology|university|unfortunately|vacancy)\b/i;

const semanticTagRules = [
  ["greetings", /\b(hello|hi|good morning|good afternoon|good evening|nice to meet|how are you|long time no see)\b/i],
  ["family", /\b(family|parent|mother|father|mom|dad|sister|brother|uncle|aunt|cousin|grand|nephew|niece|husband|wife|married)\b/i],
  ["jobs", /\b(job|work|office|manager|client|career|salary|pay raise|overtime|application|interview|colleague|report|meeting|deadline)\b/i],
  ["education", /\b(school|student|teacher|lesson|study|exam|assignment|homework|university|library|learn|English|grade)\b/i],
  ["shopping", /\b(shop|store|buy|bought|price|cost|discount|size|shirt|shoes|jacket|market|payment|credit card|afford)\b/i],
  ["food", /\b(food|eat|drink|breakfast|lunch|dinner|restaurant|menu|tea|coffee|water|soup|steak|fruit|meal|cook|hungry)\b/i],
  ["routines", /\b(always|usually|often|sometimes|every (?:day|morning|evening|week)|daily|routine|wake up|go to bed|brush|shower)\b/i],
  ["travel", /\b(travel|trip|vacation|holiday|hotel|airport|train|bus|flight|station|passport|beach|journey)\b/i],
  ["health", /\b(health|healthy|doctor|hospital|medicine|exercise|sick|ill|weight|sleep|rest)\b/i],
  ["home", /\b(home|house|apartment|room|garden|kitchen|bedroom|live|village|neighbor)\b/i],
  ["technology", /\b(computer|internet|email|phone|technology|online|website|software|password)\b/i],
  ["weather", /\b(weather|rain|raining|sun|sunny|wind|snow|storm|temperature|cloud(?!\s+storage))\b/i],
  ["hobbies", /\b(hobby|music|piano|guitar|sport|game|movie|book|garden|swim|dance|paint|photograph)\b/i],
  ["requests", /\b(could you|would you|can you|could i|can i|please|do you mind|would like)\b/i],
  ["time", /\b(today|tomorrow|yesterday|tonight|morning|afternoon|evening|weekend|month|year|time)\b/i],
];

function normalizedText(value) {
  return value.trim().toLowerCase().replace(/[.!?]+$/u, "").replace(/\s+/gu, " ");
}

function countMatches(value, pattern) {
  return (value.match(pattern) ?? []).length;
}

function levelAtLeast(level, minimum) {
  return validLevels[Math.max(validLevels.indexOf(level), validLevels.indexOf(minimum))];
}

function bumpLevel(level, amount = 1, ceiling = "C1") {
  const index = Math.min(
    validLevels.indexOf(level) + amount,
    validLevels.indexOf(ceiling),
  );
  return validLevels[index];
}

function generalSignals(item) {
  const text = item.text;
  const structure = item.structure.toLowerCase();
  const wordCount = text.trim().split(/\s+/u).length;
  const subordinateCount = countMatches(
    text.toLowerCase(),
    /\b(?:although|because|before|after|while|whereas|unless|until|whenever|once|since|even though|so that|in order to|provided that|as long as)\b/gu,
  );

  return {
    wordCount,
    hasModal: modalPattern.test(text) || structure.includes("modal"),
    hasSubordinate: subordinatePattern.test(text),
    subordinateCount,
    hasRelative: relativePattern.test(text) || structure.includes("relative"),
    hasPhrasal: phrasalPattern.test(text) || structure.includes("phrasal"),
    hasAdvancedVocabulary: advancedVocabularyPattern.test(text),
    hasPresentPerfect: /\b(?:have|has)\s+(?:not\s+)?(?:been\s+)?\w+(?:ed|en)\b/i.test(text)
      || structure.includes("present perfect"),
    hasPastPerfect: /\bhad\s+(?:not\s+)?(?:been\s+)?\w+(?:ed|en)\b/i.test(text)
      || structure.includes("past perfect"),
    hasPerfectContinuous: /\b(?:have|has|had)\s+(?:not\s+)?been\s+\w+ing\b/i.test(text)
      || structure.includes("perfect continuous"),
    hasPassive: /\b(?:am|is|are|was|were|be|been|being)\s+(?:not\s+)?\w+(?:ed|en)\b/i.test(text)
      || structure.includes("passive")
      || structure.includes("verb-participle"),
  };
}

function classifyDaily(item, signals) {
  const structure = item.structure.toLowerCase();
  let level = "A1";

  if (
    signals.wordCount >= 8
    || signals.hasModal
    || /past|verb-ing|gerund|to-infinitive|wh-question|indirect object|adjective phrase/.test(structure)
  ) {
    level = "A2";
  }

  if (
    signals.hasPresentPerfect
    || signals.hasPastPerfect
    || signals.hasPerfectContinuous
    || signals.hasPassive
    || signals.hasPhrasal
    || signals.hasRelative
    || signals.hasSubordinate
    || signals.hasAdvancedVocabulary
    || signals.wordCount >= 12
  ) {
    level = "B1";
  }

  if (
    (signals.hasRelative || signals.hasSubordinate)
    && (signals.hasPresentPerfect || signals.hasPastPerfect || signals.wordCount >= 16)
  ) {
    level = "B2";
  }

  return level;
}

function classifyWhQuestion(item, signals) {
  const text = item.text.toLowerCase();
  const structure = item.structure.toLowerCase();
  let level = "A1";

  if (
    /\b(did|was|were|will|would|could|should|might|going to)\b/.test(text)
    || /verb-ing|verb-past|to-infinitive|modal|going to/.test(structure)
    || signals.wordCount >= 8
  ) {
    level = "A2";
  }

  const embeddedQuestion = /\b(?:do you know|could you tell me|can you tell me|would you mind telling me|i wonder|do you remember|have you any idea)\b/i.test(item.text)
    || /\b(?:what|where|when|why|who|which|how)\b.+\b(?:what|where|when|why|who|which|how)\b/i.test(item.text)
    || structure.includes("embedded");

  if (
    embeddedQuestion
    || signals.hasPresentPerfect
    || signals.hasPastPerfect
    || signals.hasPhrasal
    || signals.hasSubordinate
    || signals.hasRelative
    || signals.hasAdvancedVocabulary
    || /\bwhy\b.+\bthink\b/i.test(item.text)
  ) {
    level = "B1";
  }

  if (
    embeddedQuestion
    && (signals.hasPerfectContinuous || signals.hasRelative || signals.hasSubordinate || signals.wordCount >= 14)
  ) {
    level = "B2";
  }

  return level;
}

function classifyConditional(item, signals) {
  const structure = item.structure.toLowerCase();
  const text = item.text.toLowerCase();
  let level;

  if (/mixed|would (?:now|today).+if|if.+past perfect.+would.+\bnow\b/.test(structure + " " + text)) {
    level = "C1";
  } else if (/past perfect|would have|could have|might have/.test(structure)) {
    level = "B2";
  } else if (/past simple/.test(structure) && /would|could|might/.test(structure)) {
    level = "B1";
  } else if (/present simple/.test(structure) && /will|modal|imperative|must/.test(structure)) {
    level = "B1";
  } else {
    level = "A2";
  }

  if (/\b(had|were|should)\s+\w+.+,/.test(text) && !text.startsWith("if ")) {
    level = levelAtLeast(level, "C1");
  }

  if (/\b(unless|provided that|providing that|as long as|even if|otherwise)\b/.test(text)) {
    level = levelAtLeast(level, "B2");
  }

  const complexity = Number(signals.wordCount >= 14)
    + Number(signals.hasAdvancedVocabulary)
    + Number(signals.hasRelative)
    + Number(signals.subordinateCount >= 2)
    + Number(signals.hasPerfectContinuous);
  if (complexity >= 2 && level !== "C1") {
    level = bumpLevel(level, 1, "C1");
  }

  return level;
}

function classifyWish(item, signals) {
  const structure = item.structure.toLowerCase();
  let level;

  if (structure.includes("past perfect")) {
    level = "B2";
  } else if (/would|wouldn't|past continuous/.test(structure)) {
    level = "B2";
  } else {
    level = "B1";
  }

  if (/\bif only\b/i.test(item.text)) {
    level = levelAtLeast(level, "B2");
  }

  const complexity = Number(signals.wordCount >= 12)
    + Number(signals.hasRelative)
    + Number(signals.hasSubordinate)
    + Number(signals.hasAdvancedVocabulary)
    + Number(signals.hasPhrasal);
  if (complexity >= 3) {
    level = bumpLevel(level, 1, "C1");
  }

  return level;
}

function classifyCefr(topicId, item) {
  const signals = generalSignals(item);
  const classifiers = {
    daily: classifyDaily,
    "wh-question": classifyWhQuestion,
    conditional: classifyConditional,
    wish: classifyWish,
  };
  return classifiers[topicId](item, signals);
}

function grammarTags(topicId, item) {
  const text = item.text;
  const structure = item.structure.toLowerCase();
  const signals = generalSignals(item);
  const tags = [];

  if (topicId === "daily") tags.push("daily-life");
  if (topicId === "wh-question") tags.push("wh-question");
  if (topicId === "conditional") tags.push("conditionals");
  if (topicId === "wish") tags.push("wish");

  if (topicId === "conditional") {
    if (/present simple, present simple/.test(structure)) tags.push("zero-conditional");
    else if (/present simple/.test(structure)) tags.push("first-conditional");
    else if (/past perfect/.test(structure)) tags.push("third-conditional");
    else if (/past simple/.test(structure)) tags.push("second-conditional");
    if (/mixed/.test(structure)) tags.push("mixed-conditionals");
  }

  if (topicId === "wish") {
    if (structure.includes("past perfect")) tags.push("past-regrets", "past-perfect");
    else if (/would|wouldn't/.test(structure)) tags.push("future-wishes", "modal-verbs");
    else if (structure.includes("could")) tags.push("ability-wishes", "modal-verbs");
    else tags.push("unreal-present", "past-simple");
  } else {
    if (signals.hasPastPerfect) tags.push("past-perfect");
    else if (signals.hasPresentPerfect) tags.push("present-perfect");
    else if (/past|\bdid\b|\bwas\b|\bwere\b/.test(structure)) tags.push("past-simple");
    else if (/verb-ing|continuous/.test(structure)) tags.push("continuous-aspect");
    else if (/present simple/.test(structure)) tags.push("present-simple");
  }

  if (signals.hasModal && !tags.includes("modal-verbs")) tags.push("modal-verbs");
  if (signals.hasPhrasal) tags.push("phrasal-verbs");
  if (signals.hasRelative) tags.push("relative-clauses");
  if (signals.hasSubordinate) tags.push("subordinate-clauses");
  if (signals.hasPassive) tags.push("passive-voice");
  if (/\b(?:do you know|could you tell me|can you tell me|i wonder|do you remember)\b/i.test(text)) {
    tags.push("embedded-questions");
  }

  for (const [tag, pattern] of semanticTagRules) {
    if (pattern.test(text)) tags.push(tag);
  }

  return [...new Set(tags)].slice(0, 7);
}

function immutableView(item) {
  return Object.fromEntries(
    Object.entries(item).filter(([key]) => !mutableFields.has(key)),
  );
}

function suspiciousReasons(item, topicId, duplicateTexts) {
  const reasons = [];
  const ipaValues = Object.values(item.pronunciations ?? {})
    .map((entry) => entry?.ipa)
    .filter(Boolean);
  const combinedLegacyText = [item.meaningVi, ...ipaValues].join(" ");

  // Match common UTF-8-as-Windows-1252 byte sequences without flagging valid
  // Vietnamese words such as "châu Âu" or legitimate IPA symbols.
  if (/\uFFFD|(?:Ã[\u0080-\u00BF]|Â[\u0080-\u00BF]|Ä[\u0080-\u00BF]|Æ[\u0080-\u00BF]|á[º»][\u0080-\u00BF]?|É[ª™”‘›¡]|Ë[ˆː]|Ê[ŒŠŽ])/u.test(combinedLegacyText)) {
    reasons.push("suspected-encoding-corruption");
  }
  if (!/[.!?]$/u.test(item.text.trim())) reasons.push("missing-terminal-punctuation");
  if (item.text.trim().split(/\s+/u).length > 35) reasons.push("unusually-long-sentence");
  if (duplicateTexts.has(normalizedText(item.text))) reasons.push("duplicate-normalized-text");
  if (ipaValues.length === 0) reasons.push("missing-pronunciation");
  if (!item.structure?.trim()) reasons.push("missing-structure");
  if (!Array.isArray(item.examples) || item.examples.length === 0) reasons.push("missing-examples");
  if (topicId === "conditional" && !/^if\b/i.test(item.text.trim())) reasons.push("conditional-without-if");
  if (topicId === "wish" && !/\bwish\b/i.test(item.text)) reasons.push("wish-topic-without-wish");
  if (topicId === "wh-question" && !/^(what|when|where|which|who|whom|whose|why|how)\b/i.test(item.text.trim())) {
    reasons.push("wh-topic-without-wh-opening");
  }

  return reasons;
}

function emptyLevelCounts() {
  return Object.fromEntries(validLevels.map((level) => [level, 0]));
}

const files = (await fs.readdir(sentenceDir))
  .filter((name) => name.endsWith(".json"))
  .sort();
const datasets = [];
const seenIds = new Set();
const duplicateIds = [];
const textCounts = new Map();

for (const file of files) {
  const filePath = path.join(sentenceDir, file);
  const dataset = JSON.parse(await fs.readFile(filePath, "utf8"));
  datasets.push({ file, filePath, dataset });

  for (const item of dataset.items) {
    if (seenIds.has(item.id)) duplicateIds.push(item.id);
    seenIds.add(item.id);
    const normalized = normalizedText(item.text);
    textCounts.set(normalized, (textCounts.get(normalized) ?? 0) + 1);
  }
}

if (duplicateIds.length > 0) {
  throw new Error(`Duplicate Sentence IDs detected: ${duplicateIds.join(", ")}`);
}

const duplicateTexts = new Set(
  [...textCounts.entries()].filter(([, count]) => count > 1).map(([text]) => text),
);
const idsBefore = [...seenIds].sort();
const totalBefore = idsBefore.length;
const statusBefore = { draft: 0, reviewed: 0, published: 0 };

for (const { dataset } of datasets) {
  for (const item of dataset.items) statusBefore[item.status] += 1;
}

const report = {
  generatedAt: new Date().toISOString(),
  mode: dryRun ? "dry-run" : "apply",
  totalScanned: totalBefore,
  totalCurated: 0,
  byTopic: {},
  byCefr: emptyLevelCounts(),
  suspiciousItems: [],
  reasons: {},
  invariants: {
    totalBefore,
    totalAfter: 0,
    uniqueIdsBefore: idsBefore.length,
    uniqueIdsAfter: 0,
    idsAdded: [],
    idsRemoved: [],
    preservedFieldsVerified: false,
    statusBefore,
    statusAfter: {},
  },
};

const immutableBefore = new Map();
for (const { dataset } of datasets) {
  const topicId = dataset.topicId;
  report.byTopic[topicId] = {
    scanned: dataset.items.length,
    curated: 0,
    byCefr: emptyLevelCounts(),
  };

  for (const item of dataset.items) {
    immutableBefore.set(item.id, JSON.stringify(immutableView(item)));
    const reasons = suspiciousReasons(item, topicId, duplicateTexts);
    if (reasons.length > 0) {
      report.suspiciousItems.push({ id: item.id, topicId, reasons });
      for (const reason of reasons) {
        report.reasons[reason] = (report.reasons[reason] ?? 0) + 1;
      }
    }

    if (item.status !== "draft") continue;
    item.cefr = classifyCefr(topicId, item);
    item.tags = grammarTags(topicId, item);
    item.status = "reviewed";
    report.totalCurated += 1;
    report.byTopic[topicId].curated += 1;
  }
}

const idsAfter = [];
const statusAfter = { draft: 0, reviewed: 0, published: 0 };
for (const { dataset } of datasets) {
  for (const item of dataset.items) {
    idsAfter.push(item.id);
    statusAfter[item.status] += 1;
    report.byCefr[item.cefr] += 1;
    report.byTopic[dataset.topicId].byCefr[item.cefr] += 1;

    if (immutableBefore.get(item.id) !== JSON.stringify(immutableView(item))) {
      throw new Error(`Protected Sentence fields changed for ${item.id}`);
    }
  }
}

idsAfter.sort();
const afterSet = new Set(idsAfter);
const beforeSet = new Set(idsBefore);
report.invariants.totalAfter = idsAfter.length;
report.invariants.uniqueIdsAfter = afterSet.size;
report.invariants.idsAdded = idsAfter.filter((id) => !beforeSet.has(id));
report.invariants.idsRemoved = idsBefore.filter((id) => !afterSet.has(id));
report.invariants.preservedFieldsVerified = true;
report.invariants.statusAfter = statusAfter;

if (
  report.invariants.totalAfter !== totalBefore
  || report.invariants.uniqueIdsAfter !== idsAfter.length
  || report.invariants.idsAdded.length > 0
  || report.invariants.idsRemoved.length > 0
) {
  throw new Error("Sentence ID/total invariant failed; no files were written.");
}

console.log(JSON.stringify({
  mode: report.mode,
  totalScanned: report.totalScanned,
  totalCurated: report.totalCurated,
  byTopic: report.byTopic,
  byCefr: report.byCefr,
  suspiciousItems: report.suspiciousItems.length,
  reasons: report.reasons,
  statusAfter,
}, null, 2));

if (dryRun) {
  console.log("Dry run complete; Sentence datasets and report were not written.");
  process.exit(0);
}

if (report.totalCurated === 0) {
  console.log("No draft Sentences found; existing datasets and report were left unchanged.");
  process.exit(0);
}

await fs.mkdir(path.dirname(reportPath), { recursive: true });
for (const { filePath, dataset } of datasets) {
  await fs.writeFile(filePath, `${JSON.stringify(dataset, null, 2)}\n`, "utf8");
}
await fs.writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");

console.log(`Curated ${report.totalCurated} draft Sentences.`);
console.log(`Report written to ${path.relative(root, reportPath)}.`);
