import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const sentenceDir = path.join(root, "data", "v2", "sentences");

const validLevels = new Set([
  "A1",
  "A2",
  "B1",
  "B2",
  "C1",
  "C2",
]);

const validStatuses = new Set([
  "draft",
  "reviewed",
  "published",
]);

const validTopics = new Set([
  "daily",
  "wh-question",
  "conditional",
  "wish",
]);

const seenIds = new Set();

let total = 0;
let drafts = 0;
let reviewed = 0;
let published = 0;

const errors = [];

function addError(file, index, message) {
  errors.push(
    `${file} :: item ${index + 1} :: ${message}`
  );
}

const files = (
  await fs.readdir(sentenceDir)
)
  .filter((name) => name.endsWith(".json"))
  .sort();

for (const file of files) {
  const dataset = JSON.parse(
    await fs.readFile(
      path.join(sentenceDir, file),
      "utf8"
    )
  );

  if (dataset.schemaVersion !== 2) {
    errors.push(
      `${file} :: schemaVersion phải bằng 2`
    );
  }

  if (dataset.contentType !== "sentence") {
    errors.push(
      `${file} :: contentType phải là sentence`
    );
  }

  if (!validTopics.has(dataset.topicId)) {
    errors.push(
      `${file} :: topicId không hợp lệ: ${dataset.topicId}`
    );
  }

  if (!Array.isArray(dataset.items)) {
    errors.push(
      `${file} :: items phải là array`
    );
    continue;
  }

  dataset.items.forEach(
    (item, index) => {
      total += 1;

      if (!item?.id?.trim()) {
        addError(
          file,
          index,
          "thiếu id"
        );
      } else if (seenIds.has(item.id)) {
        addError(
          file,
          index,
          `id bị trùng: ${item.id}`
        );
      } else {
        seenIds.add(item.id);
      }

      if (item.type !== "sentence") {
        addError(
          file,
          index,
          "type phải là sentence"
        );
      }

      if (!item.text?.trim()) {
        addError(
          file,
          index,
          "thiếu text"
        );
      }

      if (!item.meaningVi?.trim()) {
        addError(
          file,
          index,
          "thiếu meaningVi"
        );
      }

      if (
        !Array.isArray(item.topicIds) ||
        item.topicIds.length === 0
      ) {
        addError(
          file,
          index,
          "topicIds rỗng"
        );
      } else {
        item.topicIds.forEach(
          (topicId) => {
            if (!validTopics.has(topicId)) {
              addError(
                file,
                index,
                `topicId không hợp lệ: ${topicId}`
              );
            }
          }
        );

        if (
          !item.topicIds.includes(
            dataset.topicId
          )
        ) {
          addError(
            file,
            index,
            "topicIds không chứa dataset.topicId"
          );
        }
      }

      if (!validStatuses.has(item.status)) {
        addError(
          file,
          index,
          `status không hợp lệ: ${item.status}`
        );
      }

      if (
        item.cefr !== null &&
        !validLevels.has(item.cefr)
      ) {
        addError(
          file,
          index,
          `CEFR không hợp lệ: ${item.cefr}`
        );
      }

      if (!Array.isArray(item.tags)) {
        addError(
          file,
          index,
          "tags không phải array"
        );
      }

      if (!item.source?.kind) {
        addError(
          file,
          index,
          "thiếu source.kind"
        );
      }

      const ipa =
        item.pronunciations
          ?.default
          ?.ipa;

      if (!ipa?.trim()) {
        addError(
          file,
          index,
          "thiếu pronunciations.default.ipa"
        );
      }

      if (
        !Array.isArray(item.examples) ||
        item.examples.length === 0
      ) {
        addError(
          file,
          index,
          "thiếu examples"
        );
      } else {
        item.examples.forEach(
          (example, exampleIndex) => {
            if (
              !example?.id?.trim() ||
              !example?.text?.trim()
            ) {
              addError(
                file,
                index,
                `example ${exampleIndex + 1} thiếu id/text`
              );
            }
          }
        );
      }

      // Publication quality gate
      if (item.status === "published") {
        if (!item.cefr) {
          addError(
            file,
            index,
            "published item thiếu CEFR"
          );
        }

        if (!item.structure?.trim()) {
          addError(
            file,
            index,
            "published item thiếu structure"
          );
        }
      }

      if (item.status === "draft") {
        drafts += 1;
      }

      if (item.status === "reviewed") {
        reviewed += 1;
      }

      if (item.status === "published") {
        published += 1;
      }
    }
  );
}

if (errors.length > 0) {
  console.error(
    `FAILED: ${errors.length} Sentence V2 data error(s)`
  );

  errors
    .slice(0, 100)
    .forEach((error) =>
      console.error(`- ${error}`)
    );

  if (errors.length > 100) {
    console.error(
      `... và ${errors.length - 100} lỗi khác`
    );
  }

  process.exit(1);
}

console.log(
  `OK: ${total} sentence items`
);

console.log(
  `draft=${drafts}, reviewed=${reviewed}, published=${published}`
);

console.log(
  "Sentence Data V2 hợp lệ. Published items đã vượt publication quality gate."
);
