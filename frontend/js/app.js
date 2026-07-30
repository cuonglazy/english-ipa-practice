let data = []
let current = null
let lastIndex = -1

let correct = 0
let wrong = 0
let streak = 0
let score = 0
let attempts = 3
let answered = false

let voices = []
let listenCount = 0
const speedSequence = [2, 1, 0.75]

const mode = document.getElementById('mode')
const topic = document.getElementById('topic')
const currentTopic = document.getElementById('currentTopic')

const topics = {
    vocabulary: [
        { value: 'daily-life', text: '🏠 Daily Life' },
        { value: 'hobbies', text: '🎨 Hobbies' },
        { value: 'jobs', text: '💼 Jobs' },
        { value: 'travel', text: '✈️ Travel' },
        { value: 'food', text: '🍔 Food' },
        { value: 'family', text: '👨‍👩‍👧 Family' },
        { value: 'technology', text: '💻 Technology' },
        { value: 'education', text: '🎓 Education' },
        { value: 'health', text: '❤️ Health' },
        { value: 'nature', text: '🌱 Nature' },
        { value: 'dreams', text: '✨ Dreams' },
    ],
    sentence: [
        { value: 'conditional', text: 'Conditional' },
        { value: 'wh-question', text: 'WH Question' },
        { value: 'daily', text: 'Daily Sentence' },
        { value: 'wish', text: 'I Wish' },
    ],
}

// ---- Voice setup ----
function loadVoices() {
    voices = speechSynthesis.getVoices()
}

loadVoices()
if (speechSynthesis.onvoiceschanged !== undefined) {
    speechSynthesis.onvoiceschanged = loadVoices
}

function getFemaleUSVoice() {
    const preferredNames = [
        'Samantha',
        'Google US English',
        'Microsoft Aria Online (Natural) - English (United States)',
        'Microsoft Zira Desktop - English (United States)',
    ]

    for (let name of preferredNames) {
        let found = voices.find((v) => v.name === name)
        if (found) return found
    }

    let usVoices = voices.filter((v) => v.lang === 'en-US')

    let femaleGuess = usVoices.find((v) =>
        /female|woman|zira|aria|samantha|jenny|susan|allison/i.test(v.name)
    )
    if (femaleGuess) return femaleGuess

    return usVoices[0] || null
}

// ---- Topic / Title ----
function updateTopics() {
    topic.innerHTML = ''
    topics[mode.value].forEach((item) => {
        let option = document.createElement('option')
        option.value = item.value
        option.textContent = item.text
        topic.appendChild(option)
    })
}

function updateTitle() {
    let title = document.getElementById('questionTitle')
    title.innerHTML =
        mode.value === 'vocabulary'
            ? '🔤 Write the word'
            : '📝 Write the sentence'
}

// ---- Data loading ----
async function loadData() {
    clearQuestion()
    let selected = topic.value

    let path =
        mode.value === 'vocabulary'
            ? `./data/vocabulary/${selected}.json`
            : `./data/sentences/${selected}.json`

    try {
        let res = await fetch(path)
        if (!res.ok) throw Error(path)

        data = await res.json()
        currentTopic.innerText = topic.options[topic.selectedIndex].text
        lastIndex = -1
        nextQuestion()
    } catch (error) {
        console.log(error)
        data = []
        clearQuestion()
        document.getElementById('result').innerHTML = '❌ Data not found'
    }
}

async function loadRandomTopic() {
    let list = topics[mode.value]
    let randomTopic = list[Math.floor(Math.random() * list.length)]
    topic.value = randomTopic.value
    await loadData()
}

// ---- Question flow ----
function nextQuestion() {
    if (data.length === 0) return

    let index
    do {
        index = Math.floor(Math.random() * data.length)
    } while (index === lastIndex && data.length > 1)

    lastIndex = index
    current = data[index]
    answered = false
    attempts = 3
    listenCount = 0

    document.getElementById('attempt').innerText = attempts
    document.getElementById('answer').value = ''
    document.getElementById('nextBtn').disabled = true
    document.getElementById('result').innerHTML = ''
    document.getElementById('meaning').innerHTML = ''
    document.getElementById('structure').innerHTML = ''
    document.getElementById('example').innerHTML = ''
    document.getElementById('ipa').innerText = current.ipa || '/.../'
}

