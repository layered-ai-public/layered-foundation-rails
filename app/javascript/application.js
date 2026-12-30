// Configure your import map in config/importmap.rb. Read more: https://github.com/rails/importmap-rails
import "@hotwired/turbo-rails"
import "layered_ui"
import "controllers"

// Turbo keeps the classes on <html> from page to page. Public pages have their own,
// and are never dark. The theme toggle puts dark mode back on app screens.
document.addEventListener("turbo:before-render", ({ detail: { newBody } }) => {
  const isPublic = newBody.dataset.layout === "public"
  document.documentElement.classList.toggle("public", isPublic)
  if (isPublic) document.documentElement.classList.remove("dark")
})
