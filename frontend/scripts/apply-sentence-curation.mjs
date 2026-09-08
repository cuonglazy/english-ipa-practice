import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

const args = process.argv.slice(2);

function getArg(name) {
  const index = args.indexOf(name);
  return index === -1 ? null : args[index + 1] ?? null;
}

const file = getArg("--file");

if (!file) {
  console.error("Thiếu --file");
  console.error(
    "Ví dụ: node scripts/apply-sentence-curation.mjs --file daily-batch-01.json"
  );
  process.exit(1);
}

const validCefr = new Set([
  "A1",
  "A2",
  "B1",
  "B2",
  "C1",
  "C2",
]);

const curationPath = path.join(
  root,
  "data",
  "v2",
  "curation",
  "sentences",
  file
);

let curation;

try {
  curation = JSON.parse(
    await fs.readFile(curationPath, "utf8")
  );
} catch {
  console.error(
    `Không đọc được batch: ${curationPath}`
  );
  process.exit(1);
}

if (
  curation.schemaVersion !== 1 ||
  curation.contentType !== "sentence-curation"
) {
  console.error(
    "Curation batch không hợp lệ."
  );
  process.exit(1);
}

if (!Array.isArray(curation.items)) {
  console.error(
    "Curation batch thiếu items."
  );
  process.exit(1);
}

const errors = [];

curation.items.forEach((item) => {
  const review = item.review;

  if (review?.approved !== true) {
    errors.push(
      `${item.id}: chưa approved`
    );
    return;
  }

  if (!review.text?.trim()) {
    errors.push(`${item.id}: thiếu text`);
  }

  if (!review.meaningVi?.trim()) {
    errors.push(
      `${item.id}: thiếu meaningVi`
    );
  }

  if (!review.ipa?.trim()) {
    errors.push(`${item.id}: thiếu IPA`);
  }

  if (!review.structure?.trim()) {
    errors.push(
      `${item.id}: thiếu structure`
    );
  }

  if (!validCefr.has(review.cefr)) {
    errors.push(
      `${item.id}: CEFR không hợp lệ`
    );
  }

  if (!Array.isArray(review.tags)) {
    errors.push(
      `${item.id}: tags không phải array`
    );
  }

  if (
    !Array.isArray(review.examples) ||
    review.examples.length === 0
  ) {
    errors.push(
      `${item.id}: thiếu examples`
    );
  }
});

if (errors.length > 0) {
  console.error(
    `APPLY BLOCKED: ${errors.length} lỗi`
  );

  errors.forEach((error) =>
    console.error(`- ${error}`)
  );

  process.exit(1);
}

const source =
  curation.source;

if (
  typeof source !== "string" ||
  !source.startsWith(
    "data/v2/sentences/"
  )
) {
  console.error(
    "Curation source không hợp lệ."
  );
  process.exit(1);
}

const datasetPath = path.join(
  root,
  ...source.split("/")
);

let dataset;

try {
  dataset = JSON.parse(
    await fs.readFile(datasetPath, "utf8")
  );
} catch {
  console.error(
    `Không đọc được dataset: ${datasetPath}`
  );
  process.exit(1);
}

if (
  dataset.schemaVersion !== 2 ||
  dataset.contentType !== "sentence"
) {
  console.error(
    "Sentence dataset V2 không hợp lệ."
  );
  process.exit(1);
}

const reviewMap = new Map(
  curation.items.map(
    (item) => [item.id, item.review]
  )
);

const existingIds = new Set(
  dataset.items.map(
    (item) => item.id
  )
);

for (const item of curation.items) {
  if (!existingIds.has(item.id)) {
    console.error(
      `Không tìm thấy ID trong dataset: ${item.id}`
    );
    process.exit(1);
  }
}

let applied = 0;

dataset.items = dataset.items.map(
  (item) => {
    const review =
      reviewMap.get(item.id);

    if (!review) {
      return item;
    }

    if (item.status === "published") {
      console.error(
        `Không được apply lên item published: ${item.id}`
      );
      process.exit(1);
    }

    applied += 1;

    const examples =
      review.examples.map(
        (text, exampleIndex) => ({
          id:
            `${item.id}-ex-${String(
              exampleIndex + 1
            ).padStart(2, "0")}`,

          text: text.trim(),
        })
      );

    return {
      ...item,

      text:
        review.text.trim(),

      meaningVi:
        review.meaningVi.trim(),

      structure:
        review.structure.trim(),

      cefr:
        review.cefr,

      pronunciations: {
        ...item.pronunciations,

        default: {
          ...(item.pronunciations
            ?.default ?? {}),

          ipa:
            review.ipa.trim(),
        },
      },

      examples,

      tags:
        review.tags,

      status:
        "reviewed",
    };
  }
);

await fs.writeFile(
  datasetPath,
  `${JSON.stringify(dataset, null, 2)}\n`,
  "utf8"
);

console.log(
  `Applied ${applied} sentence item(s)`
);

console.log(
  `Updated: ${source}`
);