function changeQuestion() {
    nextQuestion()
}

function normalize(text) {
    return text
        .toLowerCase()
        .replace(/[.,!?'";:\-]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
}

function checkAnswer() {
    if (answered || !current) return

    let user = normalize(document.getElementById('answer').value)
    let answer =
        mode.value === 'vocabulary'
            ? normalize(current.word)
            : normalize(current.sentence)

    if (user === answer) {
        answered = true
        correct++
        streak++

        let point
        if (attempts === 3) point = 100
        else if (attempts === 2) point = 70
        else point = 40

        score += point
        if (streak % 5 === 0) score += 50

        document.getElementById('result').innerHTML =
            `✅ Correct!<br>⭐ +${point} points`
        showInfo()
        document.getElementById('nextBtn').disabled = false
    } else {
        attempts--
        document.getElementById('attempt').innerText = attempts

        if (attempts > 0) {
            document.getElementById('result').innerHTML =
                `❌ Try again<br>Remaining: ${attempts}`
        } else {
            answered = true
            wrong++
            streak = 0

            let correctAnswer =
                mode.value === 'vocabulary' ? current.word : current.sentence
            document.getElementById('result').innerHTML =
                `❌ Answer:<br><b>${correctAnswer}</b>`
            showInfo()
            document.getElementById('nextBtn').disabled = false
        }
    }

    updateStats()
}

function showInfo() {
    document.getElementById('meaning').innerHTML = current.meaning
        ? `📚 Meaning:<br>${current.meaning}`
        : ''

    document.getElementById('structure').innerHTML = current.structure
        ? `🧠 Structure:<br>${current.structure}`
        : ''

    let example = ''
    if (Array.isArray(current.example)) {
        example =
            current.example[Math.floor(Math.random() * current.example.length)]
    } else {
        example = current.example || ''
    }

    document.getElementById('example').innerHTML = example
        ? `💬 Example:<br>${example}`
        : ''
}

function clearQuestion() {
    current = null
    document.getElementById('ipa').innerText = '/.../'
    document.getElementById('answer').value = ''
    document.getElementById('meaning').innerHTML = ''
    document.getElementById('structure').innerHTML = ''
    document.getElementById('example').innerHTML = ''
}

// ---- Audio ----
function playAudio() {
    if (!current) return

    if (!('speechSynthesis' in window)) {
        alert('Trình duyệt của bạn không hỗ trợ phát âm thanh.')
        return
    }

    speechSynthesis.cancel()

    let text = mode.value === 'vocabulary' ? current.word : current.sentence
    let speech = new SpeechSynthesisUtterance(text)

    let voice = getFemaleUSVoice()
    if (voice) speech.voice = voice

    let rate = speedSequence[listenCount % speedSequence.length]
    listenCount++

    speech.lang = 'en-US'
    speech.rate = rate
    speech.pitch = 1.05

    speechSynthesis.speak(speech)
}

// ---- Stats ----
function updateStats() {
    document.getElementById('streak').innerText = streak
    document.getElementById('score').innerText = score

    let total = correct + wrong
    let accuracy = total > 0 ? Math.round((correct / total) * 100) : 0
    document.getElementById('accuracy').innerText = accuracy + '%'
}

// ---- Event listeners ----
mode.addEventListener('change', () => {
    updateTopics()
    updateTitle()
    loadData()
})

topic.addEventListener('change', loadData)

document.getElementById('randomBtn').addEventListener('click', changeQuestion)
document
    .getElementById('randomTopicBtn')
    .addEventListener('click', loadRandomTopic)
document.getElementById('listenBtn').addEventListener('click', playAudio)
document.getElementById('checkBtn').addEventListener('click', checkAnswer)
document.getElementById('nextBtn').addEventListener('click', nextQuestion)

document.getElementById('answer').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        checkAnswer()
    }
})

// ---- Init ----
updateTopics()
updateTitle()
loadData()
