const header = document.querySelector('.site-header');
const menuToggle = document.querySelector('.mobile-menu-toggle');
const navLinks = document.querySelector('.nav-links');
const navigation = [...navLinks.querySelectorAll('a[href^="#"]')];
const sections = navigation.map(link => document.querySelector(link.hash));
const mobileViewport = window.matchMedia('(max-width: 760px)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const backToTop = document.getElementById('back-to-top');

function closeMenu(restoreFocus = false) {
    navLinks.classList.remove('active');
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Open navigation');
    if (restoreFocus) menuToggle.focus();
}

menuToggle.addEventListener('click', () => {
    const isOpen = menuToggle.getAttribute('aria-expanded') !== 'true';
    navLinks.classList.toggle('active', isOpen);
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    menuToggle.setAttribute('aria-label', isOpen ? 'Close navigation' : 'Open navigation');
});

header.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    closeMenu();
    // Keep native anchor navigation and history, moving keyboard focus to its destination.
    document.querySelector(link.hash)?.focus({ preventScroll: true });
});

document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
        closeMenu(true);
    }
});

document.addEventListener('click', event => {
    if (!header.contains(event.target)) closeMenu();
});

header.addEventListener('focusout', event => {
    if (!header.contains(event.relatedTarget)) closeMenu();
});

mobileViewport.addEventListener('change', () => {
    const focusedLink = navLinks.contains(document.activeElement);
    closeMenu(mobileViewport.matches && focusedLink);
    if (!mobileViewport.matches && document.activeElement === menuToggle) {
        navigation.find(link => link.hasAttribute('aria-current'))?.focus();
    }
});

let framePending = false;
function updateScrollState() {
    framePending = false;
    backToTop.hidden = window.scrollY < 400;
    const readingLine = header.getBoundingClientRect().height + 80;
    let current = sections[0];
    for (const section of sections) {
        if (section.getBoundingClientRect().top <= readingLine) current = section;
    }
    if (window.scrollY > 0 && Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight - 2) {
        current = sections.at(-1);
    }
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
document.querySelectorAll('details').forEach(details => {
    details.addEventListener('toggle', scheduleScrollUpdate);
});

backToTop.addEventListener('click', () => {
    closeMenu();
    document.getElementById('home').focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
});

header.classList.add('is-enhanced');
updateScrollState();
