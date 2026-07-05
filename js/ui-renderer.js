/**
 * UI Renderer Module — Vitalicia Chat Widget
 * 
 * Handles all DOM rendering for the Alicia chat widget:
 * - Message bubbles (Alicia & user) with Markdown support
 * - Interactive button groups
 * - Typing indicator animation
 * - Onboarding progress bar
 * - Comparison tables
 * - Projection charts (Canvas 2D)
 * - Executive summary cards
 * - CTA (Call to Action) elements
 * - PDF download button
 */

(function () {
    'use strict';

    const UIRenderer = {};

    // ─── Markdown Parser (lightweight) ────────────────────────────────────────────
    /**
     * Converts a simple Markdown string to HTML.
     * Supports: bold, italic, links, line breaks, unordered lists, ordered lists.
     * @param {string} text - Markdown text
     * @returns {string} HTML string
     */
    function parseMarkdown(text) {
        if (!text) return '';
        let html = text
            // Escape HTML
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            // Bold
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            // Italic
            .replace(/\*(.+?)\*/g, '<em>$1</em>')
            // Links
            .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
            // Line breaks
            .replace(/\n/g, '<br>');

        // Simple unordered list support
        html = html.replace(/((?:^|\<br\>)(?:- .+(?:\<br\>|$))+)/g, (match) => {
            const items = match
                .split('<br>')
                .filter(line => line.trim().startsWith('- '))
                .map(line => `<li>${line.trim().substring(2)}</li>`)
                .join('');
            return `<ul>${items}</ul>`;
        });

        return html;
    }

    // ─── Message Rendering ────────────────────────────────────────────────────────

    /**
     * Renders a chat message bubble.
     * @param {HTMLElement} container - The chat area container
     * @param {'alicia'|'user'} sender - Who sent the message
     * @param {string} content - Message text (supports Markdown)
     * @param {Object} [options] - Additional options
     * @param {boolean} [options.animate=true] - Whether to animate entrance
     * @param {boolean} [options.isHTML=false] - If true, content is raw HTML
     * @returns {HTMLElement} The created message element
     */
    UIRenderer.renderMessage = function (container, sender, content, options = {}) {
        const { animate = true, isHTML = false } = options;

        const msgWrapper = document.createElement('div');
        msgWrapper.className = `message ${sender}`;
        if (animate) msgWrapper.classList.add('animate-in');

        // Avatar (only for Alicia)
        if (sender === 'alicia') {
            const avatar = document.createElement('div');
            avatar.className = 'avatar-small';
            avatar.textContent = 'A';
            msgWrapper.appendChild(avatar);
        }

        const bubble = document.createElement('div');
        bubble.className = 'bubble';
        bubble.innerHTML = isHTML ? content : parseMarkdown(content);
        msgWrapper.appendChild(bubble);

        // Timestamp
        const timestamp = document.createElement('div');
        timestamp.className = 'timestamp';
        const now = new Date();
        timestamp.textContent = now.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
        msgWrapper.appendChild(timestamp);

        container.appendChild(msgWrapper);
        _scrollToBottom(container);
        return msgWrapper;
    };

    // ─── Typing Indicator ─────────────────────────────────────────────────────────

    /**
     * Shows or hides the typing indicator.
     * @param {HTMLElement} container - The chat area container
     * @param {boolean} show - Whether to show or hide
     * @returns {HTMLElement|null} The typing indicator element
     */
    UIRenderer.renderTypingIndicator = function (container, show = true) {
        // Remove existing
        const existing = container.querySelector('.typing-indicator-wrapper');
        if (existing) existing.remove();

        if (!show) return null;

        const wrapper = document.createElement('div');
        wrapper.className = 'message alicia typing-indicator-wrapper animate-in';

        const avatar = document.createElement('div');
        avatar.className = 'avatar-small';
        avatar.textContent = 'A';
        wrapper.appendChild(avatar);

        const indicator = document.createElement('div');
        indicator.className = 'typing-indicator';
        for (let i = 0; i < 3; i++) {
            const dot = document.createElement('span');
            dot.className = 'dot';
            indicator.appendChild(dot);
        }
        wrapper.appendChild(indicator);

        container.appendChild(wrapper);
        _scrollToBottom(container);
        return wrapper;
    };

    // ─── Interactive Buttons ──────────────────────────────────────────────────────

    /**
     * Renders a group of interactive buttons.
     * @param {HTMLElement} container - The chat area container
     * @param {Array<{label: string, value: string, primary?: boolean}>} options - Button options
     * @param {Function} callback - Called with the selected option's value
     * @returns {HTMLElement} The button group element
     */
    UIRenderer.renderButtons = function (container, options, callback) {
        const group = document.createElement('div');
        group.className = 'button-group animate-in';

        options.forEach(opt => {
            const btn = document.createElement('button');
            btn.className = `chat-btn${opt.primary ? ' primary' : ''}`;
            btn.textContent = opt.label;
            btn.addEventListener('click', () => {
                // Disable all buttons in this group
                group.querySelectorAll('.chat-btn').forEach(b => {
                    b.disabled = true;
                    b.classList.remove('primary');
                });
                btn.classList.add('selected');
                callback(opt.value, opt.label);
            });
            group.appendChild(btn);
        });

        container.appendChild(group);
        _scrollToBottom(container);
        return group;
    };

    // ─── Progress Bar ─────────────────────────────────────────────────────────────

    /**
     * Updates the onboarding progress bar.
     * @param {HTMLElement} progressContainer - The progress bar wrapper
     * @param {number} step - Current step (1-based)
     * @param {number} totalSteps - Total number of steps
     */
    UIRenderer.renderProgressBar = function (progressContainer, step, totalSteps) {
        if (!progressContainer) return;

        const bar = progressContainer.querySelector('.bar');
        const label = progressContainer.querySelector('.label');

        const pct = Math.round((step / totalSteps) * 100);
        if (bar) bar.style.width = `${pct}%`;
        if (label) label.textContent = `Paso ${step} de ${totalSteps}`;

        // Show/hide based on state
        progressContainer.style.display = step > 0 && step <= totalSteps ? 'block' : 'none';
    };

    // ─── Comparison Table ─────────────────────────────────────────────────────────

    /**
     * Renders a comparison table for insurance providers.
     * @param {HTMLElement} container - The chat area container
     * @param {Array} resultados - Sorted results from ActuarialEngine.compararAseguradoras
     * @returns {HTMLElement} The table wrapper
     */
    UIRenderer.renderComparisonTable = function (container, resultados) {
        const wrapper = document.createElement('div');
        wrapper.className = 'message alicia animate-in';

        const avatarDiv = document.createElement('div');
        avatarDiv.className = 'avatar-small';
        avatarDiv.textContent = 'A';
        wrapper.appendChild(avatarDiv);

        const bubble = document.createElement('div');
        bubble.className = 'bubble comparison-bubble';

        const title = document.createElement('h4');
        title.textContent = '📊 Comparativa de Aseguradoras';
        title.style.marginBottom = '12px';
        title.style.color = '#c8a84e';
        bubble.appendChild(title);

        const tableWrapper = document.createElement('div');
        tableWrapper.className = 'comparison-table-wrapper';

        const table = document.createElement('table');
        table.className = 'comparison-table';

        // Header
        const thead = document.createElement('thead');
        const headerRow = document.createElement('tr');
        const headers = ['Criterio', ...resultados.map((r, i) => `${i === 0 ? '🏆 ' : ''}${r.aseguradora.nombre}`)];
        headers.forEach(h => {
            const th = document.createElement('th');
            th.innerHTML = h;
            headerRow.appendChild(th);
        });
        thead.appendChild(headerRow);
        table.appendChild(thead);

        // Body
        const tbody = document.createElement('tbody');
        const fmt = window.ActuarialEngine ? window.ActuarialEngine.formatCurrency : (v) => `$${v.toLocaleString('es-MX')}`;

        const rows = [
            {
                label: '💰 Saldo al retiro',
                values: resultados.map(r => fmt(r.saldoFinal)),
                highlight: 0
            },
            {
                label: '📈 Tasa garantizada',
                values: resultados.map(r => `${(r.aseguradora.params.tasa_garantizada * 100).toFixed(1)}%`),
                highlight: _indexOfMax(resultados.map(r => r.aseguradora.params.tasa_garantizada))
            },
            {
                label: '💸 Comisión admin',
                values: resultados.map(r => `${(r.aseguradora.params.comision_admin * 100).toFixed(1)}%`),
                highlight: _indexOfMin(resultados.map(r => r.aseguradora.params.comision_admin))
            },
            {
                label: '🛡️ Costo seguro/año',
                values: resultados.map(r => fmt(r.aseguradora.params.costo_seguro_base_anual)),
                highlight: _indexOfMin(resultados.map(r => r.aseguradora.params.costo_seguro_base_anual))
            },
            {
                label: '🏛️ Ahorro fiscal/año',
                values: resultados.map(r => r.fiscal && r.fiscal.ahorroFiscalAnual > 0 ? fmt(r.fiscal.ahorroFiscalAnual) : 'Exento'),
                highlight: 0 // Same for all
            },
            {
                label: '⚠️ Penalización retiro',
                values: resultados.map(r => `${(r.aseguradora.params.penalizacion_retiro * 100).toFixed(0)}%`),
                highlight: _indexOfMin(resultados.map(r => r.aseguradora.params.penalizacion_retiro))
            },
            {
                label: '🔄 Flexibilidad',
                values: resultados.map(r => r.aseguradora.params.flexibilidad),
                highlight: -1
            },
            {
                label: '⭐ Servicio',
                values: resultados.map(r => `${r.aseguradora.params.calificacion_servicio}/5`),
                highlight: _indexOfMax(resultados.map(r => r.aseguradora.params.calificacion_servicio))
            }
        ];

        rows.forEach(row => {
            const tr = document.createElement('tr');
            const labelTd = document.createElement('td');
            labelTd.innerHTML = `<strong>${row.label}</strong>`;
            tr.appendChild(labelTd);

            row.values.forEach((val, i) => {
                const td = document.createElement('td');
                td.textContent = val;
                if (i === row.highlight) td.classList.add('winner');
                tr.appendChild(td);
            });
            tbody.appendChild(tr);
        });

        table.appendChild(tbody);
        tableWrapper.appendChild(table);
        bubble.appendChild(tableWrapper);
        wrapper.appendChild(bubble);
        container.appendChild(wrapper);
        _scrollToBottom(container);
        return wrapper;
    };

    // ─── Projection Chart ─────────────────────────────────────────────────────────

    /**
     * Renders a projection chart using Canvas 2D API.
     * @param {HTMLElement} container - The chat area container
     * @param {Array} resultados - Array of insurer results with projection data
     * @param {string} perfil - 'conservador' | 'moderado' | 'agresivo'
     * @returns {HTMLElement} The chart wrapper
     */
    UIRenderer.renderChart = function (container, resultados, perfil) {
        const wrapper = document.createElement('div');
        wrapper.className = 'message alicia animate-in';

        const avatarDiv = document.createElement('div');
        avatarDiv.className = 'avatar-small';
        avatarDiv.textContent = 'A';
        wrapper.appendChild(avatarDiv);

        const bubble = document.createElement('div');
        bubble.className = 'bubble chart-bubble';

        const title = document.createElement('h4');
        title.textContent = '📈 Proyección del Fondo de Retiro';
        title.style.marginBottom = '8px';
        title.style.color = '#c8a84e';
        bubble.appendChild(title);

        const subtitle = document.createElement('p');
        subtitle.style.fontSize = '0.8rem';
        subtitle.style.color = '#8a9bb5';
        subtitle.style.marginBottom = '12px';
        subtitle.textContent = perfil === 'conservador'
            ? 'Proyección determinística (tasa garantizada)'
            : 'Proyección estocástica — mediana (P50) de 1,000 simulaciones';
        bubble.appendChild(subtitle);

        const chartContainer = document.createElement('div');
        chartContainer.className = 'chart-container';

        const canvas = document.createElement('canvas');
        canvas.width = 700;
        canvas.height = 350;
        canvas.style.width = '100%';
        canvas.style.height = 'auto';
        chartContainer.appendChild(canvas);

        bubble.appendChild(chartContainer);

        // Legend
        const legend = document.createElement('div');
        legend.className = 'chart-legend';
        const colors = ['#5b9bd5', '#c8a84e', '#4caf50'];
        resultados.forEach((r, i) => {
            const item = document.createElement('div');
            item.className = 'legend-item';
            const dot = document.createElement('span');
            dot.className = 'legend-dot';
            dot.style.backgroundColor = colors[i % colors.length];
            item.appendChild(dot);
            const label = document.createElement('span');
            label.textContent = r.aseguradora.nombre;
            item.appendChild(label);
            legend.appendChild(item);
        });
        bubble.appendChild(legend);

        wrapper.appendChild(bubble);
        container.appendChild(wrapper);

        // Draw chart after DOM insertion
        requestAnimationFrame(() => _drawChart(canvas, resultados, colors, perfil));
        _scrollToBottom(container);
        return wrapper;
    };

    /**
     * Draws the projection chart on a canvas.
     * @private
     */
    function _drawChart(canvas, resultados, colors, perfil) {
        const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;
        let cssW = canvas.parentElement ? canvas.parentElement.clientWidth : 340;
        if (!cssW || cssW < 100) cssW = 340; // Fallback
        
        const W = cssW;
        const H = 260; // Fixed reasonable height
        
        canvas.width = W * dpr;
        canvas.height = H * dpr;
        canvas.style.width = '100%';
        canvas.style.height = H + 'px';
        ctx.scale(dpr, dpr);
        
        const padding = { top: 20, right: 20, bottom: 40, left: 60 };
        const plotW = W - padding.left - padding.right;
        const plotH = H - padding.top - padding.bottom;

        let maxVal = 0;
        let maxPeriods = 0;
        resultados.forEach(r => {
            const data = r.proyeccion;
            if (data.length > maxPeriods) maxPeriods = data.length;
            data.forEach(d => {
                if (d.saldo > maxVal) maxVal = d.saldo;
            });
        });
        maxVal *= 1.1; // 10% headroom to keep lines clear of the top

        // Background
        ctx.fillStyle = 'rgba(15, 33, 55, 0.8)';
        ctx.fillRect(0, 0, W, H);

        // Grid lines
        ctx.strokeStyle = 'rgba(138, 155, 181, 0.15)';
        ctx.lineWidth = 0.5;
        const numGridLines = 5;
        for (let i = 0; i <= numGridLines; i++) {
            const y = padding.top + (plotH / numGridLines) * i;
            ctx.beginPath();
            ctx.moveTo(padding.left, y);
            ctx.lineTo(W - padding.right, y);
            ctx.stroke();

            const val = maxVal - (maxVal / numGridLines) * i;
            ctx.fillStyle = '#8a9bb5';
            ctx.font = '10px Inter, sans-serif';
            ctx.textAlign = 'right';
            ctx.fillText(_formatShortCurrency(val), padding.left - 8, y + 4);
        }

        // X-axis labels
        const xStep = Math.ceil(maxPeriods / 5); // Fewer labels to prevent overlap
        ctx.textAlign = 'center';
        ctx.fillStyle = '#8a9bb5';
        ctx.font = '10px Inter, sans-serif';
        for (let i = 0; i < maxPeriods; i += xStep) {
            const x = padding.left + (plotW / (maxPeriods - 1)) * i;
            ctx.fillText(`Año ${i+1}`, x, H - 15);
        }
        
        // Draw confidence bands for stochastic projections
        if (perfil !== 'conservador') {
            resultados.forEach((r, idx) => {
                if (r.estocResults) {
                    const p10 = r.estocResults.p10;
                    const p90 = r.estocResults.p90;
                    if (p10 && p90 && p10.length > 0) {
                        ctx.fillStyle = colors[idx % colors.length] + '15'; // Very transparent
                        ctx.beginPath();
                        // Upper bound (P90)
                        for (let i = 0; i < p90.length; i++) {
                            const x = padding.left + (plotW / (maxPeriods - 1)) * i;
                            const y = padding.top + plotH - (p90[i].saldo / maxVal) * plotH;
                            if (i === 0) ctx.moveTo(x, y);
                            else ctx.lineTo(x, y);
                        }
                        // Lower bound (P10) in reverse
                        for (let i = p10.length - 1; i >= 0; i--) {
                            const x = padding.left + (plotW / (maxPeriods - 1)) * i;
                            const y = padding.top + plotH - (p10[i].saldo / maxVal) * plotH;
                            ctx.lineTo(x, y);
                        }
                        ctx.closePath();
                        ctx.fill();
                    }
                }
            });
        }

        // Draw lines for each insurer
        resultados.forEach((r, idx) => {
            const data = r.proyeccion;
            const color = colors[idx % colors.length];

            ctx.strokeStyle = color;
            ctx.lineWidth = 2.5;
            ctx.lineJoin = 'round';
            ctx.beginPath();

            data.forEach((d, i) => {
                const x = padding.left + (plotW / (maxPeriods - 1)) * i;
                const y = padding.top + plotH - (d.saldo / maxVal) * plotH;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            });
            ctx.stroke();

            // End dot
            if (data.length > 0) {
                const lastX = padding.left + (plotW / (maxPeriods - 1)) * (data.length - 1);
                const lastY = padding.top + plotH - (data[data.length - 1].saldo / maxVal) * plotH;
                ctx.fillStyle = color;
                ctx.beginPath();
                ctx.arc(lastX, lastY, 5, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#0f2137';
                ctx.beginPath();
                ctx.arc(lastX, lastY, 2, 0, Math.PI * 2);
                ctx.fill();
            }
        });

        // X-axis label
        ctx.fillStyle = '#8a9bb5';
        ctx.font = '12px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Horizonte de inversión', W / 2, H - 5);
    }

    /**
     * Formats a large number into a short currency string (K, M).
     * @private
     */
    function _formatShortCurrency(val) {
        if (val >= 1000000) return `$${(val / 1000000).toFixed(1)}M`;
        if (val >= 1000) return `$${(val / 1000).toFixed(0)}K`;
        return `$${val.toFixed(0)}`;
    }

    // ─── Executive Summary ────────────────────────────────────────────────────────

    /**
     * Renders the executive summary card in the chat.
     * @param {HTMLElement} container - The chat area
     * @param {Object} data - Summary data
     * @param {Object} data.usuario - User data
     * @param {Array} data.resultados - Sorted comparison results
     * @param {Object} data.fiscal - Fiscal benefit data
     * @returns {HTMLElement}
     */
    UIRenderer.renderExecutiveSummary = function (container, data) {
        const { usuario, resultados, fiscal } = data;
        const mejor = resultados[0];
        const fmt = window.ActuarialEngine ? window.ActuarialEngine.formatCurrency : (v) => `$${v.toLocaleString('es-MX')}`;

        const wrapper = document.createElement('div');
        wrapper.className = 'message alicia animate-in';

        const avatarDiv = document.createElement('div');
        avatarDiv.className = 'avatar-small';
        avatarDiv.textContent = 'A';
        wrapper.appendChild(avatarDiv);

        const bubble = document.createElement('div');
        bubble.className = 'bubble executive-summary';

        bubble.innerHTML = `
            <h4>📋 Resumen Ejecutivo</h4>
            <div class="summary-grid">
                <div class="summary-metric">
                    <span class="metric-label">Tu edad actual</span>
                    <span class="metric-value">${usuario.edad} años</span>
                </div>
                <div class="summary-metric">
                    <span class="metric-label">Edad de retiro</span>
                    <span class="metric-value">${usuario.retiro} años</span>
                </div>
                <div class="summary-metric">
                    <span class="metric-label">Horizonte</span>
                    <span class="metric-value">${usuario.retiro - usuario.edad} años</span>
                </div>
                <div class="summary-metric">
                    <span class="metric-label">Aportación mensual</span>
                    <span class="metric-value">${fmt(usuario.aportacionMensual)}</span>
                </div>
                <div class="summary-metric">
                    <span class="metric-label">Perfil de riesgo</span>
                    <span class="metric-value">${_capitalizeFirst(usuario.perfil)}</span>
                </div>
                <div class="summary-metric">
                    <span class="metric-label">Art. LISR</span>
                    <span class="metric-value">Art. ${usuario.articulo}</span>
                </div>
            </div>
            <hr style="border-color: rgba(255,255,255,0.1); margin: 12px 0;">
            <div class="summary-highlight">
                <span class="highlight-icon">🏆</span>
                <div>
                    <strong>Mejor opción: ${mejor.aseguradora.nombre}</strong>
                    <p>Saldo proyectado al retiro: <strong class="accent-text">${fmt(mejor.saldoFinal)}</strong></p>
                </div>
            </div>
            <div class="summary-grid" style="margin-top: 10px;">
                <div class="summary-metric small">
                    <span class="metric-label">Ahorro fiscal anual</span>
                    <span class="metric-value accent-text" style="font-size: ${fiscal.ahorroFiscalAnual > 0 ? '1.2rem' : '1rem'}">${fiscal.ahorroFiscalAnual > 0 ? fmt(fiscal.ahorroFiscalAnual) : 'Exento al retiro'}</span>
                </div>
                <div class="summary-metric small">
                    <span class="metric-label">Ahorro fiscal total</span>
                    <span class="metric-value accent-text" style="font-size: ${fiscal.ahorroFiscalTotal > 0 ? '1.2rem' : '1rem'}">${fiscal.ahorroFiscalTotal > 0 ? fmt(fiscal.ahorroFiscalTotal) : 'Exento al retiro'}</span>
                </div>
            </div>
        `;

        wrapper.appendChild(bubble);
        container.appendChild(wrapper);
        _scrollToBottom(container);
        return wrapper;
    };

    // ─── CTA (Call to Action) ─────────────────────────────────────────────────────

    /**
     * Renders the CTA section with calendar and agent buttons.
     * @param {HTMLElement} container - The chat area
     * @returns {HTMLElement}
     */
    UIRenderer.renderCTA = function (container) {
        const wrapper = document.createElement('div');
        wrapper.className = 'message alicia animate-in';

        const avatarDiv = document.createElement('div');
        avatarDiv.className = 'avatar-small';
        avatarDiv.textContent = 'A';
        wrapper.appendChild(avatarDiv);

        const bubble = document.createElement('div');
        bubble.className = 'bubble cta-bubble';

        bubble.innerHTML = `
            <div class="cta-section">
                <h4>🎯 ¿Listo para asegurar tu futuro?</h4>
                <p>Un especialista de Vitalicia puede ayudarte a interpretar estos números y concretar la contratación del plan ideal para ti.</p>
                <div class="cta-buttons">
                    <button class="cta-calendar-btn" id="cta-calendar">
                        <span class="cta-icon">📅</span>
                        <span>Agendar cita con especialista</span>
                    </button>
                    <button class="cta-agent-btn" id="cta-agent">
                        <span class="cta-icon">💬</span>
                        <span>Hablar con un agente ahora</span>
                    </button>
                </div>
            </div>
        `;

        wrapper.appendChild(bubble);
        container.appendChild(wrapper);

        // Add event listeners
        const calBtn = bubble.querySelector('#cta-calendar');
        const agentBtn = bubble.querySelector('#cta-agent');

        calBtn.addEventListener('click', () => {
            _showCalendarModal();
        });

        agentBtn.addEventListener('click', () => {
            _showAgentModal();
        });

        _scrollToBottom(container);
        return wrapper;
    };

    /**
     * Renders the PDF download button.
     * @param {HTMLElement} container - The chat area
     * @param {Function} onDownload - Callback when clicked
     * @returns {HTMLElement}
     */
    UIRenderer.renderPDFButton = function (container, onDownload) {
        const wrapper = document.createElement('div');
        wrapper.className = 'message alicia animate-in';

        const avatarDiv = document.createElement('div');
        avatarDiv.className = 'avatar-small';
        avatarDiv.textContent = 'A';
        wrapper.appendChild(avatarDiv);

        const bubble = document.createElement('div');
        bubble.className = 'bubble';

        const btn = document.createElement('button');
        btn.className = 'pdf-download-btn';
        btn.innerHTML = '<span class="pdf-icon">📄</span> Descargar Reporte PDF';
        btn.addEventListener('click', () => {
            btn.disabled = true;
            btn.innerHTML = '<span class="pdf-icon">⏳</span> Generando PDF...';
            if (onDownload) {
                onDownload().then(() => {
                    btn.innerHTML = '<span class="pdf-icon">✅</span> ¡PDF Descargado!';
                    setTimeout(() => {
                        btn.disabled = false;
                        btn.innerHTML = '<span class="pdf-icon">📄</span> Descargar Reporte PDF';
                    }, 3000);
                }).catch(() => {
                    btn.innerHTML = '<span class="pdf-icon">❌</span> Error al generar';
                    btn.disabled = false;
                });
            }
        });

        bubble.appendChild(btn);
        wrapper.appendChild(bubble);
        container.appendChild(wrapper);
        _scrollToBottom(container);
        return wrapper;
    };

    // ─── Slider Input ─────────────────────────────────────────────────────────────

    /**
     * Renders a slider input for selecting amounts.
     * @param {HTMLElement} container - The chat area
     * @param {Object} config - Slider configuration
     * @param {number} config.min - Minimum value
     * @param {number} config.max - Maximum value
     * @param {number} config.step - Step increment
     * @param {number} config.defaultValue - Default value
     * @param {string} config.label - Label text
     * @param {string} config.format - 'currency' | 'number' | 'age'
     * @param {Function} callback - Called with final value on confirm
     * @returns {HTMLElement}
     */
    UIRenderer.renderSlider = function (container, config, callback) {
        const group = document.createElement('div');
        group.className = 'slider-container animate-in';

        const fmt = config.format === 'currency'
            ? (v) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(v)
            : config.format === 'age'
                ? (v) => `${v} años`
                : (v) => v.toLocaleString('es-MX');

        group.innerHTML = `
            <div class="slider-label">${config.label}</div>
            <div class="slider-value-display">${fmt(config.defaultValue)}</div>
            <input type="range" class="custom-slider" 
                min="${config.min}" max="${config.max}" 
                step="${config.step}" value="${config.defaultValue}">
            <div class="slider-range">
                <span>${fmt(config.min)}</span>
                <span>${fmt(config.max)}</span>
            </div>
            <button class="chat-btn primary slider-confirm">Confirmar</button>
        `;

        const slider = group.querySelector('.custom-slider');
        const display = group.querySelector('.slider-value-display');
        const confirmBtn = group.querySelector('.slider-confirm');

        slider.addEventListener('input', () => {
            display.textContent = fmt(Number(slider.value));
        });

        confirmBtn.addEventListener('click', () => {
            group.querySelectorAll('input, button').forEach(el => el.disabled = true);
            confirmBtn.classList.add('selected');
            callback(Number(slider.value), display.textContent);
        });

        container.appendChild(group);
        _scrollToBottom(container);
        return group;
    };

    // ─── Calendar Modal ───────────────────────────────────────────────────────────

    function _showCalendarModal() {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML = `
            <div class="modal-content glass-modal">
                <button class="modal-close">&times;</button>
                <h3>📅 Agendar cita con especialista</h3>
                <p>Selecciona un horario que te convenga:</p>
                <div class="calendar-slots">
                    <button class="slot-btn">Lunes 7 Jul — 10:00 AM</button>
                    <button class="slot-btn">Lunes 7 Jul — 2:00 PM</button>
                    <button class="slot-btn">Martes 8 Jul — 11:00 AM</button>
                    <button class="slot-btn">Martes 8 Jul — 4:00 PM</button>
                    <button class="slot-btn">Miércoles 9 Jul — 9:00 AM</button>
                    <button class="slot-btn">Miércoles 9 Jul — 3:00 PM</button>
                </div>
                <div class="modal-footer">
                    <p class="modal-note">Un especialista de Vitalicia te contactará por teléfono y correo electrónico.</p>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);
        requestAnimationFrame(() => overlay.classList.add('active'));

        overlay.querySelector('.modal-close').addEventListener('click', () => {
            overlay.classList.remove('active');
            setTimeout(() => overlay.remove(), 300);
        });

        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                overlay.classList.remove('active');
                setTimeout(() => overlay.remove(), 300);
            }
        });

        overlay.querySelectorAll('.slot-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                overlay.querySelectorAll('.slot-btn').forEach(b => b.classList.remove('selected'));
                btn.classList.add('selected');
                setTimeout(() => {
                    overlay.querySelector('.modal-footer').innerHTML = `
                        <div class="booking-success">
                            <span class="success-icon">✅</span>
                            <p><strong>¡Cita agendada!</strong></p>
                            <p>${btn.textContent}</p>
                            <p class="modal-note">Recibirás un correo de confirmación en breve.</p>
                        </div>
                    `;
                }, 500);
            });
        });
    }

    function _showAgentModal() {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML = `
            <div class="modal-content glass-modal">
                <button class="modal-close">&times;</button>
                <div class="agent-connecting">
                    <div class="agent-avatar-large">👨‍💼</div>
                    <h3>Conectando con un especialista...</h3>
                    <div class="connecting-dots">
                        <span class="dot"></span><span class="dot"></span><span class="dot"></span>
                    </div>
                    <p class="modal-note" style="margin-top:16px">Tiempo estimado de espera: <strong>menos de 2 minutos</strong></p>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);
        requestAnimationFrame(() => overlay.classList.add('active'));

        overlay.querySelector('.modal-close').addEventListener('click', () => {
            overlay.classList.remove('active');
            setTimeout(() => overlay.remove(), 300);
        });

        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                overlay.classList.remove('active');
                setTimeout(() => overlay.remove(), 300);
            }
        });

        // Simulate connection after 3s
        setTimeout(() => {
            const content = overlay.querySelector('.agent-connecting');
            if (content) {
                content.innerHTML = `
                    <div class="agent-avatar-large">👨‍💼</div>
                    <h3>Carlos Mendoza</h3>
                    <p class="agent-title">Especialista en Planes de Retiro</p>
                    <p class="modal-note" style="margin-top:12px">Para conectarte en vivo, llama al:</p>
                    <a href="tel:+525512345678" class="phone-link">📞 +52 55 1234 5678</a>
                    <p class="modal-note" style="margin-top:8px">O envía un WhatsApp:</p>
                    <a href="https://wa.me/525512345678" target="_blank" class="whatsapp-link">💬 WhatsApp</a>
                `;
            }
        }, 3000);
    }

    // ─── Helpers ──────────────────────────────────────────────────────────────────

    function _scrollToBottom(container) {
        requestAnimationFrame(() => {
            container.scrollTop = container.scrollHeight;
        });
    }

    function _indexOfMax(arr) {
        return arr.indexOf(Math.max(...arr));
    }

    function _indexOfMin(arr) {
        return arr.indexOf(Math.min(...arr));
    }

    function _capitalizeFirst(str) {
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    UIRenderer.showPrivacyModal = function () {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML = `
            <div class="modal-content glass-modal" style="max-width: 500px; text-align: left; max-height: 80vh; overflow-y: auto;">
                <button class="modal-close">&times;</button>
                <h3 style="margin-bottom: 15px;">🔒 Aviso de Privacidad</h3>
                <p style="font-size: 13px; line-height: 1.6; color: #e8edf2;">
                    En Vitalicia, nos tomamos muy en serio la protección de tus datos personales. La información que proporcionas a través de nuestra asistente virtual (edad, ingresos, capacidad de ahorro) se utiliza exclusivamente en tiempo real para generar tu proyección actuarial y comparativa de Planes Personales de Retiro.
                </p>
                <p style="font-size: 13px; line-height: 1.6; color: #e8edf2;">
                    <strong>1. No almacenamos tus datos:</strong> Todas las variables introducidas se procesan localmente en tu navegador. No guardamos tu salario ni tu edad en nuestras bases de datos.
                </p>
                <p style="font-size: 13px; line-height: 1.6; color: #e8edf2;">
                    <strong>2. Uso de la información:</strong> Los datos se emplean únicamente para calcular los beneficios fiscales bajo la Ley del ISR (Art. 151 y Art. 93) y simular el rendimiento de los fondos mediante modelos estocásticos y determinísticos.
                </p>
                <p style="font-size: 13px; line-height: 1.6; color: #e8edf2;">
                    <strong>3. Confidencialidad:</strong> Tu sesión es privada. Al cerrar la ventana, se descartarán todos los datos simulados. 
                </p>
                <div style="text-align: center; margin-top: 20px;">
                    <button class="chat-btn primary btn-accept" style="width: 100%;">Entendido</button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);
        requestAnimationFrame(() => overlay.classList.add('active'));

        const closeFunc = () => {
            overlay.classList.remove('active');
            setTimeout(() => overlay.remove(), 300);
        };

        overlay.querySelector('.modal-close').addEventListener('click', closeFunc);
        overlay.querySelector('.btn-accept').addEventListener('click', closeFunc);
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeFunc();
        });
    };

    // ─── Expose ───────────────────────────────────────────────────────────────────
    window.UIRenderer = UIRenderer;

})();
