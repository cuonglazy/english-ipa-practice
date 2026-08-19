async function mountEvolveSidebar() {
  const root = document.getElementById('sidebar-root')
  if (!root) return

  try {
    const response = await fetch('../components/sidebar.html')
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    root.innerHTML = await response.text()

    const currentPage = document.body.dataset.page
    root.querySelectorAll('[data-page]').forEach((link) => {
      const isActive = link.dataset.page === currentPage
      link.classList.toggle('is-active', isActive)
      if (isActive) link.setAttribute('aria-current', 'page')
    })

    window.dispatchEvent(new CustomEvent('evolve:layout-ready'))
  } catch (error) {
    console.error('Không thể tải điều hướng:', error.message)
  }
}

mountEvolveSidebar()
