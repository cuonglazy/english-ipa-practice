import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

const sourceDir = path.join(root, "data", "sentences");
const targetDir = path.join(root, "data", "v2", "sentences");

const datasets = [
  { file: "daily.json", topicId: "daily" },
  { file: "wh-question.json", topicId: "wh-question" },
  { file: "conditional.json", topicId: "conditional" },
  { file: "wish.json", topicId: "wish" },
];

function normalizeText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function makeItemId(topicId, index) {
  return `sentence-${topicId}-${String(index + 1).padStart(4, "0")}`;
}

async function migrateDataset({ file, topicId }) {
  const inputPath = path.join(sourceDir, file);
  const outputPath = path.join(targetDir, file);

  const legacyItems = JSON.parse(
    await fs.readFile(inputPath, "utf8")
  );

  if (!Array.isArray(legacyItems)) {
    throw new Error(
      `Legacy sentence dataset phải là array: data/sentences/${file}`
    );
  }

  const items = legacyItems.map((item, index) => {
    const id = makeItemId(topicId, index);

    const text = normalizeText(item.sentence);
    const meaningVi = normalizeText(item.meaning);
    const ipa = normalizeText(item.ipa);
    const structure = normalizeText(item.structure);

    if (!text) {
      throw new Error(
        `${file} item ${index + 1}: thiếu sentence`
      );
    }

    if (!meaningVi) {
      throw new Error(
        `${file} item ${index + 1}: thiếu meaning`
      );
    }

    if (!ipa) {
      throw new Error(
        `${file} item ${index + 1}: thiếu ipa`
      );
    }

    const examples = Array.isArray(item.examples)
      ? item.examples
          .map((example) => normalizeText(example))
          .filter(Boolean)
          .map((exampleText, exampleIndex) => ({
            id: `${id}-ex-${String(
              exampleIndex + 1
            ).padStart(2, "0")}`,
            text: exampleText,
          }))
      : [];

    if (examples.length === 0) {
      throw new Error(
        `${file} item ${index + 1}: thiếu examples`
      );
    }

    return {
      id,

      type: "sentence",

      text,

      cefr: null,

      topicIds: [topicId],

      meaningVi,

      ...(structure
        ? {
            structure,
          }
        : {}),

      pronunciations: {
        default: {
          ipa,
        },
      },

      examples,

      tags: [],

      status: "draft",

      source: {
        kind: "legacy-import",
        reference: `data/sentences/${file}`,
      },
    };
  });

  const dataset = {
    schemaVersion: 2,

    contentType: "sentence",

    topicId,

    items,
  };

  await fs.writeFile(
    outputPath,
    `${JSON.stringify(dataset, null, 2)}\n`,
    "utf8"
  );

  return {
    file,
    count: items.length,
  };
}

await fs.mkdir(targetDir, {
  recursive: true,
});

const results = [];

for (const dataset of datasets) {
  results.push(
    await migrateDataset(dataset)
  );
}

const total = results.reduce(
  (sum, item) => sum + item.count,
  0
);

console.log(
  "=== SENTENCE V2 MIGRATION ==="
);

for (const result of results) {
  console.log(
    `${result.file}: ${result.count} items -> data/v2/sentences/${result.file}`
  );
}

console.log(
  `TOTAL: ${total} sentence items`
);

if (total !== 821) {
  throw new Error(
    `Sentence migration count không đúng. Expected 821, received ${total}.`
  );
}

console.log(
  "Sentence Data V2 migration hoàn tất."
);
