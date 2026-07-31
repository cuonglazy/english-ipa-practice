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
let selectedRate = 1

let history = []
let reviewFilter = 'all'

const HISTORY_KEY = 'ipaMasterHistory'
const HISTORY_LIMIT = 200

const mode = document.getElementById('mode')
const topic = document.getElementById('topic')
const currentTopic = document.getElementById('currentTopic')
const modeSwitch = document.querySelector('.mode-switch')
const modeTabs = document.querySelectorAll('.mode-tab')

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

/* ================= Voice setup ================= */
function loadVoices() {
    voices = speechSynthesis.getVoices()
}

loadVoices()
if (speechSynthesis.onvoiceschanged !== undefined) {
    speechSynthesis.onvoiceschanged = loadVoices
}

function getFemaleUKVoice() {
    const preferredNames = [
        'Microsoft Libby Online (Natural) - English (United Kingdom)',
        'Microsoft Sonia Online (Natural) - English (United Kingdom)',
        'Google UK English Female',
        'Kate',
        'Serena',
    ]

    for (let name of preferredNames) {
        let found = voices.find((v) => v.name === name)
        if (found) return found
    }

    let ukVoices = voices.filter((v) => v.lang === 'en-GB')
    let femaleGuess = ukVoices.find((v) =>
        /female|woman|libby|sonia|kate|serena/i.test(v.name)
    )
    if (femaleGuess) return femaleGuess

    // fallback: any UK voice at all, then any English voice
    if (ukVoices[0]) return ukVoices[0]
    let anyEn = voices.filter((v) => v.lang.startsWith('en'))
    return anyEn[0] || null
}

function getFemaleVietnameseVoice() {
    const preferredNames = [
        'Microsoft HoaiMy Online (Natural) - Vietnamese (Vietnam)',
        'HoaiMy',
        'Linh',
    ]

    for (let name of preferredNames) {
        let found = voices.find((v) => v.name === name)
        if (found) return found
    }

    let viVoices = voices.filter((v) => v.lang === 'vi-VN' || v.lang === 'vi')
    let femaleGuess = viVoices.find((v) =>
        /female|woman|hoaimy|linh|mai|huong|giang|lan|nu\b/i.test(v.name)
    )
    if (femaleGuess) return femaleGuess

    return viVoices[0] || null
}

/* ================= Mode switch (segmented control) ================= */
function setMode(value) {
    mode.value = value
    modeSwitch.dataset.active = value

    modeTabs.forEach((btn) => {
        let active = btn.dataset.mode === value
        btn.classList.toggle('is-active', active)
        btn.setAttribute('aria-selected', String(active))
    })

    updateTopics()
    updateTitle()
    loadData()
}

modeTabs.forEach((btn) => {
    btn.addEventListener('click', () => setMode(btn.dataset.mode))
})

/* ================= Topic / Title ================= */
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

/* ================= Data loading ================= */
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
        let topicLabel = topic.options[topic.selectedIndex].text
        currentTopic.innerText = topicLabel
        document.getElementById('currentTopicBig').innerText = topicLabel
        lastIndex = -1
        nextQuestion()
    } catch (error) {
        console.log(error)
        data = []
        clearQuestion()
        let result = document.getElementById('result')
        result.className = 'result is-wrong'
        result.innerHTML = '❌ Data not found'
    }
}

async function loadRandomTopic() {
    let list = topics[mode.value]
    let randomTopic = list[Math.floor(Math.random() * list.length)]
    topic.value = randomTopic.value
    await loadData()
}

/* ================= Question flow ================= */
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

    updateAttemptDots()
    document.getElementById('answer').value = ''
    document.getElementById('nextBtn').disabled = true

    let result = document.getElementById('result')
    result.className = 'result'
    result.innerHTML = ''

    document.getElementById('wordAnswer').innerHTML = ''
    document.getElementById('meaning').innerHTML = ''
    document.getElementById('structure').innerHTML = ''
    document.getElementById('example').innerHTML = ''
    document.getElementById('ipa').innerText = current.ipa || '/.../'
    document.getElementById('answer').focus({ preventScroll: true })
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

/* ================= Attempt dots ================= */
function updateAttemptDots() {
    let dots = document.querySelectorAll('#attemptDots .dot')
    dots.forEach((dot, i) => {
        dot.classList.remove('is-filled', 'is-lost')
        if (i < attempts) dot.classList.add('is-filled')
    })
    document.getElementById('attempt').innerText = attempts
}

function markDotLost() {
    let dots = document.querySelectorAll('#attemptDots .dot')
    dots.forEach((dot, i) => {
        if (i === attempts) {
            dot.classList.remove('is-filled')
            dot.classList.add('is-lost')
        }
    })
    document.getElementById('attempt').innerText = attempts
}

