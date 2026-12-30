# AGENTS.md

Guide for AI coding agents (and humans) working in this repository. Keep it concise
and high-signal - it's read on every task.

## Rules of engagement (read first)

- **Know which kind of page you're building.** Public pages and app screens have
  opposite rules:
  - **Public pages** are what a visitor sees without signing in: a landing page, pricing,
    articles, a shop's listings. **Design them.** Choose the colours, type and layout
    yourself, to suit this business. See [Public pages](#public-pages).
  - **App screens** are what people work in: dashboards, lists, forms, settings and
    signing in. Build them from layered-ui, and bring in the app's colour through its
    tint and accent rather than by hand. See [App screens](#app-screens).
- **Enabling an optional layered gem? Install its skill and read it before writing any
  code against it.** The skill won't appear in your skill list until you generate it -
  so you won't be reminded it exists. See [Bundled agent skills](#bundled-agent-skills---use-them).
- **Don't add new gems without discussion and confirmation.**

## Project overview

TODO: one paragraph on what this app does and who it's for.

## First-time setup

Install dependencies before doing anything else - a fresh clone won't boot until the
gem bundle is in place:

```bash
bundle install      # install gems (run this first on a fresh checkout)
bin/setup           # prepares the app: deps, db, and friends
bin/dev             # start the dev server (Procfile.dev: Rails + Tailwind watch)
```

Before finishing a piece of work, fix the style and run what CI runs:

```bash
bin/rubocop -a      # fix style offences
bin/ci              # rubocop, the security audits, the tests and the seeds (config/ci.rb)
```

`bin/ci` must pass before you commit or hand the work over. An agent run on GitHub
gets no CI of its own on what it pushes, so this is its only check. If it fails on
something your change didn't cause, like a gem's new security advisory, say so when
you hand over rather than fixing it as part of unrelated work.

## The stack

This app is built on the Rails 8.1 using the layered-foundation-rails template (https://github.com/layered-ai-public/layered-foundation-rails). Key gems:

- **rails ~> 8.1**, **propshaft**, **sqlite3**, **puma**, **solid_queue / solid_cache / solid_cable**
- **importmap-rails**, **turbo-rails**, **stimulus-rails** - Hotwire, no bundler/npm
- **tailwindcss-rails ~> 4** - utility CSS, compiled via `bin/dev`
- **layered-ui-rails** - accessible layout, components, helpers, theming (always present)
- **layered-resource-rails** - convention-over-config CRUD (search/sort/pagination) *(enable in Gemfile if needed)*
- **layered-assistant-rails** - AI assistant side-panel *(enable in Gemfile if needed)*
- **kamal** - single-server Docker deploy

## Optional: authentication with Devise

layered-ui-rails auto-detects Devise: styled auth views, header login/register buttons,
and sidebar user info light up with no extra configuration. If the user wants
authentication and `lib/tasks/layered/foundation/install_devise.rake` still exists,
run the bundled task rather than installing Devise by hand:

```bash
NON_INTERACTIVE=1 bin/rails "layered:foundation:install_devise[User]"
```

The model name defaults to `User`; a non-`User` name also configures
`Layered::Ui.current_user_method` and `devise_scope` to match. `NON_INTERACTIVE` auto-confirms every
prompt (including app-wide `authenticate_user!`); run it interactively to answer
prompt-by-prompt. The task removes itself on success - if it's gone, Devise is
already installed or was set up manually.

Requiring sign-in app-wide covers the home page too. Add
`skip_before_action :authenticate_user!` to `PagesController` and any other public
controller to keep them open.

## Testing

The default test runner is Rails' built-in Minitest (`bin/rails test`). Lean on it
instead of booting a web server to click around - starting `bin/dev` to eyeball that a
route works is slow and proves less than a focused test. How a [public page](#public-pages)
looks is the exception.

- **Reach for integration tests to prove endpoints are wired up.** A short
  `ActionDispatch::IntegrationTest` that hits a path and asserts the response
  (`get manage_posts_path; assert_response :success`) is the fastest way to confirm
  routing, the controller, the layout, and auth all line up. This is usually all you
  need to verify a feature is connected - no browser required.
- **Test what *this app* adds, not the framework.** Rails 8's Minitest defaults are
  scoped to the code the host app wires up and any custom logic it introduces. Cover
  your own routes, controller actions, scopes (e.g. a `manage`-scoped query on `Post`),
  validations, and business rules.
- **Don't test the Rails framework or the layered gems' internals.** Rails itself and
  the layered-* engines have their own test suites - re-testing that `belongs_to`
  works, that layered-ui renders a component, or that layered-resource paginates is
  wasted effort. Assert on the behaviour your app is responsible for, and trust the
  gems for theirs.

## Layout conventions

- **Public pages** use `app/views/layouts/public.html.erb`: `layout "public"` in the
  controller, as `PagesController` has. It's a plain page with a bare header, and none of
  layered-ui's header, menu or theme toggle.
- **App screens** use a layout that renders `layouts/layered_ui/application`. Its body
  class (set via the `l_ui_add_body_class` helper) decides how it reads. For most, that's
  a full-width header (the engine default) plus `l-ui-body--always-show-navigation` to pin
  the sidebar open on desktop.
- `app/views/layouts/application.html.erb` is the fallback, which signing in uses.

**Set these defaults structurally, with a layout per section - don't rely on each page
remembering to call `l_ui_add_body_class`.** Give each app section its own layout that
sets them once:

```erb
<%# app/views/layouts/manage.html.erb %>
<% l_ui_add_body_class "l-ui-body--always-show-navigation" %>

<% content_for :l_ui_navigation_items do %>
  <%= l_ui_navigation_item "Dashboard", manage_root_path, icon: "home" %>
<% end %>

<%= render template: "layouts/layered_ui/application" %>
```

```ruby
# app/controllers/manage/base_controller.rb
class Manage::BaseController < ApplicationController
  layout "manage"
  before_action :authenticate_user!
end
```

Now every controller under that base inherits the right header/sidebar automatically -
nothing to forget per page, and an individual page can still add its own
`l_ui_add_body_class` when a design calls for it.

The real gate on a privileged section is `authenticate_user!` on the base controller,
not the URL. A less guessable namespace than `/admin` is a mild nicety on top of that,
not a substitute for it - so name the section for what it is and lean on the auth.

## Navigation

Don't forget the navigation when you add pages. Link public pages from the header or
footer in `layouts/public`. In the app, a new screen should by default be
reachable from the section's `content_for :l_ui_navigation_items` block (see
[Layout conventions](#layout-conventions)), and the section's nav should read as a
coherent whole rather than a list each feature appended itself to.

## Page titles and descriptions

**Every page needs a descriptive `<title>` - this is WCAG 2.4.2 (Page Titled), not
optional.** The layouts render `<title>` from `@page_title` and
`<meta name="description">` from `@page_description`, falling back to the app's name for the
title.

- **Override `@page_title` per action** with something specific and unique to the page
  (e.g. `@page_title = "Edit post"`), so titles distinguish pages for screen-reader and
  tabbed-browsing users. Set it in the controller action, not the view.
- **Set `@page_description`** on public/landing pages for the `<meta name="description">`
  tag. It's good practice (and helps SEO) but isn't required on every page.
- Set both *before* the view renders - assign them in the controller action (or a
  `before_action`), since the layout reads them at render time. A new section's base
  controller is a good place to set a section-wide default title.

## Bundled agent skills - use them

Project-local Claude Code skills live under `.claude/skills/`. They encode the
conventions of the underlying gems, so **prefer invoking the relevant skill over
guessing at APIs or hand-rolling equivalents.** New app screens and CRUD features should
start by consulting the skill. A public page only needs it for the `l-ui-*` components
you use there, and this file wins over its advice on landing pages.

The layered gems each own their skill and ship a generator that installs the version
matching the installed gem - so the skill never drifts from the code. Present by
default:

- **layered-ui-rails** - installed from the gem (matches the installed version); building views with the layout, components, helpers, and Stimulus controllers.
- **kamal-deploy** - maintained in this repo; first-time deploy, changing the deploy target, debugging `kamal deploy`.

The resource and assistant gems are optional (enable them in the `Gemfile` if needed).
**When you enable one, follow these steps in order - do not skip ahead to writing
code:**

1. Add the gem to the `Gemfile` and run `bundle install`.
2. Install its skill from the gem so the two stay in sync:

   ```bash
   # layered-resource-rails - resource classes, layered_resources routes, CRUD
   bin/rails generate layered:resource:install_agent_skill

   # layered-assistant-rails - mounting and embedding the AI assistant panel
   bin/rails generate layered:assistant:install_agent_skill
   ```

3. Invoke the newly installed skill and follow it. **Do not hand-roll resource classes,
   routes, CRUD actions, or assistant wiring from memory** - the skill is version-matched
   to the installed gem, and guessing the API is exactly how these features go wrong. The
   skill won't show up in your skill list until step 2 runs, so it's on you to install it
   before you start.

Re-run a generator after upgrading its gem to refresh the skill.

**In app screens, check for an existing helper before rolling your own.** layered-ui-rails ships a
full set of view helpers (`l_ui_*` prefix - see the skill's `references/HELPERS.md`)
and CSS classes (`l-ui-*` prefix, BEM - see `references/CSS.md`). Reach for those
first; only build something custom when nothing fits.

## Public pages

The page is often the first thing anyone sees of this business, so it should look as if
someone designed it for them. Work as a designer would:

- **Decide on a direction before writing any markup**: who it's for, how it should feel,
  then the palette, type, layout and imagery that follow from that. If the user has given
  you a brand or a site they like, start there. Otherwise choose, without asking. If the
  page would suit any other business once you swapped the words, keep going.
- **Let the content decide the layout.** Think about what a visitor needs first, what
  deserves the most room and what to compare. A heading, a line of text and a grid of
  identical cards is the look to get away from.
- **Start from an empty page.** The home page is a placeholder and the layout's header is
  bare, so replace both rather than filling them in. Add a footer if it needs one. If
  people can sign in, the header needs a way to log in and out, and to reach the app's main
  screen once they're signed in.
- **Style it freely.** Write CSS in `app/assets/tailwind/public.css` (split it up as it
  grows) and use any Tailwind utility, colour and type included. `l-ui-*` components are
  there if you want one, such as a form or a modal, and take their colours from the tokens
  you set in `.public`, though their fonts and sizes need CSS of your own. Don't name a
  class `heading`, `notice`, `focus-ring`, `form__*` or `pagination-*`, as layered-ui has
  utilities with those names. One well-made colour scheme is enough: a dark mode is optional.
- **Host fonts and images in the app**, with licences that allow it, and don't load them
  from someone else's server. Put fonts in `app/assets/fonts/`, and use
  `src: url("/name.woff2")` in the CSS.
- **Only say what's true.** Don't make up reviews, customers, figures or prices.
- **Use the business's own name or logo**, never Layered.ai's. The name comes from the
  Rails module, so `KilnAndClay` reads as "Kiln And Clay". If that's wrong, set
  `Layered::Ui.app_name = "Kiln & Clay"` in `config/initializers/layered_ui.rb`. The browser tab's icon is a
  plain dot until you add `icon_light.svg`, `icon_dark.svg` and `apple_touch_icon.png` to
  `app/assets/images/layered_ui/`, so draw a set to match.
- **Meet WCAG 2.2 AA**, as everywhere: contrast, visible focus, labels, heading order,
  reduced motion, and no sideways scrolling at 320px wide. Don't say on the site that it
  meets WCAG or is fully accessible, unless an audit found that it does.
- **Look at it before you finish.** `bin/screenshots / /about` saves each page at desktop
  and phone width in `tmp/page_screenshots`. Open every image and fix what looks wrong or
  unfinished, then take them again. A passing test can't tell you. Look for:
  - drawings and photos that are cut off, at both widths
  - text that overlaps, runs off the edge or is hard to read
  - links that don't go to the exact thing they name. Follow each one to its target in the
    code.
  - links within text that only their colour marks out. Tailwind removes underlines, so add
    them back.

  If it can't run, say when you hand over that you haven't seen the page, and why.

When you hand over, say in a sentence or two what look you chose and why, so the user can
steer it.

## App screens

People use these screens to get work done, so they should be calm, clear and accessible,
and still feel like the same product as the public pages.

- **Give the app its own colour from the start.** Two settings in
  `app/assets/tailwind/layered_ui_overrides.css` tint every background, border, icon,
  line of text and primary button at once, in light and dark mode:

  ```css
  :root { --l-ui-hue: 250; --l-ui-chroma: 0.02; }
  .dark { --l-ui-hue: 250; --l-ui-chroma: 0.02; }
  ```

  Pick the hue from the user's brand or the look you chose for the public pages, without
  asking. Keep chroma at or below 0.06, and check the contrast. For a stronger button colour
  than the tint gives, set `--accent` and `--accent-foreground` too, and check their
  contrast. Leave the greys when the look you chose is black and white, or the user wants
  them.
- **Don't add colour outside the tokens.** An ad-hoc Tailwind colour (`bg-blue-500`,
  `text-emerald-600`) on a badge, button or alert breaks the theme toggle and the
  contrast. Use the `l-ui-*` semantic classes. For a logo, icons or a fuller brand, the
  **layered-ui-rails skill** covers how to apply them.
- **Don't overload the layered-ui overrides.** Override the design tokens for
  brand-level decisions, but keep project-specific styling in
  separate, app-owned CSS files rather than piling it into the token override block.
  Those files still follow the rules below - `l-ui-*` first, OKLCH tokens, strict BEM -
  unless the user explicitly overrides them.
- **WCAG 2.2 AA** is the baseline. Preserve semantic HTML, focus states, labels, and
  contrast. layered-ui components are built for this - don't undo that.
- **Theming** - light/dark is driven by the layered-ui `l-ui--theme` toggle and CSS
  custom properties.
- **Colors use OKLCH.** Override design tokens as CSS custom properties *after* the
  layered-ui import. OKLCH gives perceptually-uniform mixing and predictable contrast.
  Use a converter like https://oklch.com/ to translate from hex/rgb.

  ```css
  :root      { --accent: oklch(0.58 0.19 255); --accent-foreground: oklch(1 0 0); }
  .dark      { --accent: oklch(0.72 0.14 255); --accent-foreground: oklch(0.2044 0 0); }
  ```

- **CSS layering**, in order:

  1. **Prefer existing `l-ui-*` classes first** - buttons, cards, forms, alerts,
     navigation, panels, typography patterns, and the like are already provided.
  2. **Use Tailwind in views for non-semantic layout only.**
     - Good: `flex`, `grid`, `gap-4`, `items-center`, `mt-6`, `sm:grid-cols-2`.
     - Avoid: `bg-*`, `text-*`, `border-*`, `shadow-*`, `font-*` - anything that
       affects brand, theme, or design language.
  3. **Put shared UI rules in CSS files.** If something is repeated or becomes a
     component, create a **strict BEM** class (`block__element--modifier`) in CSS and
     theme it through the OKLCH custom-property tokens - don't scatter the same
     utility soup across multiple templates. Factor it into a partial / view component.
     **Compose these classes from Tailwind with `@apply` rather than hand-rolling raw
     CSS** - reach for the utilities you'd otherwise put in the template (layout,
     spacing, sizing) and only drop to plain declarations for the themed tokens that
     `@apply` can't express:

     ```css
     .card__header {
       @apply flex items-center gap-3 px-4 py-3;
       background: var(--surface);
       color: var(--foreground);
     }
     ```

     **Name new classes to mirror layered-ui-rails conventions** where a comparable
     pattern exists: follow its BEM structure (e.g. `card__header--active` rather than
     an ad-hoc `myCardHead`), so custom components read as a natural extension of the
     design system. App-defined classes don't need a prefix - that keeps them clearly
     distinct from the engine's `l-ui-*` namespace.
  4. **Never bypass the tokens for themed decisions.** Colours, surfaces, borders,
     focus states, and typography tone come from the design system's tokens, not from
     Tailwind colour/state utilities.

## Suggested sections to fill in

- **Architecture** - where domain logic lives, naming/file-layout conventions, testing style.
- **Domain glossary** - product-specific terms an agent wouldn't infer from the code.
- **Do / don't** - guardrails (e.g. "run `bin/rubocop -a` before committing").
- **External systems** - issue trackers, dashboards, runbooks, docs outside this repo.
