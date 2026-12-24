document.addEventListener('DOMContentLoaded', function () {
    const navLinksList = document.querySelector('.nav-links');
    const navToggle = document.querySelector('.nav-toggle');
    const scrollIndicator = document.querySelector('.scroll-indicator');
    const sections = Array.from(document.querySelectorAll('main > section'));
    const navAnchors = Array.from(document.querySelectorAll('.nav-links a[href^="#"]'));
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // --- Typewriter heading (static text if reduced motion) ---
    const twEl = document.getElementById('typewriter-text');
    const twText = "Hi, I'm Thu (or \"two\"✌️)";
    if (twEl && !reduceMotion) {
        let i = 0, deleting = false;
        (function loop() {
            twEl.textContent = twText.substring(0, i);
            let delay = deleting ? 70 : 130;
            if (!deleting && i === twText.length) { delay = 3000; deleting = true; }
            else if (deleting && i === 0) { deleting = false; delay = 500; }
            i += deleting ? -1 : 1;
            setTimeout(loop, delay);
        })();
    }

    // --- Viewfinder focus: an autofocus box locks onto each section title ---
    let titleObserver = null;
    function lockOn(title) {
        title.querySelectorAll('.af-box').forEach(el => el.remove());
        const box = document.createElement('span');
        box.className = 'af-box';
        title.appendChild(box);
        void box.offsetWidth;
        box.classList.add('run');
        setTimeout(() => box.classList.add('locked'), 750);
    }
    function runHeadline(sec) {
        if (titleObserver) titleObserver.disconnect();
        document.querySelectorAll('.af-box').forEach(el => el.remove());
        if (reduceMotion) return;
        const titles = (sec.id === 'home' || sec.id === 'work' ? [document.getElementById('work')] : [sec])
            .map(x => x && x.querySelector('.section-title, .contact-heading')).filter(Boolean);
        // fire when the title scrolls into view, so it is seen locking on
        titleObserver = new IntersectionObserver((entries, obs) => entries.forEach(en => {
            if (en.isIntersecting) { obs.unobserve(en.target); lockOn(en.target); }
        }), { threshold: 0.9 });
        titles.forEach(t => titleObserver.observe(t));
    }

    // --- Scroll progress ---
    function onScroll() {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        if (scrollIndicator) scrollIndicator.style.width = (max > 0 ? window.scrollY / max * 100 : 0) + '%';
    }
    window.addEventListener('scroll', onScroll, { passive: true });

    // --- One section at a time ---
    document.documentElement.classList.add('js');
    let map = null, fitMap = null, pins = [];
    function sectionFor(id) {
        const el = id && document.getElementById(id);
        const sec = el && el.closest('main > section');
        return sec || document.getElementById('home');
    }
    function show(id, push) {
        const sec = sectionFor(id);
        // Home and Experience & Projects share one page
        const onHome = sec.id === 'home' || sec.id === 'work';
        const key = onHome ? (sec.id === 'work' ? 'work' : 'home') : sec.id;
        const wasHome = sections.some(s => (s.id === 'home' || s.id === 'work') && s.classList.contains('is-active'));
        sections.forEach(s => s.classList.toggle('is-active', onHome ? (s.id === 'home' || s.id === 'work') : s === sec));
        navAnchors.forEach(a => a.classList.toggle('active', a.getAttribute('href').slice(1) === key));
        if (push && location.hash !== '#' + id) history.pushState(null, '', '#' + id);
        const pageNames = { about: 'About', contact: 'Contact' };
        document.title = pageNames[sec.id] ? 'Thu Dang · ' + pageNames[sec.id] : 'Thu Dang · Analytics Engineer & Data/AI Builder';
        onScroll();
        if (sec.id === 'about' && fitMap) fitMap();
        const active = sections.filter(s => s.classList.contains('is-active'));
        active.forEach(s => s.querySelectorAll('.hl').forEach((el, k) => el.style.setProperty('--k', k)));
        runHeadline(sec);
        active.forEach(s => s.querySelectorAll(':is(.section-title, .section-lede, .col-head, .col-note, .exp-card, .now-card, .project-card, .view-switch, .about-scene, .about-badges, .about-card, .about-map-wrap, .contact-heading, .contact-sub .line, .hero-sub .line, .roll-hint, .roll, .hero-text > *)').forEach((el, n) => el.style.setProperty('--i', Math.min(n, 7))));
        const target = document.getElementById(id);
        if (onHome && id !== 'home' && target) {
            // jump the recruiter straight down to the work section (or a sub-anchor in it)
            target.scrollIntoView({ behavior: wasHome && !reduceMotion ? 'smooth' : 'auto' });
        } else {
            window.scrollTo(0, 0);
        }
    }
    document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
        e.preventDefault();
        show(a.getAttribute('href').slice(1), true);
    }));
    window.addEventListener('popstate', () => show(location.hash.slice(1), false));

    // --- Shutter flash when switching sections ---
    const shutter = document.querySelector('.shutter');
    if (shutter && !reduceMotion) {
        document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', () => {
            shutter.classList.remove('fire'); void shutter.offsetWidth; shutter.classList.add('fire');
        }));
    }

    // --- Experience & Projects: pick a frame, then switch views ---
    const work = document.getElementById('work');
    if (work) {
        const switchBtns = work.querySelectorAll('.view-switch button');
        function setView(v) {
            work.dataset.view = v;
            switchBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === v)));
            work.querySelectorAll(':is(.col-head, .col-note, .exp-card, .now-card, .project-card, .view-switch)').forEach((el, n) => el.style.setProperty('--i', Math.min(n, 7)));
            // restart the focus-pull animation for the revealed content
            work.classList.remove('is-active'); void work.offsetWidth; work.classList.add('is-active');
            work.scrollIntoView();
        }
        work.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
    }

    // --- About: place names fly the map to the matching pin ---
    const scenes = document.querySelector('.about-scenes');
    if (scenes) {
        const fly = btn => {
            const pin = pins[Number(btn.dataset.pin)];
            if (!map || !pin) return;
            map.flyTo(pin.getLatLng(), 4, { duration: 0.9 });
            pin.openPopup();
        };
        scenes.querySelectorAll('.place').forEach(btn => {
            btn.addEventListener('click', () => fly(btn));
            btn.addEventListener('focus', () => fly(btn));
            if (window.matchMedia('(hover: hover)').matches) btn.addEventListener('mouseenter', () => fly(btn));
        });
        scenes.addEventListener('mouseleave', () => { if (fitMap && map) { map.closePopup(); fitMap(); } });
    }

    // --- Contact film roll: click a frame to develop it, drag the film to pull ---
    const rollView = document.querySelector('.roll-viewport');
    if (rollView) {
        rollView.querySelectorAll('.roll-front').forEach(btn => btn.addEventListener('click', () => {
            const frame = btn.closest('.roll-frame');
            frame.classList.add('developed');
            btn.setAttribute('aria-expanded', 'true');
            const link = frame.querySelector('.roll-back a');
            if (link) setTimeout(() => link.focus({ preventScroll: true }), 50);
        }));
        let down = false, moved = false, startX = 0, startLeft = 0;
        rollView.addEventListener('pointerdown', e => {
            if (e.pointerType === 'touch') return;
            down = true; moved = false; startX = e.clientX; startLeft = rollView.scrollLeft;
        });
        window.addEventListener('pointermove', e => {
            if (!down) return;
            const dx = e.clientX - startX;
            if (Math.abs(dx) > 5) { moved = true; rollView.classList.add('dragging'); }
            if (moved) rollView.scrollLeft = startLeft - dx;
        });
        window.addEventListener('pointerup', () => { down = false; setTimeout(() => rollView.classList.remove('dragging'), 0); });
        rollView.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    }

    // --- Mobile menu ---
    if (navToggle && navLinksList) {
        navToggle.addEventListener('click', () => {
            const open = navLinksList.classList.toggle('open');
            navToggle.setAttribute('aria-expanded', String(open));
        });
        navLinksList.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
            navLinksList.classList.remove('open');
            navToggle.setAttribute('aria-expanded', 'false');
        }));
    }

    // --- Project case-study modal ---
    const modal = document.getElementById('project-modal');
    if (modal) {
        const body = modal.querySelector('.project-modal-body');
        let lastFocused = null;
        function openModal(detail, trigger) {
            lastFocused = trigger;
            body.innerHTML = detail.innerHTML;
            modal.classList.add('open');
            modal.setAttribute('aria-hidden', 'false');
            document.body.style.overflow = 'hidden';
            body.scrollTop = 0;
            modal.querySelector('.project-modal-close').focus();
        }
        function closeModal() {
            modal.classList.remove('open');
            modal.setAttribute('aria-hidden', 'true');
            document.body.style.overflow = '';
            if (lastFocused) lastFocused.focus();
        }
        document.querySelectorAll('.project-open').forEach(btn => {
            btn.addEventListener('click', () => {
                const detail = btn.closest('.project-card').querySelector('.project-detail');
                if (detail) openModal(detail, btn);
            });
        });
        modal.querySelector('.project-modal-close').addEventListener('click', closeModal);
        modal.querySelector('.project-modal-backdrop').addEventListener('click', closeModal);
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && modal.classList.contains('open')) closeModal(); });
    }

    // --- Journey map ---
    const mapEl = document.getElementById('journey-map');
    if (mapEl && typeof L !== 'undefined') {
        const locs = [
            { lat: 10.8231, lng: 106.6297, title: 'Ho Chi Minh City, Vietnam 🇻🇳', desc: 'Grew up here · Case Team Assistant @ BCG · BI Analyst Intern @ MoMo' },
            { lat: 18.5204, lng: 73.8567, title: 'Pune, India 🇮🇳', desc: 'IB Student @ UWC Mahindra College · 42/45, World 98th %ile' },
            { lat: 1.3521, lng: 103.8198, title: 'Singapore 🇸🇬', desc: 'Summer Analytics Consultant @ Deloitte' },
            { lat: 44.9397, lng: -93.1636, title: 'Saint Paul, Minnesota 🇺🇸', desc: 'BA Applied Math & Stats, Computer Science Minor @ Macalester College · Analytics Engineering Intern @ Sezzle' },
            { lat: 40.7128, lng: -74.0060, title: 'New York City 🇺🇸', desc: 'Data Science Intern @ Up&Up' },
            { lat: 40.7608, lng: -111.891, title: 'Salt Lake City, Utah 🇺🇸', desc: 'Analytics Engineer I → II @ Lucid Software (remote)' },
            { lat: 30.2672, lng: -97.7431, title: 'Austin, Texas 🇺🇸', desc: 'Currently based here · MSIS Student & Data Graduate Assistant @ UT Austin (Dell Medical School)' }
        ];
        map = L.map('journey-map', { scrollWheelZoom: false, zoomControl: false });
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
            attribution: 'Tiles © Esri', maxZoom: 10
        }).addTo(map);
        const dotIcon = L.divIcon({ html: '<div class="map-marker-dot"></div>', iconSize: [12, 12], iconAnchor: [6, 6], className: '' });
        const bounds = [];
        locs.forEach(loc => {
            bounds.push([loc.lat, loc.lng]);
            pins.push(L.marker([loc.lat, loc.lng], { icon: dotIcon }).addTo(map).bindPopup(
                '<div class="map-popup-title">' + loc.title + '</div><div class="map-popup-desc">' + loc.desc + '</div>',
                { maxWidth: 220 }));
        });
        const fit = () => { map.invalidateSize(); map.fitBounds(bounds, { padding: [28, 28] }); };
        fitMap = fit;
        fit();
        if ('ontouchstart' in window) map.dragging.disable();
        if ('ResizeObserver' in window) new ResizeObserver(fit).observe(mapEl);
    }

    show(location.hash.slice(1), false);
});
