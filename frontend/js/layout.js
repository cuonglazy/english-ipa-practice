// Nhúng sidebar dùng chung vào mọi trang Evolve.
// Mỗi trang chỉ cần: <div id="sidebar-root"></div> và <body data-page="home|skills|review|analytics|settings">

async function mountEvolveSidebar() {
  try {
    let res = await fetch('../Evolve/partials/sidebar.html')
    let html = await res.text()
    document.getElementById('sidebar-root').innerHTML = html

    let currentPage = document.body.dataset.page
    document.querySelectorAll('.evolve-nav-link').forEach((link) => {
      link.classList.toggle('is-active', link.dataset.page === currentPage)
    })
  } catch (err) {
    console.log('Không tải được sidebar dùng chung:', err.message)
  }
}

mountEvolveSidebar()