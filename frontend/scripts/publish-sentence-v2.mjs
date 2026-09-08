import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

const sentenceDir = path.join(
  root,
  "data",
  "v2",
  "sentences"
);

const args = process.argv.slice(2);

function getArg(name, fallback = null) {
  const index = args.indexOf(name);

  if (index === -1) {
    return fallback;
  }

  return args[index + 1] ?? fallback;
}

const apply = args.includes("--apply");
const all = args.includes("--all");
const topic = getArg("--topic");

const validLevels = new Set([
  "A1",
  "A2",
  "B1",
  "B2",
  "C1",
  "C2",
]);

const validTopics = new Set([
  "daily",
  "wh-question",
  "conditional",
  "wish",
]);

if (!all && !topic) {
  console.error(
    "Dùng --all hoặc --topic <topicId>."
  );
  process.exit(1);
}

if (all && topic) {
  console.error(
    "Chỉ dùng một trong hai: --all hoặc --topic <topicId>."
  );
  process.exit(1);
}

if (topic && !validTopics.has(topic)) {
  console.error(
    `Topic không hợp lệ: ${topic}`
  );
  process.exit(1);
}

function validateForPublish(item) {
  const reasons = [];

  if (item.status !== "reviewed") {
    reasons.push(
      `status=${item.status}`
    );
  }

  if (item.type !== "sentence") {
    reasons.push(
      "type không phải sentence"
    );
  }

  if (!item.id?.trim()) {
    reasons.push("thiếu id");
  }

  if (!item.text?.trim()) {
    reasons.push("thiếu text");
  }

  if (!item.meaningVi?.trim()) {
    reasons.push("thiếu meaningVi");
  }

  if (!validLevels.has(item.cefr)) {
    reasons.push(
      "thiếu hoặc sai CEFR"
    );
  }

  if (!item.structure?.trim()) {
    reasons.push("thiếu structure");
  }

  if (
    !Array.isArray(item.topicIds) ||
    item.topicIds.length === 0
  ) {
    reasons.push("topicIds rỗng");
  }

  const ipa =
    item.pronunciations
      ?.default
      ?.ipa;

  if (!ipa?.trim()) {
    reasons.push(
      "thiếu pronunciations.default.ipa"
    );
  }

  if (
    !Array.isArray(item.examples) ||
    item.examples.length === 0
  ) {
    reasons.push("thiếu examples");
  } else {
    const invalidExample =
      item.examples.some(
        (example) =>
          !example?.id?.trim() ||
          !example?.text?.trim()
      );

    if (invalidExample) {
      reasons.push(
        "example thiếu id/text"
      );
    }
  }

  if (!Array.isArray(item.tags)) {
    reasons.push(
      "tags không phải array"
    );
  }

  if (!item.source?.kind) {
    reasons.push(
      "thiếu source.kind"
    );
  }

  return reasons;
}

const allFiles = (
  await fs.readdir(sentenceDir)
)
  .filter(
    (name) =>
      name.endsWith(".json")
  )
  .sort();

const files = topic
  ? allFiles.filter(
      (name) =>
        name === `${topic}.json`
    )
  : allFiles;

if (files.length === 0) {
  console.error(
    topic
      ? `Không tìm thấy topic: ${topic}`
      : "Không tìm thấy Sentence V2 dataset."
  );

  process.exit(1);
}

let total = 0;
let eligible = 0;
let blocked = 0;
let alreadyPublished = 0;

const blockedItems = [];

for (const file of files) {
  const datasetPath = path.join(
    sentenceDir,
    file
  );

  const dataset = JSON.parse(
    await fs.readFile(
      datasetPath,
      "utf8"
    )
  );

  if (
    dataset.schemaVersion !== 2 ||
    dataset.contentType !== "sentence"
  ) {
    console.error(
      `${file}: dataset không phải Sentence V2 hợp lệ.`
    );
    process.exit(1);
  }

  if (!validTopics.has(dataset.topicId)) {
    console.error(
      `${file}: dataset.topicId không hợp lệ: ${dataset.topicId}`
    );
    process.exit(1);
  }

  let changed = false;

  dataset.items =
    dataset.items.map((item) => {
      total += 1;

      if (
        item.status === "published"
      ) {
        alreadyPublished += 1;
        return item;
      }

      const reasons =
        validateForPublish(item);

      if (reasons.length > 0) {
        blocked += 1;

        blockedItems.push({
          file,
          id: item.id,
          text: item.text,
          reasons,
        });

        return item;
      }

      eligible += 1;

      if (!apply) {
        return item;
      }

      changed = true;

      return {
        ...item,
        status: "published",
      };
    });

  if (apply && changed) {
    await fs.writeFile(
      datasetPath,
      `${JSON.stringify(
        dataset,
        null,
        2
      )}\n`,
      "utf8"
    );
  }
}

console.log(
  apply
    ? "=== SENTENCE PUBLISH APPLY ==="
    : "=== SENTENCE PUBLISH DRY RUN ==="
);

console.log(
  `Scanned: ${total}`
);

console.log(
  `Eligible reviewed items: ${eligible}`
);

console.log(
  `Blocked: ${blocked}`
);

console.log(
  `Already published: ${alreadyPublished}`
);

if (blockedItems.length > 0) {
  console.log("");
  console.log("Blocked items:");

  blockedItems
    .slice(0, 100)
    .forEach((item) => {
      console.log(
        `- ${item.file} :: ${item.id} :: ${item.text} :: ${item.reasons.join(", ")}`
      );
    });

  if (
    blockedItems.length > 100
  ) {
    console.log(
      `... và ${
        blockedItems.length - 100
      } item khác`
    );
  }
}

if (!apply) {
  console.log("");
  console.log(
    "Dry-run only. Không có file nào bị thay đổi."
  );

  console.log(
    "Nếu kết quả đúng, chạy lại với --apply."
  );
}
