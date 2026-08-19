let data = []
let current = null
let lastIndex = -1

let correct = 0
let wrong = 0
let streak = 0
let score = 0
let attempts = 3
let answered = false
let answeredCount = 0

let voices = []
let selectedRate = 1

let history = []
let reviewFilter = 'all'

const HISTORY_KEY_PREFIX = 'ipaMasterHistory_'
function getHistoryKey() {
    return HISTORY_KEY_PREFIX + (nickname || 'guest')
}
const HISTORY_LIMIT = 200

const mode = document.getElementById('mode')
const topic = document.getElementById('topic')
const currentTopic = document.getElementById('currentTopic')
const modeSwitch = document.querySelector('.mode-switch')
const modeTabs = document.querySelectorAll('.mode-tab')

const topics = {
    vocabulary: [
        { value: 'random-all', text: '🎲 Random (Tất cả chủ đề)' },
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
        { value: 'random-all', text: '🎲 Random (Tất cả chủ đề)' },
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
async function fetchTopicFile(modeVal, topicVal) {
    let path =
        modeVal === 'vocabulary'
            ? `../data/vocabulary/${topicVal}.json`
            : `../data/sentences/${topicVal}.json`
    let res = await fetch(path)
    if (!res.ok) throw new Error(path)
    return res.json()
}

async function loadData() {
    clearQuestion()
    let selected = topic.value

    try {
        let topicLabel = topic.options[topic.selectedIndex].text

        if (selected === 'random-all') {
            let realTopics = topics[mode.value].filter(
                (t) => t.value !== 'random-all'
            )
            let allSets = await Promise.all(
                realTopics.map((t) => fetchTopicFile(mode.value, t.value))
            )
            data = allSets.flat()
        } else {
            data = await fetchTopicFile(mode.value, selected)
        }

        currentTopic.innerText = topicLabel
        document.getElementById('currentTopicBig').innerText = topicLabel
        startSession()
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
    let list = topics[mode.value].filter((t) => t.value !== 'random-all')
    let randomTopic = list[Math.floor(Math.random() * list.length)]
    topic.value = randomTopic.value
    await loadData()
}

/* ================= Session (shuffle-bag: no repeats until the whole pool is used) ================= */
const SESSION_SIZE = 20

let sessionQuestions = []
let sessionIndex = 0
let sessionStatus = [] // 'correct' | 'wrong' | null (chưa làm)
let sessionCorrectCount = 0
let sessionPoints = 0
let sessionStartTime = null

function shuffleArray(arr) {
    let copy = [...arr]
    for (let i = copy.length - 1; i > 0; i--) {
        let j = Math.floor(Math.random() * (i + 1))
        ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    return copy
}

function startSession() {
    if (data.length === 0) return

    let shuffled = shuffleArray(data)
    let size = Math.min(SESSION_SIZE, shuffled.length)
    sessionQuestions = shuffled.slice(0, size)
    sessionIndex = 0
    sessionStatus = new Array(size).fill(null)
    sessionCorrectCount = 0
    sessionPoints = 0
    sessionStartTime = Date.now()

    document.getElementById('sessionCompleteView').classList.add('is-hidden')
    document.getElementById('practiceMainCard').classList.remove('is-hidden')
    document.getElementById('sessionProgressWrap').classList.remove('is-hidden')

    renderSessionDots()
    nextQuestion()
}

function renderSessionDots() {
    let el = document.getElementById('sessionDots')
    el.innerHTML = sessionQuestions
        .map((q, i) => {
            let cls =
                sessionStatus[i] === 'correct'
                    ? 'is-correct'
                    : sessionStatus[i] === 'wrong'
                      ? 'is-wrong'
                      : i === sessionIndex
                        ? 'is-current'
                        : ''
            let content =
                sessionStatus[i] === 'correct'
                    ? '✓'
                    : sessionStatus[i] === 'wrong'
                      ? '✕'
                      : i + 1
            return `<span class="session-dot ${cls}">${content}</span>`
        })
        .join('')

    let currentDot = el.querySelector('.is-current')
    if (currentDot)
        currentDot.scrollIntoView({ inline: 'center', block: 'nearest' })
}

function updateSessionProgress() {
    let total = sessionQuestions.length
    let pct = total > 0 ? Math.round((sessionIndex / total) * 100) : 0
    document.getElementById('sessionProgressLabel').innerText =
        `Câu hỏi ${Math.min(sessionIndex + 1, total)} / ${total}`
    document.getElementById('sessionProgressPercent').innerText = pct + '%'
    document.getElementById('sessionProgressFill').style.width = pct + '%'
    renderSessionDots()
}

/* ================= Question flow ================= */
function nextQuestion() {
    if (sessionIndex >= sessionQuestions.length) {
        finishSession()
        return
    }

    current = sessionQuestions[sessionIndex]
    answered = false
    attempts = 3

    updateAttemptDots()
    updateSessionProgress()
    document.getElementById('answer').value = ''
    document.getElementById('nextBtn').disabled = true

    let result = document.getElementById('result')
    result.className = 'result'
    result.innerHTML = ''

    document.getElementById('wordAnswer').innerHTML = ''
    document.getElementById('meaning').innerHTML = ''
    document.getElementById('structure').innerHTML = ''
    document.getElementById('example').innerHTML = ''
    document.getElementById('hintBtn').classList.add('is-hidden')
    document.getElementById('hintReveal').innerText = ''
    document.getElementById('ipa').innerText = current.ipa || '/.../'
    document.getElementById('answer').focus({ preventScroll: true })
}

function skipQuestion() {
    if (!current || answered) return
    answered = true
    sessionStatus[sessionIndex] = 'wrong'
    sessionIndex++
    nextQuestion()
}

function finishSession() {
    let total = sessionQuestions.length
    let accuracy =
        total > 0 ? Math.round((sessionCorrectCount / total) * 100) : 0
    let elapsedSec = sessionStartTime
        ? Math.round((Date.now() - sessionStartTime) / 1000)
        : 0
    let m = Math.floor(elapsedSec / 60)
        .toString()
        .padStart(2, '0')
    let s = (elapsedSec % 60).toString().padStart(2, '0')

    renderSessionDots()
    document.getElementById('practiceMainCard').classList.add('is-hidden')
    document.getElementById('sessionProgressWrap').classList.add('is-hidden')
    document.getElementById('sessionCompleteView').classList.remove('is-hidden')

    document.getElementById('sessionCompleteRing').innerText =
        `${sessionCorrectCount}/${total}`
    document.getElementById('sessionCompleteAccuracy').innerText =
        accuracy + '%'
    document.getElementById('sessionCompleteTime').innerText = `${m}:${s}`
    document.getElementById('sessionCompleteStreak').innerText = streak
    document.getElementById('sessionCompletePoints').innerText =
        '+' + sessionPoints

    let title = document.getElementById('sessionCompleteTitle')
    if (accuracy >= 90) title.innerText = 'Hoàn thành xuất sắc! 🎉'
    else if (accuracy >= 70) title.innerText = 'Làm tốt lắm! 👏'
    else title.innerText = 'Đã xong phiên luyện tập!'
}

function changeQuestion() {
    startSession()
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
function playRoast(attemptsLeft, correctWord) {
    if (!('speechSynthesis' in window)) return

    speechSynthesis.cancel()

    let viVoice = getFemaleVietnameseVoice()
    let viRate = 1.15

    if (attemptsLeft === 2) {
        speakText('Ê nha gà gớm làm cho đàng hoàng dùm cái đi', {
            lang: 'vi-VN',
            voice: viVoice,
            rate: viRate,
        })
        return
    }

    if (attemptsLeft === 1) {
        speakText('Não của bạn đang ngủ đông rồi hả, hãy tập trung đi', {
            lang: 'vi-VN',
            voice: viVoice,
            rate: viRate,
        })
        return
    }

    speakText('Quá trời là gà đi, đáp án phải là:', {
        lang: 'vi-VN',
        voice: viVoice,
        rate: viRate,
    })

    let enVoice = getFemaleUKVoice()

    speakText(correctWord, { lang: 'en-GB', voice: enVoice })

    if (mode.value === 'vocabulary') {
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

/* ================= Check answer (solo practice) ================= */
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
        answeredCount++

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

        sessionStatus[sessionIndex] = 'correct'
        sessionCorrectCount++
        sessionPoints += point

        addToGlobalLeaderboard(point, true)

        addHistoryEntry({
            isCorrect: true,
            prompt: current.ipa || '',
            correctAnswer: correctRaw,
            userAnswer: rawUser,
            topic: currentTopic.innerText,
            modeLabel: mode.value === 'vocabulary' ? 'Vocabulary' : 'Sentence',
        })

        sessionIndex++
        setTimeout(nextQuestion, 900)
    } else {
        attempts--
        markDotLost()

        if (attempts > 0) {
            result.className = 'result is-wrong'
            result.innerHTML = `❌ Try again · ${attempts} left`
            playRoast(attempts, correctRaw)

            if (attempts === 1) {
                document.getElementById('hintBtn').classList.remove('is-hidden')
            }
        } else {
            answered = true
            wrong++
            streak = 0
            answeredCount++

            result.className = 'result is-wrong'
            result.innerHTML = `❌ Answer: <b>${correctRaw}</b>`
            showInfo()
            playRoast(attempts, correctRaw)
            addToGlobalLeaderboard(0, false)

            sessionStatus[sessionIndex] = 'wrong'

            addHistoryEntry({
                isCorrect: false,
                prompt: current.ipa || '',
                correctAnswer: correctRaw,
                userAnswer: rawUser,
                topic: currentTopic.innerText,
                modeLabel:
                    mode.value === 'vocabulary' ? 'Vocabulary' : 'Sentence',
            })

            sessionIndex++
            setTimeout(nextQuestion, 2200)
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

    document.querySelectorAll('.speed-btn[data-rate]').forEach((btn) => {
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

    document.getElementById('userPanelAnswered').innerText = answeredCount
    document.getElementById('userPanelScore').innerText = score
}

/* ================= Review / History (solo practice) ================= */
function loadHistory() {
    try {
        let raw = localStorage.getItem(getHistoryKey())
        history = raw ? JSON.parse(raw) : []
    } catch (e) {
        history = []
    }
}

function saveHistory() {
    try {
        localStorage.setItem(getHistoryKey(), JSON.stringify(history))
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
          <div class="review-item__word-row">
            <span class="review-item__word">${escapeHtml(item.correctAnswer)}</span>
            ${item.prompt ? `<span class="review-item__ipa">${escapeHtml(item.prompt)}</span>` : ''}
          </div>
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

/* ================= Solo practice event listeners ================= */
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
document.getElementById('hintBtn').addEventListener('click', () => {
    if (!current) return
    let correctRaw =
        mode.value === 'vocabulary' ? current.word : current.sentence
    document.getElementById('hintReveal').innerText = `👀 ${correctRaw}`
})
document.getElementById('nextBtn').addEventListener('click', skipQuestion)
document
    .getElementById('practiceAgainBtn')
    .addEventListener('click', startSession)
document
    .getElementById('newQuestionSetBtn')
    .addEventListener('click', startSession)
document.getElementById('reviewWrongBtn').addEventListener('click', () => {
    // Chỉ cuộn tới khu vực Review, KHÔNG hiện lại card câu hỏi cũ
    // (đây là nguyên nhân gây hiện tượng "lùi về câu 19" trước đây)
    reviewFilter = 'wrong'
    document.querySelectorAll('.review-tab').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.filter === 'wrong')
        b.setAttribute('aria-selected', String(b.dataset.filter === 'wrong'))
    })
    renderReview()
    document
        .querySelector('.review')
        .scrollIntoView({ behavior: 'smooth', block: 'start' })
})

document.querySelectorAll('.speed-btn[data-rate]').forEach((btn) => {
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

/* ============================================================
   NICKNAME (identity dùng cho leaderboard & phòng quiz)
   ============================================================ */
const NICKNAME_KEY = 'ipaMasterNickname'
let nickname = localStorage.getItem(NICKNAME_KEY) || null

function showNicknameGate() {
    let lastNickname = localStorage.getItem(NICKNAME_KEY)
    let box = document.getElementById('returningUserBox')

    if (lastNickname) {
        document.getElementById('oldNicknameLabel').innerText = lastNickname
        box.classList.remove('is-hidden')
    } else {
        box.classList.add('is-hidden')
    }

    document.getElementById('nicknameGate').classList.remove('is-hidden')
    document.getElementById('nicknameInput').focus()
}

function hideNicknameGate() {
    document.getElementById('nicknameGate').classList.add('is-hidden')
}

function applyNickname() {
    document.getElementById('userPanelNickname').innerText = nickname
}

async function activateNickname(name) {
    nickname = name
    localStorage.setItem(NICKNAME_KEY, nickname)
    hideNicknameGate()
    applyNickname()
    loadHistory()
    renderReview()
    await restoreCumulativeStats()
    ensureGlobalLeaderboardEntry()
    enforceLeaderboardCap()
    startOnlinePresence()
}

function submitNickname() {
    let val = document.getElementById('nicknameInput').value.trim()
    let errorEl = document.getElementById('nicknameError')

    if (val.length < 2) {
        errorEl.innerText = 'Biệt danh cần ít nhất 2 ký tự.'
        return
    }
    if (val.length > 20) {
        errorEl.innerText = 'Biệt danh tối đa 20 ký tự.'
        return
    }

    errorEl.innerText = ''
    activateNickname(val)
}

document
    .getElementById('nicknameSubmitBtn')
    .addEventListener('click', submitNickname)

document.getElementById('nicknameInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submitNickname()
})

document.getElementById('continueAsOldBtn').addEventListener('click', () => {
    let lastNickname = localStorage.getItem(NICKNAME_KEY)
    if (lastNickname) activateNickname(lastNickname)
})

document.getElementById('changeNicknameBtn').addEventListener('click', () => {
    document.getElementById('nicknameInput').value = ''
    showNicknameGate()
})

/* ============================================================
   GLOBAL LEADERBOARD (Firestore — điểm cộng dồn, không xóa)
   ============================================================ */
function ensureGlobalLeaderboardEntry() {
    if (!nickname || typeof db === 'undefined') return
    db.collection('globalLeaderboard')
        .doc(nickname)
        .set(
            {
                nickname,
                score: firebase.firestore.FieldValue.increment(0),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
            },
            { merge: true }
        )
        .catch((err) =>
            console.log('Firestore error (leaderboard init):', err.message)
        )
}

function addToGlobalLeaderboard(points, isCorrect) {
    if (!nickname || typeof db === 'undefined') return

    let updates = {
        nickname,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    }
    if (points) updates.score = firebase.firestore.FieldValue.increment(points)
    if (isCorrect === true) {
        updates.correctCount = firebase.firestore.FieldValue.increment(1)
    } else if (isCorrect === false) {
        updates.wrongCount = firebase.firestore.FieldValue.increment(1)
    }

    db.collection('globalLeaderboard')
        .doc(nickname)
        .set(updates, { merge: true })
        .catch((err) =>
            console.log('Firestore error (leaderboard update):', err.message)
        )
}

async function restoreCumulativeStats() {
    score = 0
    correct = 0
    wrong = 0
    streak = 0
    answeredCount = 0

    if (!nickname || typeof db === 'undefined') {
        updateStats()
        return
    }

    try {
        let doc = await db.collection('globalLeaderboard').doc(nickname).get()
        if (doc.exists) {
            let d = doc.data()
            score = d.score || 0
            correct = d.correctCount || 0
            wrong = d.wrongCount || 0
            answeredCount = correct + wrong
        }
    } catch (err) {
        console.log('Firestore error (restore stats):', err.message)
    }

    updateStats()
}

function renderLeaderboardList(containerId, entries) {
    let el = document.getElementById(containerId)
    if (!entries.length) {
        el.innerHTML =
            '<p class="lb-empty">Chưa có ai ghi điểm — trả lời đúng để lên bảng!</p>'
        return
    }
    const medals = ['🥇', '🥈', '🥉']
    el.innerHTML = entries
        .map((e, i) => {
            let rankClass = i < 3 ? ` is-rank-${i + 1}` : ''
            let medal = medals[i] || ''
            return `
      <div class="lb-item${rankClass}">
        <span class="lb-item__rank">${i + 1}</span>
        ${medal ? `<span class="lb-item__medal">${medal}</span>` : ''}
        <div class="lb-item__body">
          <div class="lb-item__name">${escapeHtml(e.nickname || '')}</div>
        </div>
        <span class="lb-item__score">${e.score || 0}</span>
      </div>
    `
        })
        .join('')
}

function listenGlobalLeaderboard() {
    if (typeof db === 'undefined') return
    db.collection('globalLeaderboard')
        .orderBy('score', 'desc')
        .limit(10)
        .onSnapshot(
            (snap) => {
                let entries = []
                snap.forEach((doc) => entries.push(doc.data()))
                renderLeaderboardList('globalLeaderboardList', entries)
            },
            (err) =>
                console.log(
                    'Firestore error (leaderboard listen):',
                    err.message
                )
        )
}

/* ============================================================
   QUIZ ROOMS — tạo phòng / tham gia phòng (Firestore)
   ============================================================ */
let currentRoomCode = null
let isHost = false
let roomUnsub = null
let playersUnsub = null

function generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    let code = 'IPA'
    for (let i = 0; i < 3; i++) {
        code += chars[Math.floor(Math.random() * chars.length)]
    }
    return code
}

function openLobby() {
    if (!nickname) {
        showNicknameGate()
        return
    }
    document.getElementById('practiceView').classList.add('is-hidden')
    document.getElementById('lobbyView').classList.remove('is-hidden')
}

function closeLobby() {
    document.getElementById('lobbyView').classList.add('is-hidden')
    document.getElementById('practiceView').classList.remove('is-hidden')
}

document
    .getElementById('openCreateQuizBtn')
    .addEventListener('click', openLobby)

document
    .getElementById('questionCountSlider')
    .addEventListener('input', (e) => {
        document.getElementById('questionCountLabel').innerText = e.target.value
    })
document.getElementById('timeLimitSlider').addEventListener('input', (e) => {
    document.getElementById('timeLimitLabel').innerText = e.target.value
})

/* --- Chọn Mode/Topic riêng cho form tạo phòng, độc lập với practice view --- */
const lobbyModeSelect = document.getElementById('lobbyModeSelect')
const lobbyTopicSelect = document.getElementById('lobbyTopicSelect')

function updateLobbyTopics() {
    lobbyTopicSelect.innerHTML = ''
    topics[lobbyModeSelect.value].forEach((item) => {
        let option = document.createElement('option')
        option.value = item.value
        option.textContent = item.text
        lobbyTopicSelect.appendChild(option)
    })
}

lobbyModeSelect.addEventListener('change', updateLobbyTopics)
updateLobbyTopics()

async function fetchQuestionsFor(modeVal, topicVal) {
    let path =
        modeVal === 'vocabulary'
            ? `../data/vocabulary/${topicVal}.json`
            : `../data/sentences/${topicVal}.json`
    let res = await fetch(path)
    if (!res.ok)
        throw new Error('Không tải được dữ liệu câu hỏi cho chủ đề này.')
    return res.json()
}

async function createRoom() {
    if (!nickname) {
        showNicknameGate()
        return
    }
    if (typeof db === 'undefined') {
        alert(
            'Chưa kết nối được Firebase — kiểm tra lại file js/firebase-config.js.'
        )
        return
    }

    let roomName =
        document.getElementById('roomNameInput').value.trim() ||
        'Phòng luyện tập'
    let roomMode = lobbyModeSelect.value
    let roomTopic = lobbyTopicSelect.value
    let questionCount = parseInt(
        document.getElementById('questionCountSlider').value,
        10
    )
    let timeLimit = parseInt(
        document.getElementById('timeLimitSlider').value,
        10
    )
    let code = generateRoomCode()

    let createBtn = document.getElementById('createRoomBtn')
    createBtn.disabled = true
    createBtn.innerText = 'Đang tạo phòng…'

    try {
        let roomData = await fetchQuestionsFor(roomMode, roomTopic)
        if (!roomData || roomData.length === 0) {
            throw new Error('Chủ đề này chưa có dữ liệu câu hỏi.')
        }

        let shuffled = [...roomData].sort(() => Math.random() - 0.5)
        let questionSet = shuffled.slice(
            0,
            Math.min(questionCount, shuffled.length)
        )

        await db.collection('rooms').doc(code).set({
            name: roomName,
            mode: roomMode,
            topic: roomTopic,
            questionCount: questionSet.length,
            timeLimitMinutes: timeLimit,
            questions: questionSet,
            hostNickname: nickname,
            status: 'waiting',
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            startedAt: null,
        })

        await db
            .collection('rooms')
            .doc(code)
            .collection('players')
            .doc(nickname)
            .set({
                nickname,
                isHost: true,
                score: 0,
                correct: 0,
                wrong: 0,
                currentIndex: 0,
                joinedAt: firebase.firestore.FieldValue.serverTimestamp(),
            })

        console.log('[Create Room] Đã tạo phòng thành công với mã:', code)
        enterRoomLobby(code, true)
    } catch (err) {
        alert('Không tạo được phòng: ' + err.message)
    } finally {
        createBtn.disabled = false
        createBtn.innerText = 'Tạo phòng & Vào sảnh 🚀'
    }
}

async function joinRoom() {
    if (!nickname) {
        showNicknameGate()
        return
    }
    if (typeof db === 'undefined') {
        alert(
            'Chưa kết nối được Firebase — kiểm tra lại file js/firebase-config.js.'
        )
        return
    }

    let code = document
        .getElementById('joinRoomCodeInput')
        .value.trim()
        .toUpperCase()
        .replace(/^#/, '') // phòng trường hợp copy dính dấu # phía trước
        .replace(/\s+/g, '') // phòng trường hợp dính khoảng trắng ở giữa
    if (!code) return

    console.log('[Join Room] Đang tìm phòng với mã:', code)

    try {
        let roomDoc = await db.collection('rooms').doc(code).get()
        console.log('[Join Room] Kết quả tồn tại:', roomDoc.exists)

        if (!roomDoc.exists) {
            alert(
                `Không tìm thấy phòng với mã "${code}". Kiểm tra lại mã (phân biệt hoa/thường không quan trọng, nhưng cần đúng từng ký tự).`
            )
            return
        }
        if (roomDoc.data().status !== 'waiting') {
            alert('Phòng này đã bắt đầu hoặc đã kết thúc.')
            return
        }

        await db
            .collection('rooms')
            .doc(code)
            .collection('players')
            .doc(nickname)
            .set(
                {
                    nickname,
                    isHost: false,
                    score: 0,
                    correct: 0,
                    wrong: 0,
                    currentIndex: 0,
                    joinedAt: firebase.firestore.FieldValue.serverTimestamp(),
                },
                { merge: true }
            )

        enterRoomLobby(code, false)
    } catch (err) {
        alert('Không tham gia được phòng: ' + err.message)
    }
}

document.getElementById('createRoomBtn').addEventListener('click', createRoom)

document.getElementById('copyRoomCodeBtn').addEventListener('click', () => {
    let code = document.getElementById('lobbyRoomCode').innerText
    if (!code) return
    navigator.clipboard
        .writeText(code)
        .then(() => {
            let btn = document.getElementById('copyRoomCodeBtn')
            btn.classList.add('is-copied')
            btn.innerText = '✓'
            setTimeout(() => {
                btn.classList.remove('is-copied')
                btn.innerText = '📋'
            }, 1500)
        })
        .catch(() => {
            alert('Không copy được, mã phòng là: ' + code)
        })
})
document.getElementById('joinRoomBtn').addEventListener('click', joinRoom)

function enterRoomLobby(code, hostFlag) {
    currentRoomCode = code
    isHost = hostFlag

    document.getElementById('lobbyEmptyState').classList.add('is-hidden')
    document.getElementById('lobbyRoomInfo').classList.remove('is-hidden')
    document.getElementById('lobbyRoomCode').innerText = code

    roomUnsub = db
        .collection('rooms')
        .doc(code)
        .onSnapshot((doc) => {
            if (!doc.exists) {
                if (
                    document
                        .getElementById('battleView')
                        .classList.contains('is-hidden')
                ) {
                    alert('Phòng đã bị đóng.')
                    resetLobbyToEmpty()
                }
                return
            }
            let room = doc.data()
            if (room.status === 'active') {
                enterBattle(code, room)
            }
        })

    playersUnsub = db
        .collection('rooms')
        .doc(code)
        .collection('players')
        .onSnapshot((snap) => {
            let players = []
            snap.forEach((d) => players.push(d.data()))
            renderLobbyMembers(players)
        })

    document
        .getElementById('startBattleBtn')
        .classList.toggle('is-hidden', !hostFlag)
    document
        .getElementById('lobbyWaitingHost')
        .classList.toggle('is-hidden', hostFlag)
}

function renderLobbyMembers(players) {
    document.getElementById('lobbyMemberCount').innerText = players.length
    document.getElementById('lobbyMemberList').innerHTML = players
        .map(
            (p) => `
    <div class="lobby-member">
      <span>${p.isHost ? '👑 ' : '👤 '}${escapeHtml(p.nickname)}</span>
      ${p.isHost ? '<span class="lobby-member__host">Host</span>' : '<span class="lobby-member__ready">Sẵn sàng</span>'}
    </div>
  `
        )
        .join('')
}

document
    .getElementById('startBattleBtn')
    .addEventListener('click', async () => {
        if (!currentRoomCode || !isHost) return
        await db
            .collection('rooms')
            .doc(currentRoomCode)
            .update({
                status: 'active',
                startedAt: firebase.firestore.FieldValue.serverTimestamp(),
            })
            .catch((err) => alert('Không bắt đầu được: ' + err.message))
    })

function leaveRoomListeners() {
    if (roomUnsub) roomUnsub()
    if (playersUnsub) playersUnsub()
    roomUnsub = null
    playersUnsub = null
}

async function deleteRoom(code) {
    try {
        let playersSnap = await db
            .collection('rooms')
            .doc(code)
            .collection('players')
            .get()
        let batch = db.batch()
        playersSnap.forEach((d) => batch.delete(d.ref))
        batch.delete(db.collection('rooms').doc(code))
        await batch.commit()
    } catch (err) {
        console.log('Error deleting room:', err.message)
    }
}

function resetLobbyToEmpty() {
    leaveRoomListeners()
    currentRoomCode = null
    isHost = false
    document.getElementById('lobbyRoomInfo').classList.add('is-hidden')
    document.getElementById('lobbyEmptyState').classList.remove('is-hidden')
}

async function leaveLobbyIfInRoom() {
    if (currentRoomCode && nickname) {
        await db
            .collection('rooms')
            .doc(currentRoomCode)
            .collection('players')
            .doc(nickname)
            .delete()
            .catch(() => {})
        if (isHost) await deleteRoom(currentRoomCode)
    }
    resetLobbyToEmpty()
}

document.getElementById('leaveLobbyBtn').addEventListener('click', async () => {
    await leaveLobbyIfInRoom()
})

document.getElementById('closeLobbyBtn').addEventListener('click', async () => {
    await leaveLobbyIfInRoom()
    closeLobby()
})

/* ============================================================
   LIVE BATTLE — mỗi người tự làm theo tốc độ riêng,
   bảng xếp hạng trong phòng cập nhật real-time
   ============================================================ */
let battleRoomCode = null
let battleMode = 'vocabulary'
let battleQuestions = []
let battleIndex = 0
let battleAttempts = 3
let battleCorrect = 0
let battleWrong = 0
let battleStreak = 0
let battleAnswered = false
let battleTimerInterval = null
let battleHistory = []
let battleLeaderboardUnsub = null
let battleSelectedRate = 1
let battleCurrent = null

function enterBattle(code, room) {
    if (battleRoomCode === code) return
    battleRoomCode = code

    leaveRoomListeners()

    document.getElementById('lobbyView').classList.add('is-hidden')
    document.getElementById('battleView').classList.remove('is-hidden')
    document.querySelector('.battle-columns').classList.remove('is-hidden')
    document.getElementById('battleReviewSection').classList.add('is-hidden')

    document.getElementById('battleRoomName').innerText = room.name
    document.getElementById('battleRoomCode').innerText = code

    battleMode = room.mode || 'vocabulary'
    battleQuestions = room.questions || []
    battleIndex = 0
    battleCorrect = 0
    battleWrong = 0
    battleStreak = 0
    battleHistory = []

    startBattleTimer(room.timeLimitMinutes * 60)
    listenBattleLeaderboard(code)
    nextBattleQuestion()

    roomUnsub = db
        .collection('rooms')
        .doc(code)
        .onSnapshot((doc) => {
            if (!doc.exists) {
                alert('Phòng đã kết thúc.')
                leaveBattle(false)
            }
        })
}

function startBattleTimer(totalSeconds) {
    clearInterval(battleTimerInterval)
    let endAt = Date.now() + totalSeconds * 1000

    function tick() {
        let remaining = Math.max(0, Math.round((endAt - Date.now()) / 1000))
        let m = Math.floor(remaining / 60)
            .toString()
            .padStart(2, '0')
        let s = (remaining % 60).toString().padStart(2, '0')
        document.getElementById('battleTimer').innerText = `${m}:${s}`

        if (remaining <= 0) {
            clearInterval(battleTimerInterval)
            finishBattle()
        }
    }
    tick()
    battleTimerInterval = setInterval(tick, 1000)
}

function nextBattleQuestion() {
    if (battleIndex >= battleQuestions.length) {
        finishBattle()
        return
    }

    battleCurrent = battleQuestions[battleIndex]
    battleAnswered = false
    battleAttempts = 3

    document.getElementById('battleQuestionTitle').innerText =
        battleMode === 'vocabulary'
            ? '🔤 Write the word'
            : '📝 Write the sentence'
    document.getElementById('battleIpa').innerText =
        battleCurrent.ipa || '/.../'
    document.getElementById('battleAnswer').value = ''
    document.getElementById('battleResult').innerHTML = ''
    document.getElementById('battleResult').className = 'result'

    updateBattleAttemptDots()
    updateBattleProgress()
    document.getElementById('battleAnswer').focus({ preventScroll: true })
}

function updateBattleAttemptDots() {
    let dots = document.querySelectorAll('#battleAttemptDots .dot')
    dots.forEach((dot, i) => {
        dot.classList.remove('is-filled', 'is-lost')
        if (i < battleAttempts) dot.classList.add('is-filled')
    })
}

function updateBattleProgress() {
    document.getElementById('battleProgress').innerText =
        `${battleIndex}/${battleQuestions.length}`
    let pct = battleQuestions.length
        ? Math.round((battleIndex / battleQuestions.length) * 100)
        : 0
    document.getElementById('battleProgressBar').style.width = pct + '%'

    let total = battleCorrect + battleWrong
    let acc = total > 0 ? Math.round((battleCorrect / total) * 100) : 0
    document.getElementById('battleAccuracy').innerText = acc + '% Chính xác'
    document.getElementById('battleStreak').innerText = battleStreak
}

function checkBattleAnswer() {
    if (battleAnswered || !battleCurrent) return

    let rawUser = document.getElementById('battleAnswer').value
    let user = normalize(rawUser)
    let correctRaw =
        battleMode === 'vocabulary'
            ? battleCurrent.word
            : battleCurrent.sentence
    let answerNorm = normalize(correctRaw)

    let resultEl = document.getElementById('battleResult')

    if (user === answerNorm) {
        battleAnswered = true
        battleCorrect++
        battleStreak++

        let point = battleAttempts === 3 ? 100 : battleAttempts === 2 ? 70 : 40
        if (battleStreak % 5 === 0) point += 50

        resultEl.className = 'result is-correct'
        resultEl.innerHTML = `✅ Correct! +${point} pts`

        battleHistory.push({
            isCorrect: true,
            correctAnswer: correctRaw,
            userAnswer: rawUser,
        })

        db.collection('rooms')
            .doc(battleRoomCode)
            .collection('players')
            .doc(nickname)
            .update({
                score: firebase.firestore.FieldValue.increment(point),
                correct: firebase.firestore.FieldValue.increment(1),
                currentIndex: battleIndex + 1,
            })
            .catch((err) => console.log(err.message))

        addToGlobalLeaderboard(point, true)

        battleIndex++
        updateBattleProgress()
        setTimeout(nextBattleQuestion, 900)
    } else {
        battleAttempts--
        updateBattleAttemptDots()

        if (battleAttempts > 0) {
            resultEl.className = 'result is-wrong'
            resultEl.innerHTML = `❌ Try again · ${battleAttempts} left`
        } else {
            battleAnswered = true
            battleWrong++
            battleStreak = 0

            resultEl.className = 'result is-wrong'
            resultEl.innerHTML = `❌ Answer: <b>${correctRaw}</b>`

            battleHistory.push({
                isCorrect: false,
                correctAnswer: correctRaw,
                userAnswer: rawUser,
            })

            db.collection('rooms')
                .doc(battleRoomCode)
                .collection('players')
                .doc(nickname)
                .update({
                    wrong: firebase.firestore.FieldValue.increment(1),
                    currentIndex: battleIndex + 1,
                })
                .catch((err) => console.log(err.message))

            addToGlobalLeaderboard(0, false)

            battleIndex++
            updateBattleProgress()
            setTimeout(nextBattleQuestion, 1300)
        }
    }
}

function listenBattleLeaderboard(code) {
    if (battleLeaderboardUnsub) battleLeaderboardUnsub()
    battleLeaderboardUnsub = db
        .collection('rooms')
        .doc(code)
        .collection('players')
        .onSnapshot((snap) => {
            let players = []
            snap.forEach((d) => players.push(d.data()))
            players.sort((a, b) => (b.score || 0) - (a.score || 0))
            renderBattleLeaderboard(players)
        })
}

function renderBattleLeaderboard(players) {
    const medals = ['🥇', '🥈', '🥉']
    document.getElementById('battleLeaderboardList').innerHTML = players
        .map((p, i) => {
            let rankClass = i < 3 ? ` is-rank-${i + 1}` : ''
            return `
      <div class="lb-item${rankClass}">
        <span class="lb-item__rank">${i + 1}</span>
        ${medals[i] ? `<span class="lb-item__medal">${medals[i]}</span>` : ''}
        <div class="lb-item__body">
          <div class="lb-item__name">${escapeHtml(p.nickname)}${p.isHost ? ' 👑' : ''}</div>
          <div class="lb-item__sub">Đúng ${p.correct || 0} · Sai ${p.wrong || 0}</div>
        </div>
        <span class="lb-item__score">${p.score || 0} đ</span>
      </div>
    `
        })
        .join('')
}

function finishBattle() {
    clearInterval(battleTimerInterval)

    document.querySelector('.battle-columns').classList.add('is-hidden')
    document.getElementById('battleReviewSection').classList.remove('is-hidden')

    let list = document.getElementById('battleReviewList')
    if (battleHistory.length === 0) {
        list.innerHTML = '<p class="review__empty">Chưa trả lời câu nào.</p>'
    } else {
        list.innerHTML = battleHistory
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
          </div>
        </div>
      `
            })
            .join('')
    }
}

async function leaveBattle(shouldConfirm = true) {
    if (shouldConfirm && !confirm('Rời khỏi phòng thi đấu?')) return

    clearInterval(battleTimerInterval)
    if (battleLeaderboardUnsub) battleLeaderboardUnsub()
    if (roomUnsub) roomUnsub()

    if (battleRoomCode && nickname) {
        await db
            .collection('rooms')
            .doc(battleRoomCode)
            .collection('players')
            .doc(nickname)
            .delete()
            .catch(() => {})
        if (isHost) await deleteRoom(battleRoomCode)
    }

    battleRoomCode = null
    isHost = false
    roomUnsub = null

    document.getElementById('battleView').classList.add('is-hidden')
    document.getElementById('lobbyView').classList.add('is-hidden')
    document.getElementById('practiceView').classList.remove('is-hidden')
}

document
    .getElementById('battleCheckBtn')
    .addEventListener('click', checkBattleAnswer)
document
    .getElementById('leaveBattleBtn')
    .addEventListener('click', () => leaveBattle(true))
document
    .getElementById('battleExitBtn')
    .addEventListener('click', () => leaveBattle(true))
document.getElementById('battleAnswer').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        checkBattleAnswer()
    }
})

document.getElementById('battleListenBtn').addEventListener('click', () => {
    if (!battleCurrent) return
    let text =
        battleMode === 'vocabulary'
            ? battleCurrent.word
            : battleCurrent.sentence
    let hasEnglishVoice = voices.some((v) => v.lang.startsWith('en'))
    if (hasEnglishVoice) {
        playWordViaWebSpeech(text, battleSelectedRate)
    } else {
        playWordViaGoogleTTS(text, battleSelectedRate).catch(() =>
            playWordViaWebSpeech(text, battleSelectedRate)
        )
    }
})

document.querySelectorAll('.speed-btn[data-battle-rate]').forEach((btn) => {
    btn.addEventListener('click', () => {
        battleSelectedRate = parseFloat(btn.dataset.battleRate)
        document
            .querySelectorAll('.speed-btn[data-battle-rate]')
            .forEach((b) => {
                b.classList.toggle('is-active', b === btn)
            })
    })
})

/* ============================================================
   LEADERBOARD CAP — giữ tối đa 30 người, tự xóa hạng thấp nhất
   khi có người thứ 31 xuất hiện
   ============================================================ */
const LEADERBOARD_MAX = 30

async function enforceLeaderboardCap() {
    if (typeof db === 'undefined') return
    try {
        let snap = await db
            .collection('globalLeaderboard')
            .orderBy('score', 'desc')
            .get()
        if (snap.size > LEADERBOARD_MAX) {
            let toRemove = snap.docs.slice(LEADERBOARD_MAX)
            let batch = db.batch()
            toRemove.forEach((d) => batch.delete(d.ref))
            await batch.commit()
        }
    } catch (err) {
        console.log('Firestore error (leaderboard cap):', err.message)
    }
}

/* ============================================================
   THỐNG KÊ: tổng lượt truy cập + số người đang online
   ============================================================ */
const ONLINE_TIMEOUT_MS = 45000 // không heartbeat trong 45s -> coi là rời trang
let onlineHeartbeatInterval = null
let onlineRefreshInterval = null
let cachedOnlineNicknames = []

function trackTotalVisit() {
    if (typeof db === 'undefined') return

    db.collection('siteStats')
        .doc('global')
        .set(
            { totalVisits: firebase.firestore.FieldValue.increment(1) },
            { merge: true }
        )
        .catch((err) =>
            console.log('Firestore error (visit count):', err.message)
        )

    db.collection('siteStats')
        .doc('global')
        .onSnapshot((doc) => {
            if (doc.exists) {
                document.getElementById('totalVisitsCount').innerText =
                    doc.data().totalVisits || 0
            }
        })
}

function sendOnlineHeartbeat() {
    if (!nickname || typeof db === 'undefined') return
    db.collection('onlineUsers')
        .doc(nickname)
        .set({
            nickname,
            lastSeen: firebase.firestore.FieldValue.serverTimestamp(),
        })
        .catch((err) =>
            console.log('Firestore error (heartbeat):', err.message)
        )
}

async function refreshOnlineUsers() {
    if (typeof db === 'undefined') return
    try {
        let cutoff = firebase.firestore.Timestamp.fromMillis(
            Date.now() - ONLINE_TIMEOUT_MS
        )
        let snap = await db
            .collection('onlineUsers')
            .where('lastSeen', '>', cutoff)
            .get()

        cachedOnlineNicknames = []
        snap.forEach((doc) => cachedOnlineNicknames.push(doc.data().nickname))

        document.getElementById('onlineUsersCount').innerText =
            cachedOnlineNicknames.length
    } catch (err) {
        console.log('Firestore error (online users):', err.message)
    }
}

function startOnlinePresence() {
    if (typeof db === 'undefined') return

    sendOnlineHeartbeat()
    clearInterval(onlineHeartbeatInterval)
    onlineHeartbeatInterval = setInterval(sendOnlineHeartbeat, 20000)

    clearInterval(onlineRefreshInterval)
    onlineRefreshInterval = setInterval(refreshOnlineUsers, 15000)
    refreshOnlineUsers()
}

function renderOnlineUsersList() {
    let el = document.getElementById('onlineUsersList')
    if (cachedOnlineNicknames.length === 0) {
        el.innerHTML = '<span>Chưa có ai khác online.</span>'
        return
    }
    el.innerHTML = cachedOnlineNicknames
        .map((n) => `<span>${escapeHtml(n)}</span>`)
        .join('')
}

document.getElementById('onlineUsersBtn').addEventListener('click', () => {
    let popover = document.getElementById('onlineUsersPopover')
    let isHidden = popover.classList.contains('is-hidden')
    if (isHidden) {
        renderOnlineUsersList()
        popover.classList.remove('is-hidden')
    } else {
        popover.classList.add('is-hidden')
    }
})

/* ================= Init ================= */
loadHistory()
renderReview()
setSelectedRate(1)
setMode('vocabulary')
trackTotalVisit()
showNicknameGate()
listenGlobalLeaderboard()
