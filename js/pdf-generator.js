/**
 * PDF Generator Module — Vitalicia Report Generator
 * 
 * Uses html2pdf.js (loaded via CDN) to generate a professional
 * PDF report with the user's PPR projection results.
 */

(function () {
    'use strict';

    const PDFGenerator = {};

    /**
     * Generates and downloads a PDF report.
     * @param {Object} data - Report data
     * @param {Object} data.usuario - User data
     * @param {Array} data.resultados - Sorted comparison results
     * @param {Object} data.fiscal - Fiscal benefit data
     * @returns {Promise}
     */
    PDFGenerator.generate = function (data) {
        return new Promise((resolve, reject) => {
            try {
                const reportHTML = _buildReportHTML(data);
                
                // Browsers block html2canvas on file:// protocol (Canvas Tainting Security Error),
                // resulting in a blank PDF. We must use the native print fallback.
                if (window.location.protocol === 'file:') {
                    console.log('Running on local filesystem. Using native print dialog for PDF generation.');
                    _fallbackPrint(reportHTML);
                    resolve();
                    return;
                }
                
                const options = {
                    margin: [10, 10, 10, 10],
                    filename: `Vitalicia_PPR_Proyeccion_${data.usuario.edad}años.pdf`,
                    image: { type: 'jpeg', quality: 0.98 },
                    html2canvas: {
                        scale: 2,
                        useCORS: true,
                        logging: false,
                        scrollY: 0,
                        scrollX: 0,
                        windowWidth: 800
                    },
                    jsPDF: {
                        unit: 'mm',
                        format: 'a4',
                        orientation: 'portrait'
                    },
                    pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
                };

                // Check if html2pdf is loaded
                if (typeof html2pdf === 'undefined') {
                    // Try to load it dynamically
                    const script = document.createElement('script');
                    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
                    script.onload = () => {
                        html2pdf().set(options).from(reportHTML).save().then(() => {
                            resolve();
                        });
                    };
                    script.onerror = () => {
                        // Fallback: open print dialog
                        _fallbackPrint(reportHTML);
                        resolve();
                    };
                    document.head.appendChild(script);
                } else {
                    html2pdf().set(options).from(reportHTML).save().then(() => {
                        resolve();
                    });
                }
            } catch (err) {
                console.error('PDF generation error:', err);
                reject(err);
            }
        });
    };

    /**
     * Builds the HTML content for the PDF report.
     * @private
     */
    function _buildReportHTML(data) {
        const { usuario, resultados, fiscal } = data;
        const fmt = window.ActuarialEngine
            ? window.ActuarialEngine.formatCurrency
            : (v) => `$${Number(v).toLocaleString('es-MX')}`;
        const mejor = resultados[0];
        const today = new Date().toLocaleDateString('es-MX', {
            year: 'numeric', month: 'long', day: 'numeric'
        });

        return `
        <div style="font-family: 'Inter', 'Segoe UI', Arial, sans-serif; color: #1a3a5c; padding: 20px; line-height: 1.6;">
            
            <!-- Cover / Header -->
            <div style="text-align: center; padding: 30px 0 20px; border-bottom: 3px solid #5b9bd5;">
                <h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 28px; color: #1a3a5c; margin: 0;">
                    Vitalicia
                </h1>
                <p style="color: #5b9bd5; font-size: 14px; margin: 5px 0;">Tu futuro financiero, asegurado</p>
                <h2 style="font-size: 20px; color: #1a3a5c; margin: 20px 0 5px;">
                    Proyección Personal de Retiro (PPR)
                </h2>
                <p style="color: #8a9bb5; font-size: 12px;">Reporte generado el ${today}</p>
            </div>

            <!-- User Data Summary -->
            <div style="margin: 20px 0; padding: 15px; background: #f0f4f8; border-radius: 8px;">
                <h3 style="font-size: 16px; color: #1a3a5c; margin: 0 0 10px; border-bottom: 1px solid #d0d8e0; padding-bottom: 8px;">
                    📋 Datos del Análisis
                </h3>
                <table style="width: 100%; font-size: 13px; border-collapse: collapse;">
                    <tr>
                        <td style="padding: 4px 8px; color: #8a9bb5;">Edad actual:</td>
                        <td style="padding: 4px 8px; font-weight: 600;">${usuario.edad} años</td>
                        <td style="padding: 4px 8px; color: #8a9bb5;">Edad de retiro:</td>
                        <td style="padding: 4px 8px; font-weight: 600;">${usuario.retiro} años</td>
                    </tr>
                    <tr>
                        <td style="padding: 4px 8px; color: #8a9bb5;">Ingreso mensual:</td>
                        <td style="padding: 4px 8px; font-weight: 600;">${fmt(usuario.ingresoMensual)}</td>
                        <td style="padding: 4px 8px; color: #8a9bb5;">Horizonte:</td>
                        <td style="padding: 4px 8px; font-weight: 600;">${usuario.retiro - usuario.edad} años</td>
                    </tr>
                    <tr>
                        <td style="padding: 4px 8px; color: #8a9bb5;">Aportación mensual:</td>
                        <td style="padding: 4px 8px; font-weight: 600;">${fmt(usuario.aportacionMensual)}</td>
                        <td style="padding: 4px 8px; color: #8a9bb5;">Perfil:</td>
                        <td style="padding: 4px 8px; font-weight: 600;">${_cap(usuario.perfil)}</td>
                    </tr>
                    <tr>
                        <td style="padding: 4px 8px; color: #8a9bb5;">Aportación anual:</td>
                        <td style="padding: 4px 8px; font-weight: 600;">${fmt(usuario.aportacionAnual)}</td>
                        <td style="padding: 4px 8px; color: #8a9bb5;">Art. LISR:</td>
                        <td style="padding: 4px 8px; font-weight: 600;">Art. ${usuario.articulo}</td>
                    </tr>
                </table>
            </div>

            <!-- Winner Highlight -->
            <div style="margin: 20px 0; padding: 15px; background: linear-gradient(135deg, #1a3a5c, #2a5a8c); border-radius: 8px; color: white;">
                <h3 style="font-size: 16px; margin: 0 0 8px;">🏆 Mejor Opción Recomendada</h3>
                <p style="font-size: 22px; font-weight: 700; color: #c8a84e; margin: 0;">
                    ${mejor.aseguradora.nombre}
                </p>
                <p style="font-size: 14px; margin: 5px 0 0; opacity: 0.9;">
                    Saldo proyectado al retiro: <strong style="color: #c8a84e;">${fmt(mejor.saldoFinal)}</strong>
                </p>
            </div>

            <!-- Comparison Table -->
            <div style="margin: 20px 0;">
                <h3 style="font-size: 16px; color: #1a3a5c; margin: 0 0 10px;">📊 Comparativa de Aseguradoras</h3>
                <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
                    <thead>
                        <tr style="background: #1a3a5c; color: white;">
                            <th style="padding: 8px; text-align: left;">Criterio</th>
                            ${resultados.map((r, i) => `<th style="padding: 8px; text-align: center;">${i === 0 ? '🏆 ' : ''}${r.aseguradora.nombre}</th>`).join('')}
                        </tr>
                    </thead>
                    <tbody>
                        ${_buildTableRow('Saldo al retiro', resultados.map(r => fmt(r.saldoFinal)), 0)}
                        ${_buildTableRow('Tasa garantizada', resultados.map(r => `${(r.aseguradora.params.tasa_garantizada * 100).toFixed(1)}%`))}
                        ${_buildTableRow('Comisión admin', resultados.map(r => `${(r.aseguradora.params.comision_admin * 100).toFixed(1)}%`))}
                        ${_buildTableRow('Costo seguro/año', resultados.map(r => fmt(r.aseguradora.params.costo_seguro_base_anual)))}
                        ${_buildTableRow('Penalización retiro', resultados.map(r => `${(r.aseguradora.params.penalizacion_retiro * 100).toFixed(0)}%`))}
                        ${_buildTableRow('Flexibilidad', resultados.map(r => r.aseguradora.params.flexibilidad))}
                        ${_buildTableRow('Calificación', resultados.map(r => `${r.aseguradora.params.calificacion_servicio}/5`))}
                    </tbody>
                </table>
            </div>

            <!-- Fiscal Benefits -->
            <div style="margin: 20px 0; padding: 15px; background: #f8f6f0; border-left: 4px solid #c8a84e; border-radius: 4px;">
                <h3 style="font-size: 16px; color: #1a3a5c; margin: 0 0 10px;">💰 Beneficios Fiscales (Art. ${usuario.articulo} LISR)</h3>
                <table style="width: 100%; font-size: 13px; border-collapse: collapse;">
                    <tr>
                        <td style="padding: 4px 8px; color: #8a9bb5;">Monto deducible anual:</td>
                        <td style="padding: 4px 8px; font-weight: 600;">${fmt(fiscal.montoDeducible)}</td>
                    </tr>
                    <tr>
                        <td style="padding: 4px 8px; color: #8a9bb5;">Tasa ISR marginal:</td>
                        <td style="padding: 4px 8px; font-weight: 600;">${(fiscal.tasaISR * 100).toFixed(1)}%</td>
                    </tr>
                    <tr>
                        <td style="padding: 4px 8px; color: #8a9bb5;">Ahorro fiscal anual:</td>
                        <td style="padding: 4px 8px; font-weight: 600; color: #4caf50;">${fmt(fiscal.ahorroFiscalAnual)}</td>
                    </tr>
                    <tr>
                        <td style="padding: 4px 8px; color: #8a9bb5;">Ahorro fiscal total (${usuario.retiro - usuario.edad} años):</td>
                        <td style="padding: 4px 8px; font-weight: 600; color: #4caf50;">${fmt(fiscal.ahorroFiscalTotal)}</td>
                    </tr>
                </table>
            </div>

            <!-- Methodology -->
            <div style="margin: 20px 0; padding: 15px; background: #f0f4f8; border-radius: 8px; font-size: 11px; color: #8a9bb5;">
                <h4 style="font-size: 13px; color: #1a3a5c; margin: 0 0 8px;">📐 Metodología</h4>
                <p style="margin: 4px 0;">
                    ${usuario.perfil === 'conservador'
                ? '<strong>Proyección Determinística:</strong> V<sub>t</sub> = (V<sub>t-1</sub> + A<sub>t</sub> − COI<sub>t</sub> − G<sub>t</sub>) × (1 + r<sub>t</sub>)'
                : '<strong>Simulación Monte Carlo (1,000 escenarios):</strong> S<sub>t</sub> = S<sub>t-1</sub> × exp((μ − σ²/2)Δt + σ√Δt·Z), Z ~ N(0,1)'}
                </p>
                <p style="margin: 4px 0;">Los valores mostrados para perfiles moderado/agresivo corresponden a la mediana (P50) de las simulaciones.</p>
                <p style="margin: 4px 0;">Costos de seguro calculados con tablas de mortalidad simplificadas con factor de edad creciente.</p>
            </div>

            <!-- Disclaimer -->
            <div style="margin: 20px 0; padding: 15px; border: 1px solid #d0d8e0; border-radius: 8px; font-size: 10px; color: #8a9bb5;">
                <h4 style="font-size: 12px; color: #1a3a5c; margin: 0 0 8px;">⚠️ Aviso Legal</h4>
                <p style="margin: 4px 0;">
                    Este documento es una proyección financiera con fines informativos y educativos. 
                    Los rendimientos proyectados no garantizan resultados futuros. Los parámetros utilizados 
                    son aproximados y pueden variar según las condiciones del mercado y las políticas 
                    específicas de cada aseguradora. Consulte con un asesor financiero certificado antes 
                    de tomar decisiones de inversión.
                </p>
                <p style="margin: 4px 0;">
                    © ${new Date().getFullYear()} Vitalicia — Todos los derechos reservados.
                </p>
            </div>

            <!-- Contact CTA -->
            <div style="text-align: center; margin: 20px 0; padding: 15px; background: #1a3a5c; border-radius: 8px; color: white;">
                <p style="margin: 0; font-size: 14px;">¿Listo para asegurar tu futuro?</p>
                <p style="margin: 5px 0 0; font-size: 16px; font-weight: 700; color: #c8a84e;">
                    Contacta a un especialista de Vitalicia
                </p>
                <p style="margin: 5px 0 0; font-size: 13px; opacity: 0.8;">📞 +52 55 1234 5678 &nbsp;|&nbsp; 📧 contacto@vitalicia.mx</p>
            </div>
        </div>
        `;
    }

    function _buildTableRow(label, values, highlightIndex) {
        const bgColor = highlightIndex !== undefined ? '#e8f4e8' : 'white';
        return `
            <tr style="border-bottom: 1px solid #e0e0e0;">
                <td style="padding: 6px 8px; font-weight: 500; background: #f8f8f8;">${label}</td>
                ${values.map((v, i) => `<td style="padding: 6px 8px; text-align: center; background: ${i === highlightIndex ? '#e8f4e8' : 'white'}; ${i === highlightIndex ? 'font-weight: 700; color: #2e7d32;' : ''}">${v}</td>`).join('')}
            </tr>
        `;
    }

    function _cap(str) {
        return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
    }

    /**
     * Fallback: opens a print dialog if html2pdf is unavailable.
     * @private
     */
    function _fallbackPrint(html) {
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <html>
            <head>
                <title>Vitalicia — Reporte PPR</title>
                <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:wght@700&display=swap" rel="stylesheet">
                <style>
                    body { margin: 0; padding: 20px; }
                    @media print { body { padding: 0; } }
                </style>
            </head>
            <body>${html}</body>
            </html>
        `);
        printWindow.document.close();
        setTimeout(() => printWindow.print(), 500);
    }

    // ─── Expose ───────────────────────────────────────────────────────────────────
    window.PDFGenerator = PDFGenerator;

})();