function spellOutWord(word) {
    return word
        .toUpperCase()
        .split('')
        .filter((ch) => ch.trim() !== '')
        .join(', ')
}

/* ================= Speech helper ================= */
// Đẩy 1 câu vào hàng đợi phát âm thanh. Nhiều lời gọi liên tiếp sẽ được
// speechSynthesis phát lần lượt theo đúng thứ tự đã gọi.
function speakText(text, options = {}) {
    if (!text) return
    if (!('speechSynthesis' in window)) return

    let { lang = 'vi-VN', voice = null, rate = 1, pitch = 1 } = options

    let speech = new SpeechSynthesisUtterance(text)
    speech.lang = lang
    if (voice) speech.voice = voice
    speech.rate = rate
    speech.pitch = pitch
    speechSynthesis.speak(speech)
}

/* ================= Roast (wrong answer) ================= */
// Lần 1 và lần 2 sai: CHỈ đọc câu roast bằng giọng Việt, không có tiếng Anh.
// Lần 3 sai (hết lượt): đọc câu roast tiếng Việt xong mới đọc từ/câu đúng
// bằng giọng NỮ tiếng Anh — và chỉ đánh vần khi đang ở chế độ Vocabulary.
function playRoast(attemptsLeft, correctWord) {
    if (!('speechSynthesis' in window)) return

    speechSynthesis.cancel()

    let viVoice = getFemaleVietnameseVoice()
    let viRate = 1.15 // tăng tốc độ đọc tiếng Việt, chỉnh số này nếu muốn nhanh/chậm hơn

    if (attemptsLeft === 2) {
        // Sai lần 1
        speakText('Ê nha gà gớm làm cho đàng hoàng dùm cái đi', {
            lang: 'vi-VN',
            voice: viVoice,
            rate: viRate,
        })
        return
    }

    if (attemptsLeft === 1) {
        // Sai lần 2
        speakText('Não của bạn đang ngủ đông rồi hả, hãy tập trung đi', {
            lang: 'vi-VN',
            voice: viVoice,
            rate: viRate,
        })
        return
    }

    // Sai lần 3 - hết lượt
    speakText('Quá trời là gà đi, đáp án phải là:', {
        lang: 'vi-VN',
        voice: viVoice,
        rate: viRate,
    })

    let enVoice = getFemaleUKVoice()

    // Đọc lại từ/câu bằng giọng nữ tiếng Anh
    speakText(correctWord, { lang: 'en-GB', voice: enVoice })

    // Chỉ đánh vần khi ở chế độ Vocabulary, Sentence thì không đánh vần
    if (mode.value === 'vocabulary') {
        // Báo trước "đánh vần:" bằng giọng Việt rồi mới đánh vần từng chữ bằng giọng Anh
        speakText('đánh vần:', {
            lang: 'vi-VN',
            voice: viVoice,
            rate: viRate,
        })
        speakText(spellOutWord(correctWord), {
            lang: 'en-GB',
            voice: enVoice,
            rate: 0.85,
        })
    }
}

/* ================= Praise (correct answer) ================= */
const praisePhrases = ['Good jobs', 'good good good', 'very good']

function playPraise() {
    if (!('speechSynthesis' in window)) return

    speechSynthesis.cancel()

    let text = praisePhrases[Math.floor(Math.random() * praisePhrases.length)]
    speakText(text, { lang: 'en-GB', voice: getFemaleUKVoice(), pitch: 1.1 })
}

/* ================= Check answer ================= */
function checkAnswer() {
    if (answered || !current) return

    let rawUser = document.getElementById('answer').value
    let user = normalize(rawUser)
    let correctRaw =
        mode.value === 'vocabulary' ? current.word : current.sentence
    let answerNorm = normalize(correctRaw)

    let result = document.getElementById('result')

    if (user === answerNorm) {
        answered = true
        correct++
        streak++

        let point
        if (attempts === 3) point = 100
        else if (attempts === 2) point = 70
        else point = 40

        score += point
        if (streak % 5 === 0) score += 50

        result.className = 'result is-correct'
        result.innerHTML = `✅ Correct! <span style="opacity:.7">+${point} pts</span>`
        showInfo()
        playPraise()
        document.getElementById('nextBtn').disabled = false

        addHistoryEntry({
            isCorrect: true,
            prompt: current.ipa || '',
            correctAnswer: correctRaw,
            userAnswer: rawUser,
            topic: currentTopic.innerText,
            modeLabel: mode.value === 'vocabulary' ? 'Vocabulary' : 'Sentence',
        })
    } else {
        attempts--
        markDotLost()

        if (attempts > 0) {
            result.className = 'result is-wrong'
            result.innerHTML = `❌ Try again · ${attempts} left`
            playRoast(attempts, correctRaw)
        } else {
            answered = true
            wrong++
            streak = 0

            result.className = 'result is-wrong'
            result.innerHTML = `❌ Answer: <b>${correctRaw}</b>`
            showInfo()
            document.getElementById('nextBtn').disabled = false
            playRoast(attempts, correctRaw)

            addHistoryEntry({
                isCorrect: false,
                prompt: current.ipa || '',
                correctAnswer: correctRaw,
                userAnswer: rawUser,
                topic: currentTopic.innerText,
                modeLabel:
                    mode.value === 'vocabulary' ? 'Vocabulary' : 'Sentence',
            })
        }
    }

    updateStats()
}

