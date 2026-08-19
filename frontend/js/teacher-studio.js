const QUIZ_KEY = 'evolveDemoQuizzes'
const form = document.getElementById('quizForm')
const list = document.getElementById('quizList')
function readQuizzes() {
    try {
        return JSON.parse(localStorage.getItem(QUIZ_KEY) || '[]')
    } catch {
        return []
    }
}
function renderQuizzes() {
    const quizzes = readQuizzes()
    document.getElementById('quizCount').textContent = `${quizzes.length} quiz`
    list.innerHTML = quizzes.length
        ? quizzes
              .map(
                  (q) =>
                      `<article class="saved-quiz"><h3>${escapeText(q.title)}</h3><p>${q.skill} · ${q.level} · ${q.duration} phút · 1 câu hỏi</p></article>`
              )
              .join('')
        : '<div class="empty-state">Chưa có quiz nào.<br>Hãy tạo bài đầu tiên ở bên trái.</div>'
}
function escapeText(value) {
    const e = document.createElement('div')
    e.textContent = value
    return e.innerHTML
}
form.addEventListener('submit', (event) => {
    event.preventDefault()
    const quizzes = readQuizzes()
    quizzes.unshift({
        id: crypto.randomUUID?.() || Date.now(),
        title: document.getElementById('quizTitle').value.trim(),
        level: document.getElementById('quizLevel').value,
        skill: document.getElementById('quizSkill').value,
        duration: Number(document.getElementById('quizDuration').value),
        question: document.getElementById('questionText').value.trim(),
        answer: document.getElementById('questionAnswer').value.trim(),
        createdAt: new Date().toISOString(),
    })
    localStorage.setItem(QUIZ_KEY, JSON.stringify(quizzes))
    form.reset()
    document.getElementById('quizDuration').value = 15
    renderQuizzes()
    const toast = document.createElement('div')
    toast.className = 'toast'
    toast.textContent = 'Đã lưu quiz trên thiết bị'
    document.body.append(toast)
    setTimeout(() => toast.remove(), 2200)
})
renderQuizzes()
