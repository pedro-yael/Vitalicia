/**
 * App.js — Main Orchestrator for Vitalicia Chat Widget
 * 
 * Initializes the chat widget, handles the floating trigger button,
 * and coordinates between the ChatEngine, UIRenderer, and PDFGenerator.
 */

(function () {
    'use strict';

    // ─── DOM Ready ────────────────────────────────────────────────────────────────
    document.addEventListener('DOMContentLoaded', function () {
        // ─── Widget Elements ──────────────────────────────────────────────────────
        const triggerBtn = document.getElementById('widget-trigger');
        const widgetContainer = document.getElementById('widget-container');
        const closeBtn = document.getElementById('widget-close');
        const chatArea = document.getElementById('chat-area');
        const inputArea = document.getElementById('input-area');
        const inputField = document.getElementById('chat-input');
        const sendBtn = document.getElementById('send-btn');
        const progressBar = document.getElementById('widget-progress');

        // ─── Landing Page Elements ────────────────────────────────────────────────
        const heroCtaBtn = document.getElementById('hero-cta');
        const navCtaBtn = document.getElementById('nav-cta');

        // ─── Widget State ─────────────────────────────────────────────────────────
        let isOpen = false;
        let isInitialized = false;
        let chatEngine = null;

        // ─── Toggle Widget ────────────────────────────────────────────────────────
        function openWidget() {
            isOpen = true;
            widgetContainer.classList.add('open');
            widgetContainer.classList.remove('closed');
            triggerBtn.classList.add('open');

            // Hide notification badge
            const badge = triggerBtn.querySelector('.notification-badge');
            if (badge) badge.style.display = 'none';

            // Initialize chat engine on first open
            if (!isInitialized) {
                isInitialized = true;
                chatEngine = new window.ChatEngine({
                    chatArea: chatArea,
                    inputArea: inputArea,
                    inputField: inputField,
                    sendBtn: sendBtn,
                    progressBar: progressBar
                });
                chatEngine.start();
            }

            // Focus input
            setTimeout(() => {
                if (!inputField.disabled) inputField.focus();
            }, 400);
        }

        function closeWidget() {
            isOpen = false;
            widgetContainer.classList.remove('open');
            widgetContainer.classList.add('closed');
            triggerBtn.classList.remove('open');
        }

        function toggleWidget() {
            if (isOpen) {
                closeWidget();
            } else {
                openWidget();
            }
        }

        // ─── Event Listeners ──────────────────────────────────────────────────────
        if (triggerBtn) {
            triggerBtn.addEventListener('click', toggleWidget);
        }

        if (closeBtn) {
            closeBtn.addEventListener('click', closeWidget);
        }

        // Landing page CTA buttons → open widget
        if (heroCtaBtn) {
            heroCtaBtn.addEventListener('click', (e) => {
                e.preventDefault();
                openWidget();
            });
        }

        if (navCtaBtn) {
            navCtaBtn.addEventListener('click', (e) => {
                e.preventDefault();
                openWidget();
            });
        }

        // Handle all "Hablar con Alicia" buttons
        document.querySelectorAll('[data-action="open-chat"]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                openWidget();
            });
        });

        // ─── Scroll Animations ────────────────────────────────────────────────────
        const animatedElements = document.querySelectorAll('.animate-on-scroll');
        
        if (animatedElements.length > 0) {
            const observer = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('visible');
                        observer.unobserve(entry.target);
                    }
                });
            }, {
                threshold: 0.1,
                rootMargin: '0px 0px -50px 0px'
            });

            animatedElements.forEach(el => observer.observe(el));
        }

        // ─── Navbar Scroll Effect ─────────────────────────────────────────────────
        const navbar = document.querySelector('.navbar');
        if (navbar) {
            window.addEventListener('scroll', () => {
                if (window.scrollY > 50) {
                    navbar.classList.add('scrolled');
                } else {
                    navbar.classList.remove('scrolled');
                }
            });
        }

        // ─── Smooth Scrolling for Anchor Links ───────────────────────────────────
        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', function (e) {
                const targetId = this.getAttribute('href');
                if (targetId === '#' || targetId === '#aviso-privacidad') return;
                
                e.preventDefault();
                const target = document.querySelector(targetId);
                if (target) {
                    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            });
        });

        // ─── Mobile Menu Toggle ───────────────────────────────────────────────────
        const hamburger = document.getElementById('hamburger');
        const navLinks = document.getElementById('nav-links');
        if (hamburger && navLinks) {
            hamburger.addEventListener('click', () => {
                hamburger.classList.toggle('active');
                navLinks.classList.toggle('active');
            });

            // Close menu on link click
            navLinks.querySelectorAll('a').forEach(link => {
                link.addEventListener('click', () => {
                    hamburger.classList.remove('active');
                    navLinks.classList.remove('active');
                });
            });
        }

        // ─── Stats Counter Animation ──────────────────────────────────────────────
        const statNumbers = document.querySelectorAll('.stat-item .number');
        if (statNumbers.length > 0) {
            const statsObserver = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        _animateCounter(entry.target);
                        statsObserver.unobserve(entry.target);
                    }
                });
            }, { threshold: 0.5 });

            statNumbers.forEach(el => statsObserver.observe(el));
        }

        function _animateCounter(el) {
            const target = parseInt(el.dataset.target) || 0;
            const suffix = el.dataset.suffix || '';
            const prefix = el.dataset.prefix || '';
            const duration = 2000;
            const start = performance.now();

            function step(now) {
                const progress = Math.min((now - start) / duration, 1);
                const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
                const current = Math.floor(eased * target);
                el.textContent = prefix + current.toLocaleString('es-MX') + suffix;
                if (progress < 1) requestAnimationFrame(step);
            }

            requestAnimationFrame(step);
        }

        // ─── Auto-open widget after delay (optional) ──────────────────────────────
        setTimeout(() => {
            if (!isOpen) {
                // Show notification badge
                const badge = triggerBtn ? triggerBtn.querySelector('.notification-badge') : null;
                if (badge) badge.style.display = 'flex';
            }
        }, 5000);

        // ─── Console log ──────────────────────────────────────────────────────────
        console.log('%c🏢 Vitalicia — Alicia Widget v1.0', 
            'color: #5b9bd5; font-size: 14px; font-weight: bold;');
        console.log('%cMotor actuarial cargado ✓', 'color: #4caf50;');
    });

})();
