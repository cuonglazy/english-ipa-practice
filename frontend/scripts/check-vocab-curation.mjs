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

    console.error('Ví dụ:')

    console.error(
        'node scripts/check-vocab-curation.mjs --file daily-life-batch-01.json'
    )

    process.exit(1)
}

const filePath = path.join(root, 'data', 'v2', 'curation', fileName)

const validCefr = new Set(['A1', 'A2', 'B1', 'B2', 'C1', 'C2'])

const validPartOfSpeech = new Set([
    'noun',
    'verb',
    'adjective',
    'adverb',
    'pronoun',
    'preposition',
    'conjunction',
    'determiner',
    'interjection',
    'phrasal-verb',
    'idiom',
    'phrase',
    'other',
])

let data

try {
    data = JSON.parse(await fs.readFile(filePath, 'utf8'))
} catch {
    console.error(`Không đọc được ${filePath}`)

    process.exit(1)
}

const errors = []

data.items.forEach((item) => {
    const review = item.review

    if (!review) {
        errors.push(`${item.id}: thiếu review`)

        return
    }

    /*
     * Item chưa approve thì
     * validator bỏ qua.
     */
    if (review.approved !== true) {
        return
    }
    const canonicalTerm = review.canonicalTerm ?? item.term

    const alternativeForms = review.alternativeForms ?? []

    if (!canonicalTerm?.trim()) {
        errors.push(`${item.id}: canonicalTerm rỗng`)
    }

    if (!Array.isArray(alternativeForms)) {
        errors.push(`${item.id}: alternativeForms không phải array`)
    } else {
        const normalizedCanonical = canonicalTerm?.trim().toLowerCase()

        const seenForms = new Set()

        alternativeForms.forEach((form, formIndex) => {
            if (typeof form !== 'string' || !form.trim()) {
                errors.push(
                    `${item.id}: alternativeForms[${formIndex}] không hợp lệ`
                )

                return
            }

            const normalized = form.trim().toLowerCase()

            if (normalized === normalizedCanonical) {
                errors.push(`${item.id}: alternative form trùng canonicalTerm`)
            }

            if (seenForms.has(normalized)) {
                errors.push(`${item.id}: alternative form bị trùng: ${form}`)
            }

            seenForms.add(normalized)
        })
    }
    if (!validCefr.has(review.cefr)) {
        errors.push(`${item.id}: CEFR không hợp lệ`)
    }

    if (!validPartOfSpeech.has(review.partOfSpeech)) {
        errors.push(`${item.id}: partOfSpeech không hợp lệ`)
    }

    if (!review.definitionEn?.trim()) {
        errors.push(`${item.id}: thiếu definitionEn`)
    }

    if (!Array.isArray(review.collocations)) {
        errors.push(`${item.id}: collocations không phải array`)
    }

    if (!Array.isArray(review.tags)) {
        errors.push(`${item.id}: tags không phải array`)
    }
})

if (errors.length > 0) {
    console.error(`FAILED: ${errors.length} lỗi`)

    errors.forEach((error) => console.error(`- ${error}`))

    process.exit(1)
}

const approved = data.items.filter(
    (item) => item.review?.approved === true
).length

console.log(`OK: ${fileName}`)

console.log(`Approved: ${approved}/${data.items.length}`)
