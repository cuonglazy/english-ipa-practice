import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here =
  path.dirname(fileURLToPath(import.meta.url));

const root =
  path.resolve(here, "..");

const vocabularyDir =
  path.join(
    root,
    "data",
    "v2",
    "vocabulary"
  );

const validLevels =
  new Set([
    "A1",
    "A2",
    "B1",
    "B2",
    "C1",
    "C2"
  ]);

const validStatuses =
  new Set([
    "draft",
    "reviewed",
    "published"
  ]);

const seenIds =
  new Set();

let total = 0;
let published = 0;
let drafts = 0;

const errors = [];

function addError(
  file,
  index,
  message
) {
  errors.push(
    `${file} :: item ${index + 1} :: ${message}`
  );
}

const files =
  (await fs.readdir(vocabularyDir))
    .filter(
      (name) => name.endsWith(".json")
    )
    .sort();

for (const file of files) {

  const dataset =
    JSON.parse(
      await fs.readFile(
        path.join(
          vocabularyDir,
          file
        ),
        "utf8"
      )
    );

  if (dataset.schemaVersion !== 2) {
    errors.push(
      `${file} :: schemaVersion phải bằng 2`
    );
  }

  if (
    dataset.contentType !==
    "vocabulary"
  ) {
    errors.push(
      `${file} :: contentType phải là vocabulary`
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

      if (!item.id) {
        addError(
          file,
          index,
          "thiếu id"
        );
      } else if (
        seenIds.has(item.id)
      ) {
        addError(
          file,
          index,
          `trùng id ${item.id}`
        );
      } else {
        seenIds.add(item.id);
      }

      if (
        item.type !==
        "vocabulary"
      ) {
        addError(
          file,
          index,
          "type phải là vocabulary"
        );
      }

      if (!item.term?.trim()) {
        addError(
          file,
          index,
          "thiếu term"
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
      }

      if (
        !Array.isArray(item.examples)
      ) {
        addError(
          file,
          index,
          "examples phải là array"
        );
      }

      if (
        !Array.isArray(
          item.collocations
        )
      ) {
        addError(
          file,
          index,
          "collocations phải là array"
        );
      }

      if (
        !Array.isArray(item.tags)
      ) {
        addError(
          file,
          index,
          "tags phải là array"
        );
      }

      if (
        !validStatuses.has(
          item.status
        )
      ) {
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

      if (
        item.status ===
          "published" &&
        item.cefr === null
      ) {
        addError(
          file,
          index,
          "published item chưa có CEFR"
        );
      }

      if (
        item.status ===
        "published"
      ) {
        published += 1;
      }

      if (
        item.status ===
        "draft"
      ) {
        drafts += 1;
      }
    }
  );
}

if (errors.length > 0) {

  console.error(
    `FAILED: ${errors.length} lỗi dữ liệu`
  );

  errors
    .slice(0, 50)
    .forEach(
      (error) =>
        console.error(`- ${error}`)
    );

  process.exit(1);
}

console.log(
  `OK: ${total} vocabulary items`
);

console.log(
  `draft=${drafts}, published=${published}`
);

console.log(
  "Không có ID trùng và không có item published thiếu CEFR."
);