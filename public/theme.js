// Apply saved theme before first paint to prevent flash of unstyled theme.
;(function () {
  try {
    var saved = localStorage.getItem('job-tracker-theme')
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    var isDark = saved ? saved === 'dark' : prefersDark
    if (isDark) document.documentElement.classList.add('dark')
  } catch (e) {}
})()