function showInfo() {
    let correctRaw =
        mode.value === 'vocabulary' ? current.word : current.sentence

    document.getElementById('wordAnswer').innerHTML = `
    <span class="info-word__label">${mode.value === 'vocabulary' ? '🔤 Word' : '📝 Sentence'}</span>
    <span class="info-word__value">${correctRaw}</span>
    ${current.ipa ? `<span class="info-word__ipa">${current.ipa}</span>` : ''}
  `

    document.getElementById('meaning').innerHTML = current.meaning
        ? `📚 <b>Meaning</b><br>${current.meaning}`
        : ''

    document.getElementById('structure').innerHTML = current.structure
        ? `🧠 <b>Structure</b><br>${current.structure}`
        : ''

    let examples = Array.isArray(current.examples)
        ? current.examples
        : Array.isArray(current.example)
          ? current.example
          : current.examples || current.example
            ? [current.examples || current.example]
            : []

    document.getElementById('example').innerHTML = examples.length
        ? `💬 <b>Examples</b><ul class="example-list">${examples.map((ex) => `<li>${ex}</li>`).join('')}</ul>`
        : ''
}

function clearQuestion() {
    current = null
    document.getElementById('ipa').innerText = '/.../'
    document.getElementById('answer').value = ''
    document.getElementById('wordAnswer').innerHTML = ''
    document.getElementById('meaning').innerHTML = ''
    document.getElementById('structure').innerHTML = ''
    document.getElementById('example').innerHTML = ''
}

/* ================= Audio ================= */
function setSelectedRate(rate) {
    selectedRate = rate

    document.querySelectorAll('.speed-btn').forEach((btn) => {
        let isActive = parseFloat(btn.dataset.rate) === rate
        btn.classList.toggle('is-active', isActive)
        btn.setAttribute('aria-pressed', String(isActive))
    })
}

let currentGoogleAudio = null

function playWordViaWebSpeech(text, rate) {
    if (!('speechSynthesis' in window)) {
        alert('Trình duyệt của bạn không hỗ trợ phát âm thanh.')
        return
    }

    speechSynthesis.cancel()

    let speech = new SpeechSynthesisUtterance(text)
    let voice = getFemaleUKVoice()
    if (voice) speech.voice = voice

    speech.lang = 'en-GB'
    speech.rate = rate
    speech.pitch = 1.05

    speechSynthesis.speak(speech)
}

