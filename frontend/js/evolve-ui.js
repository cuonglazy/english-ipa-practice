const EVOLVE_PROFILE_KEY = 'evolveDemoProfile'
const defaultProfile = {
    name: localStorage.getItem('ipaMasterNickname') || 'Minh Anh',
    stats: { streak: 4, minutes: 86, accuracy: '82%', xp: 620 },
    skills: [
        {
            id: 'listening',
            name: 'Listening',
            icon: '🎧',
            progress: 42,
            color: '#66e0c2',
            detail: '8 / 20 bài',
        },
        {
            id: 'speaking',
            name: 'Speaking',
            icon: '◉',
            progress: 28,
            color: '#ffaf73',
            detail: '5 / 18 bài',
        },
        {
            id: 'reading',
            name: 'Reading',
            icon: '▤',
            progress: 56,
            color: '#9a8cff',
            detail: '9 / 16 bài',
        },
        {
            id: 'writing',
            name: 'Writing',
            icon: '✎',
            progress: 18,
            color: '#f782a8',
            detail: '3 / 17 bài',
        },
    ],
}
function getProfile() {
    try {
        return {
            ...defaultProfile,
            ...JSON.parse(localStorage.getItem(EVOLVE_PROFILE_KEY) || '{}'),
        }
    } catch {
        return defaultProfile
    }
}
function hydrateProfile() {
    const p = getProfile()
    document
        .querySelectorAll('[data-user-name]')
        .forEach((e) => (e.textContent = p.name))
    document
        .querySelectorAll('[data-avatar]')
        .forEach((e) => (e.textContent = p.name.slice(0, 2).toUpperCase()))
    document.querySelectorAll('[data-stat]').forEach((e) => {
        const v = p.stats[e.dataset.stat]
        if (v !== undefined) e.textContent = v
    })
    const box = document.getElementById('skillOverview')
    if (box)
        box.innerHTML = p.skills
            .map(
                (s) =>
                    `<a class="skill-card" href="skills.html?skill=${s.id}" style="--skill:${s.color}"><div class="skill-card-top"><span>${s.icon}</span><small>${s.progress}%</small></div><h3>${s.name}</h3><p>${s.detail}</p><div class="progress-track"><i style="width:${s.progress}%"></i></div></a>`
            )
            .join('')
}
document.querySelector('[data-reset-demo]')?.addEventListener('click', () => {
    localStorage.removeItem(EVOLVE_PROFILE_KEY)
    hydrateProfile()
})
window.addEventListener('evolve:layout-ready', hydrateProfile)
hydrateProfile()
