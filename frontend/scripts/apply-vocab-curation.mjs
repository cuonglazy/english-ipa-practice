import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))

const root = path.resolve(here, '..')

const args = process.argv.slice(2)

function getArg(name, fallback = null) {
    const index = args.indexOf(name)

    if (index === -1) {
        return fallback
    }

    return args[index + 1] ?? fallback
}

const fileName = getArg('--file')

if (!fileName) {
    console.error('Thiếu --file')

    process.exit(1)
}

const curationPath = path.join(root, 'data', 'v2', 'curation', fileName)

const curation = JSON.parse(await fs.readFile(curationPath, 'utf8'))

const topic = curation.topicId

if (!topic) {
    console.error('Curation file thiếu topicId')

    process.exit(1)
}

const datasetPath = path.join(root, 'data', 'v2', 'vocabulary', `${topic}.json`)

const dataset = JSON.parse(await fs.readFile(datasetPath, 'utf8'))

const curationById = new Map(curation.items.map((item) => [item.id, item]))

let applied = 0

dataset.items = dataset.items.map((item) => {
    const curationItem = curationById.get(item.id)

    if (!curationItem || curationItem.review?.approved !== true) {
        return item
    }

    const review = curationItem.review

    const canonicalTerm = review.canonicalTerm?.trim() || item.term

    const alternativeForms = Array.isArray(review.alternativeForms)
        ? review.alternativeForms
        : (item.alternativeForms ?? [])
    const canonicalIpa =
        review.canonicalIpa?.trim() || item.pronunciations?.default?.ipa || null
    applied += 1

    return {
        ...item,

        cefr: review.cefr,

        partOfSpeech: review.partOfSpeech,

        definitionEn: review.definitionEn,

        collocations: review.collocations,

        term: canonicalTerm,

        alternativeForms,
        pronunciations: {
            ...item.pronunciations,

            default: {
                ...(item.pronunciations?.default ?? {}),

                ...(canonicalIpa
                    ? {
                          ipa: canonicalIpa,
                      }
                    : {}),
            },
        },

        tags: review.tags,

        status: 'reviewed',
    }
})

await fs.writeFile(datasetPath, `${JSON.stringify(dataset, null, 2)}\n`, 'utf8')

console.log(`Applied ${applied} item(s)`)

console.log(`Updated: data/v2/vocabulary/${topic}.json`)
