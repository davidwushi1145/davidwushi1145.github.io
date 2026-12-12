const header = document.querySelector('.site-header');
const menuToggle = document.querySelector('.mobile-menu-toggle');
const navLinks = document.querySelector('.nav-links');
const navigation = [...navLinks.querySelectorAll('a[href^="#"]')];
const sections = navigation.map(link => document.querySelector(link.hash));
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const backToTop = document.getElementById('back-to-top');
const footer = document.querySelector('.site-footer');

// The archive owns the content. ISO dates sort chronologically, with the first
// entry winning ties when several announcements share a month.
const latestDate = [...document.querySelectorAll('#news time[datetime]')]
    .sort((a, b) => b.dateTime.localeCompare(a.dateTime))[0];
const latestHeadline = latestDate?.closest('li')?.querySelector('.news-headline');
if (latestHeadline) {
    const preview = document.querySelector('.news-preview');
    preview.prepend(latestDate.cloneNode(true), latestHeadline.cloneNode(true));
    preview.hidden = false;
}

function closeMenu(restoreFocus = false) {
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Open navigation');
    if (restoreFocus) menuToggle.focus();
}

menuToggle.addEventListener('click', () => {
    const isOpen = menuToggle.getAttribute('aria-expanded') !== 'true';
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    menuToggle.setAttribute('aria-label', isOpen ? 'Close navigation' : 'Open navigation');
});

header.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    closeMenu();
    // Keep native anchor navigation and history, moving keyboard focus to its destination.
    const target = document.querySelector(link.hash);
    target.focus({ preventScroll: true });
    rememberDestination(target);
});

document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
        closeMenu(true);
    }
});

document.addEventListener('click', event => {
    if (!header.contains(event.target)) closeMenu();
});

// CSS chooses the layout from the available width. Follow the toggle's
// visibility so text enlargement also triggers the keyboard handoff.
header.classList.add('is-enhanced');
let compactMenu = menuToggle.offsetWidth > 0;
function syncMenuLayout(focused) {
    const compact = menuToggle.offsetWidth > 0;
    if (compact === compactMenu) return;
    compactMenu = compact;
    closeMenu(compact && navLinks.contains(focused));
    if (!compact && focused === menuToggle) {
        navLinks.querySelector('[aria-current]')?.focus({ preventScroll: true });
    }
}
new ResizeObserver(() => syncMenuLayout(document.activeElement)).observe(menuToggle);
header.addEventListener('focusout', event => {
    if (header.contains(event.relatedTarget)) return;
    // Some browsers blur the control hidden by a resize before the observer runs.
    if (!event.relatedTarget) syncMenuLayout(event.target);
    closeMenu();
});

let framePending = false;
let destination = document.getElementById(location.hash.slice(1));
let wasAtBottom = false;

function rememberDestination(target) {
    destination = target;
    scheduleScrollUpdate();
}

function updateScrollState() {
    framePending = false;
    const remaining = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
    backToTop.classList.toggle('is-floating', window.scrollY >= 400 && remaining > footer.offsetHeight);
    const headerHeight = header.getBoundingClientRect().height;
    const readingLine = headerHeight + 80;
    let current = sections[0];
    for (const section of sections) {
        if (section.getBoundingClientRect().top <= readingLine) current = section;
    }
    // Several anchors can share the last scroll position on tall screens.
    // Keep the chosen section until the reader scrolls away from the bottom.
    const atBottom = window.scrollY > 0 && remaining <= 2;
    if (atBottom) {
        current = sections.includes(destination) && destination.getBoundingClientRect().top >= headerHeight
            ? destination : sections.at(-1);
    } else if (wasAtBottom) {
        destination = null;
    }
    wasAtBottom = atBottom;
    for (const link of navigation) {
        if (link.hash === `#${current.id}`) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
    }
}

function scheduleScrollUpdate() {
    if (framePending) return;
    framePending = true;
    requestAnimationFrame(updateScrollState);
}