function playWordViaGoogleTTS(text, rate) {
    return new Promise((resolve, reject) => {
        let url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=en-GB&client=tw-ob`
        let audio = new Audio(url)
        currentGoogleAudio = audio

        // Một số trình duyệt reset playbackRate về 1 khi audio vừa load xong,
        // nên phải gán lại tốc độ ở nhiều thời điểm để chắc chắn nó không bị mất.
        let applyRate = () => {
            audio.playbackRate = rate
            audio.preservesPitch = true
            audio.mozPreservesPitch = true
            audio.webkitPreservesPitch = true
        }

        applyRate()
        audio.addEventListener('loadedmetadata', applyRate)
        audio.addEventListener('canplay', applyRate)

        audio.addEventListener('ended', resolve)
        audio.addEventListener('error', () =>
            reject(new Error('Google TTS unavailable'))
        )

        audio.play().then(applyRate).catch(reject)
    })
}

function playAudio() {
    if (!current) return

    if (currentGoogleAudio) {
        currentGoogleAudio.pause()
        currentGoogleAudio = null
    }
    if ('speechSynthesis' in window) speechSynthesis.cancel()

    let text = mode.value === 'vocabulary' ? current.word : current.sentence
    let rate = selectedRate

    // Google TTS không cho chọn giới tính giọng (chỉ có 1 giọng cố định cho mỗi
    // ngôn ngữ), nên để đảm bảo đúng giọng NỮ Anh-Mỹ như đã chọn, ưu tiên dùng
    // Web Speech API trước. Chỉ khi máy hoàn toàn không có giọng tiếng Anh nào
    // (rất hiếm) mới thử qua Google TTS như phương án cuối.
    let hasEnglishVoice = voices.some((v) => v.lang.startsWith('en'))

    if (hasEnglishVoice) {
        playWordViaWebSpeech(text, rate)
    } else {
        playWordViaGoogleTTS(text, rate).catch((err) => {
            console.log('Falling back to Web Speech API:', err.message)
            playWordViaWebSpeech(text, rate)
        })
    }
}

/* ================= Stats ================= */
function updateStats() {
    document.getElementById('streak').innerText = streak
    document.getElementById('score').innerText = score

    let total = correct + wrong
    let accuracy = total > 0 ? Math.round((correct / total) * 100) : 0
    document.getElementById('accuracy').innerText = accuracy + '%'
}

/* ================= Review / History ================= */
function loadHistory() {
    try {
        let raw = localStorage.getItem(HISTORY_KEY)
        history = raw ? JSON.parse(raw) : []
    } catch (e) {
        history = []
    }
}

function saveHistory() {
    try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
    } catch (e) {
        console.log('Could not save history', e)
    }
}

function addHistoryEntry(entry) {
    entry.time = Date.now()
    history.unshift(entry)
    if (history.length > HISTORY_LIMIT) history.length = HISTORY_LIMIT
    saveHistory()
    renderReview()
}

function formatTime(ts) {
    let d = new Date(ts)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function escapeHtml(str) {
    let div = document.createElement('div')
    div.textContent = str
    return div.innerHTML
}

function renderReview() {
    let list = document.getElementById('reviewList')
    let filtered = history.filter((item) => {
        if (reviewFilter === 'correct') return item.isCorrect
        if (reviewFilter === 'wrong') return !item.isCorrect
        return true
    })

    if (filtered.length === 0) {
        list.innerHTML = `<p class="review__empty">${
            history.length === 0
                ? 'Your answered questions will show up here.'
                : 'Nothing here yet.'
        }</p>`
        return
    }

    list.innerHTML = filtered
        .map((item) => {
            let icon = item.isCorrect ? '✅' : '❌'
            let cls = item.isCorrect ? '' : ' is-wrong'
            let answerLine = item.isCorrect
                ? escapeHtml(item.userAnswer)
                : `<span class="wrong-text">${escapeHtml(item.userAnswer || '(no answer)')}</span> → ${escapeHtml(item.correctAnswer)}`

            return `
      <div class="review-item${cls}">
        <span class="review-item__icon">${icon}</span>
        <div class="review-item__body">
          <div class="review-item__word">${escapeHtml(item.correctAnswer)}</div>
          <div class="review-item__answer">${answerLine}</div>
          <div class="review-item__meta">
            <span>${escapeHtml(item.modeLabel)}</span>
            <span>·</span>
            <span>${escapeHtml(item.topic)}</span>
            <span>·</span>
            <span>${formatTime(item.time)}</span>
          </div>
        </div>
      </div>
    `
        })
        .join('')
}

document.querySelectorAll('.review-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
        reviewFilter = btn.dataset.filter
        document.querySelectorAll('.review-tab').forEach((b) => {
            b.classList.toggle('is-active', b === btn)
            b.setAttribute('aria-selected', String(b === btn))
        })
        renderReview()
    })
})

document.getElementById('clearHistoryBtn').addEventListener('click', () => {
    if (history.length === 0) return
    if (!confirm('Clear all review history?')) return
    history = []
    saveHistory()
    renderReview()
})

/* ================= Event listeners ================= */
topic.addEventListener('change', loadData)

document.getElementById('randomBtn').addEventListener('click', changeQuestion)
document
    .getElementById('randomTopicBtn')
    .addEventListener('click', loadRandomTopic)
document
    .getElementById('randomTopicBtnBig')
    .addEventListener('click', loadRandomTopic)
document.getElementById('listenBtn').addEventListener('click', playAudio)
document.getElementById('checkBtn').addEventListener('click', checkAnswer)
document.getElementById('nextBtn').addEventListener('click', nextQuestion)

document.querySelectorAll('.speed-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
        setSelectedRate(parseFloat(btn.dataset.rate))
    })
})

document.getElementById('answer').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        checkAnswer()
    }
})

/* ================= Init ================= */
loadHistory()
renderReview()
setSelectedRate(1)
setMode('vocabulary')