window.addEventListener('scroll', scheduleScrollUpdate, { passive: true });
window.addEventListener('resize', scheduleScrollUpdate);
window.addEventListener('pageshow', scheduleScrollUpdate);
window.addEventListener('hashchange', () => rememberDestination(document.getElementById(location.hash.slice(1))));
document.querySelectorAll('details').forEach(details => {
    details.addEventListener('toggle', scheduleScrollUpdate);
});

updateScrollState();

// Expose read-only academic profile tools via WebMCP when supported by the browser.
function registerWebMcpTools() {
    const modelContext =
        (typeof document !== 'undefined' && document.modelContext) ||
        (typeof navigator !== 'undefined' && navigator.modelContext);
    if (!modelContext || typeof modelContext.registerTool !== 'function') return;

    const controller = new AbortController();
    const { signal } = controller;
    window.addEventListener('pagehide', () => controller.abort(), { once: true });

    const tools = [
        {
            name: 'get_academic_profile',
            description: 'Return Yuanxian Li’s academic profile, affiliation, biography, and external profile links.',
            inputSchema: {
                type: 'object',
                properties: {},
                additionalProperties: false,
            },
            execute: async () => ({
                name: document.getElementById('profile-name')?.textContent.trim() || 'Yuanxian Li',
                affiliation: 'ShanghaiTech University (SIST)',
                focus: document.querySelector('.research-focus')?.textContent.trim() || '',
                biography: [...document.querySelectorAll('#bio p')].map(p => p.textContent.trim()),
                links: {
                    homepage: 'https://wushiqwq.tech/',
                    llmsTxt: 'https://wushiqwq.tech/llms.txt',
                    scholar: 'https://scholar.google.com/citations?user=XzjArx8AAAAJ',
                    github: 'https://github.com/davidwushi1145',
                    email: 'mailto:yuanxianl@acm.org',
                },
            }),
        },
        {
            name: 'list_publications',
            description: 'List selected publications on the page, optionally filtering by keyword in title, venue, or summary.',
            inputSchema: {
                type: 'object',
                properties: {
                    query: {
                        type: 'string',
                        description: 'Optional case-insensitive keyword filter (e.g., Gelato, BASIS, AAAI, PertAL).',
                    },
                },
                additionalProperties: false,
            },
            execute: async (input = {}) => {
                const q = (input && typeof input.query === 'string' ? input.query : '').trim().toLowerCase();
                const items = [...document.querySelectorAll('#publications .publication-item')].map(article => ({
                    id: article.id,
                    venue: article.querySelector('.pub-meta')?.textContent.trim() || '',
                    badge: article.querySelector('.badge')?.textContent.trim() || '',
                    title: article.querySelector('h3')?.textContent.trim() || '',
                    authors: article.querySelector('.authors')?.textContent.trim() || '',
                    summary: article.querySelector('.pub-summary')?.textContent.trim() || '',
                    links: [...article.querySelectorAll('.pub-links a')].map(a => ({
                        label: a.textContent.replace('↗', '').trim(),
                        url: a.href,
                    })),
                }));
                const filtered = q
                    ? items.filter(it => `${it.id} ${it.title} ${it.venue} ${it.summary}`.toLowerCase().includes(q))
                    : items;
                return { count: filtered.length, publications: filtered };
            },
        },
        {
            name: 'navigate_to_section',
            description: 'Scroll the homepage to a specific section.',
            inputSchema: {
                type: 'object',
                properties: {
                    section: {
                        type: 'string',
                        enum: sections.map(section => section.id),
                        description: 'Target section ID to navigate to.',
                    },
                },
                required: ['section'],
                additionalProperties: false,
            },
            execute: async ({ section }) => {
                const target = document.getElementById(section);
                if (!target) return { ok: false, error: `Section "${section}" not found` };
                rememberDestination(target);
                target.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' });
                target.focus({ preventScroll: true });
                return { ok: true, section, url: `${location.origin}${location.pathname}#${section}` };
            },
        },
    ];

    for (const tool of tools) {
        Promise.resolve(modelContext.registerTool(tool, { signal })).catch(() => {});
    }
}

registerWebMcpTools();
