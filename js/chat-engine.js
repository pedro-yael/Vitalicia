/**
 * Chat Engine Module — Vitalicia Conversational State Machine
 * 
 * Implements Alicia's conversational flow as a finite state machine.
 * States guide the user through the onboarding process, collect data,
 * run actuarial calculations, and present results.
 * 
 * States:
 *   WELCOME → PRIVACY → ASK_AGE → ASK_INCOME → HANDLE_INCOME_OBJECTION
 *   → ASK_SAVINGS → ASK_RETIREMENT → ASK_RISK → ASK_FISCAL
 *   → CONFIRM → PROCESSING → RESULTS → CTA
 */

(function () {
    'use strict';

    const TOTAL_ONBOARDING_STEPS = 7; // age, income, savings, retirement, risk, fiscal, confirm

    /**
     * @constructor
     * @param {Object} config
     * @param {HTMLElement} config.chatArea - The chat messages container
     * @param {HTMLElement} config.inputArea - The input area element
     * @param {HTMLElement} config.inputField - The text input element
     * @param {HTMLElement} config.sendBtn - The send button
     * @param {HTMLElement} config.progressBar - The progress bar container
     */
    function ChatEngine(config) {
        this.chatArea = config.chatArea;
        this.inputArea = config.inputArea;
        this.inputField = config.inputField;
        this.sendBtn = config.sendBtn;
        this.progressBar = config.progressBar;

        this.state = 'WELCOME';
        this.userData = {
            edad: null,
            ingresoMensual: null,
            ingresoAnual: null,
            ahorroMensual: null,
            aportacionMensual: null,
            aportacionAnual: null,
            retiro: null,
            perfil: null,
            articulo: null
        };
        this.currentStep = 0;
        this.incomeAttempts = 0;
        this.insurersData = null;

        this._bindEvents();
    }

    /**
     * Binds input events (enter key, send button).
     * @private
     */
    ChatEngine.prototype._bindEvents = function () {
        const self = this;

        this.sendBtn.addEventListener('click', () => {
            const text = self.inputField.value.trim();
            if (text) {
                self.handleUserInput(text);
                self.inputField.value = '';
            }
        });

        this.inputField.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                const text = self.inputField.value.trim();
                if (text) {
                    self.handleUserInput(text);
                    self.inputField.value = '';
                }
            }
        });
    };

    /**
     * Starts the conversation flow.
     */
    ChatEngine.prototype.start = function () {
        const self = this;
        this._disableInput();
        this._loadInsurersData().then(() => {
            self._transitionTo('WELCOME');
        });
    };

    /**
     * Loads insurer parameters from JSON.
     * @private
     * @returns {Promise}
     */
    ChatEngine.prototype._loadInsurersData = function () {
        const self = this;
        return new Promise((resolve) => {
            if (window.InsurersData) {
                self.insurersData = window.InsurersData;
            } else {
                console.error('InsurersData no encontrado en window. Usando datos de respaldo.');
                self.insurersData = _getFallbackInsurers();
            }
            resolve();
        });
    };

    /**
     * Handles text input from the user.
     * @param {string} text - User's text input
     */
    ChatEngine.prototype.handleUserInput = function (text) {
        // Render user message
        window.UIRenderer.renderMessage(this.chatArea, 'user', text);
        this._processInput(text);
    };

    /**
     * Handles button click from the user.
     * @param {string} value - Button value
     * @param {string} label - Button display label
     */
    ChatEngine.prototype.handleButtonClick = function (value, label) {
        // Render user message with the selected option
        window.UIRenderer.renderMessage(this.chatArea, 'user', label);
        this._processInput(value);
    };

    /**
     * Main state transition handler.
     * @private
     * @param {string} nextState - The state to transition to
     */
    ChatEngine.prototype._transitionTo = function (nextState) {
        this.state = nextState;
        const self = this;

        switch (nextState) {
            case 'WELCOME':
                this._disableInput();
                this._showTypingThen(() => {
                    self._aliciaMessage(
                        '¡Hola! 👋 Soy **Alicia**, tu asesora financiera virtual en **Vitalicia**.\n\n' +
                        'Estoy aquí para ayudarte a encontrar el **Plan Personal de Retiro (PPR)** ' +
                        'ideal para ti. Voy a guiarte paso a paso y al final te mostraré una ' +
                        'comparativa personalizada con las mejores opciones del mercado.\n\n' +
                        '¿Empezamos? 🚀'
                    );
                    self._showButtons([
                        { label: '¡Sí, empecemos!', value: 'start', primary: true },
                        { label: '¿Qué es un PPR?', value: 'info_ppr' }
                    ]);
                });
                break;

            case 'INFO_PPR':
                this._disableInput();
                this._showTypingThen(() => {
                    self._aliciaMessage(
                        '📚 Un **Plan Personal de Retiro (PPR)** es un instrumento financiero que te permite:\n\n' +
                        '- **Ahorrar** de forma disciplinada para tu retiro\n' +
                        '- **Deducir impuestos** bajo la Ley del ISR (Art. 151 o 93)\n' +
                        '- **Protegerte** con un seguro de vida incluido\n' +
                        '- **Generar rendimientos** superiores a una cuenta de ahorro tradicional\n\n' +
                        'Es uno de los vehículos más poderosos para construir tu patrimonio a largo plazo. 💰'
                    );
                    setTimeout(() => {
                        self._aliciaMessage('¿Te gustaría comenzar con tu análisis personalizado?');
                        self._showButtons([
                            { label: '¡Sí, empecemos!', value: 'start', primary: true }
                        ]);
                    }, 800);
                });
                break;

            case 'PRIVACY':
                this._disableInput();
                this.currentStep = 0;
                this._updateProgress(0);
                this._showTypingThen(() => {
                    self._aliciaMessage(
                        '🔒 Antes de comenzar, es importante que sepas que tus datos están protegidos.\n\n' +
                        'Puedes consultar nuestro [Aviso de Privacidad](#aviso-privacidad) en cualquier momento. ' +
                        'La información que me compartas se utiliza **exclusivamente** para generar tu proyección ' +
                        'y no será almacenada ni compartida con terceros.\n\n' +
                        '¿Estás de acuerdo en continuar?'
                    );
                    self._showButtons([
                        { label: '✅ De acuerdo, continuar', value: 'agree', primary: true },
                        { label: 'Ver Aviso de Privacidad', value: 'view_privacy' }
                    ]);
                });
                break;

            case 'ASK_AGE':
                this.currentStep = 1;
                this._updateProgress(1);
                this._enableInput('Escribe tu edad...');
                this._showTypingThen(() => {
                    self._aliciaMessage(
                        '¡Perfecto! Empecemos con lo básico. 📝\n\n' +
                        '**¿Cuántos años tienes actualmente?**\n\n' +
                        'Puedes escribir tu edad o usar los botones:'
                    );
                    self._showButtons([
                        { label: '25-30', value: '28' },
                        { label: '31-35', value: '33' },
                        { label: '36-40', value: '38' },
                        { label: '41-50', value: '45' },
                        { label: '51-60', value: '55' }
                    ]);
                });
                break;

            case 'ASK_INCOME':
                this.currentStep = 2;
                this._updateProgress(2);
                this._enableInput('Ej: $25,000');
                this._showTypingThen(() => {
                    self._aliciaMessage(
                        `Excelente, **${self.userData.edad} años**. Tienes un gran horizonte de inversión por delante. 📈\n\n` +
                        '**¿Cuál es tu ingreso mensual bruto (antes de impuestos)?**\n\n' +
                        'Este dato es fundamental para calcular tu **beneficio fiscal real** bajo la Ley del ISR.'
                    );
                    self._showSlider({
                        min: 10000,
                        max: 200000,
                        step: 5000,
                        defaultValue: 30000,
                        label: 'Ingreso mensual bruto',
                        format: 'currency'
                    });
                });
                break;

            case 'HANDLE_INCOME_OBJECTION':
                this._disableInput();
                this._showTypingThen(() => {
                    self._aliciaMessage(
                        '🤝 Entiendo tu preocupación, y es completamente válida. Quiero ser transparente contigo:\n\n' +
                        '**¿Por qué necesito este dato?**\n\n' +
                        '- El **Art. 151 de la LISR** establece que puedes deducir hasta el **10% de tu ingreso bruto anual** ' +
                        'en aportaciones a tu PPR\n' +
                        '- Sin conocer tu ingreso, no puedo calcular el **ahorro fiscal real** que obtendrías, ' +
                        'que puede ser de **miles de pesos al año**\n' +
                        '- También me ayuda a verificar que la aportación recomendada **no desestabilice tus finanzas**\n\n' +
                        '🔐 Tu información **no se almacena** y se usa únicamente para esta simulación.\n\n' +
                        '¿Te gustaría compartir un rango aproximado?'
                    );
                    self._showButtons([
                        { label: '$10K - $20K', value: '15000' },
                        { label: '$20K - $40K', value: '30000' },
                        { label: '$40K - $70K', value: '55000' },
                        { label: '$70K - $100K', value: '85000' },
                        { label: 'Más de $100K', value: '120000' },
                        { label: 'Prefiero no decir', value: 'skip_income' }
                    ]);
                });
                break;

            case 'ASK_SAVINGS':
                this.currentStep = 3;
                this._updateProgress(3);
                this._enableInput('Ej: $5,000');
                this._showTypingThen(() => {
                    const fmtIncome = _formatMXN(self.userData.ingresoMensual);
                    self._aliciaMessage(
                        `Perfecto, registrado: **${fmtIncome}/mes** de ingreso bruto. 📊\n\n` +
                        '**¿Cuánto puedes destinar al ahorro para tu retiro cada mes?**\n\n' +
                        'Una regla de oro es destinar entre el **10% y 15%** de tu ingreso. ' +
                        `Para ti, eso sería entre **${_formatMXN(self.userData.ingresoMensual * 0.10)}** ` +
                        `y **${_formatMXN(self.userData.ingresoMensual * 0.15)}** mensuales.`
                    );
                    const suggestedMin = Math.round(self.userData.ingresoMensual * 0.05 / 500) * 500;
                    const suggestedDefault = Math.round(self.userData.ingresoMensual * 0.10 / 500) * 500;
                    const suggestedMax = Math.round(self.userData.ingresoMensual * 0.30 / 500) * 500;
                    self._showSlider({
                        min: Math.max(500, suggestedMin),
                        max: Math.max(5000, suggestedMax),
                        step: 500,
                        defaultValue: Math.max(1000, suggestedDefault),
                        label: 'Aportación mensual al PPR',
                        format: 'currency'
                    });
                });
                break;

            case 'ASK_RETIREMENT':
                this.currentStep = 4;
                this._updateProgress(4);
                this._disableInput();
                this._showTypingThen(() => {
                    self._aliciaMessage(
                        `Muy bien, **${_formatMXN(self.userData.aportacionMensual)}/mes** es una aportación sólida. 💪\n\n` +
                        '**¿A qué edad te gustaría retirarte?**\n\n' +
                        'La edad estándar es **65 años**, pero puedes elegir diferente:'
                    );
                    self._showButtons([
                        { label: '55 años', value: '55' },
                        { label: '60 años', value: '60' },
                        { label: '65 años (estándar)', value: '65', primary: true },
                        { label: '70 años', value: '70' }
                    ]);
                });
                break;

            case 'ASK_RISK':
                this.currentStep = 5;
                this._updateProgress(5);
                this._disableInput();
                this._showTypingThen(() => {
                    const horizonte = self.userData.retiro - self.userData.edad;
                    let recomendacion = '';
                    if (horizonte > 20) {
                        recomendacion = 'Con **' + horizonte + ' años** de horizonte, podrías considerar un perfil más agresivo para maximizar rendimientos.';
                    } else if (horizonte > 10) {
                        recomendacion = 'Con **' + horizonte + ' años** de horizonte, un perfil moderado suele ser una buena opción.';
                    } else {
                        recomendacion = 'Con **' + horizonte + ' años** de horizonte, un perfil conservador te brindará mayor estabilidad.';
                    }

                    self._aliciaMessage(
                        `Retiro a los **${self.userData.retiro} años** — eso te da un horizonte de **${horizonte} años**. ⏱️\n\n` +
                        '**¿Cuál es tu perfil de riesgo?**\n\n' +
                        recomendacion
                    );
                    self._showButtons([
                        {
                            label: '🛡️ Conservador',
                            value: 'conservador'
                        },
                        {
                            label: '⚖️ Moderado',
                            value: 'moderado'
                        },
                        {
                            label: '🚀 Agresivo',
                            value: 'agresivo'
                        }
                    ]);
                });
                break;

            case 'ASK_FISCAL':
                this.currentStep = 6;
                this._updateProgress(6);
                this._disableInput();
                this._showTypingThen(() => {
                    const perfilEmoji = self.userData.perfil === 'conservador' ? '🛡️' :
                        self.userData.perfil === 'moderado' ? '⚖️' : '🚀';
                    self._aliciaMessage(
                        '¡Excelente! Ahora hablemos de impuestos. ⚖️\n\n' +
                        '¿Cómo prefieres manejar los beneficios fiscales de tu plan?\n\n' +
                        '📄 **Beneficio Inmediato (Art. 151)** — Reduces tus impuestos cada año (te devuelven dinero en tu declaración anual).\n\n' +
                        '📄 **Beneficio Futuro (Art. 93)** — No deduces hoy, pero todo tu fondo y rendimientos estarán 100% libres de impuestos al retirarte.'
                    );
                    self._showButtons([
                        { label: 'Beneficio Inmediato (Art. 151)', value: '151', primary: true },
                        { label: 'Beneficio Futuro (Art. 93)', value: '93' }
                    ]);
                });
                break;

            case 'CONFIRM':
                this.currentStep = 7;
                this._updateProgress(7);
                this._disableInput();
                this._showTypingThen(() => {
                    const d = self.userData;
                    self._aliciaMessage(
                        '📋 **Resumen de tus datos:**\n\n' +
                        `- **Edad actual:** ${d.edad} años\n` +
                        `- **Ingreso mensual:** ${_formatMXN(d.ingresoMensual)}\n` +
                        `- **Aportación mensual:** ${_formatMXN(d.aportacionMensual)}\n` +
                        `- **Edad de retiro:** ${d.retiro} años (${d.retiro - d.edad} años de horizonte)\n` +
                        `- **Perfil de riesgo:** ${_capitalizeFirst(d.perfil)}\n` +
                        `- **Artículo LISR:** Art. ${d.articulo}\n\n` +
                        '¿Es correcta esta información?'
                    );
                    self._showButtons([
                        { label: '✅ Sí, generar proyección', value: 'confirm', primary: true },
                        { label: '✏️ Corregir datos', value: 'restart' }
                    ]);
                });
                break;

            case 'PROCESSING':
                this._disableInput();
                this._updateProgress(0); // Hide progress
                this._showTypingThen(() => {
                    self._aliciaMessage(
                        '⚙️ **Procesando tu proyección...**\n\n' +
                        'Estoy analizando las opciones de **AXA Seguros**, **Seguros Monterrey** y **GNP Seguros** ' +
                        'con los siguientes cálculos:\n\n' +
                        (self.userData.perfil === 'conservador'
                            ? '- 📊 Proyección determinística con tasa garantizada\n'
                            : '- 📊 Simulación Monte Carlo (1,000 escenarios)\n') +
                        '- 💰 Descomposición de prima (inversión + seguro + gastos)\n' +
                        '- 📋 Cálculo de beneficios fiscales (Art. ' + self.userData.articulo + ' LISR)\n' +
                        '- 🏆 Ranking de aseguradoras\n\n' +
                        'Esto tomará un momento...'
                    );
                    // Run calculation
                    setTimeout(() => self._runCalculation(), 2000);
                }, 1500);
                break;

            case 'RESULTS':
                this._disableInput();
                // Results are rendered by _runCalculation
                break;

            case 'CTA':
                this._disableInput();
                this._showTypingThen(() => {
                    self._aliciaMessage(
                        '¡Tu proyección está lista! 🎉\n\n' +
                        'Recuerda que estos números son **proyecciones basadas en supuestos actuariales** y pueden variar. ' +
                        'Un especialista de Vitalicia puede ayudarte a:\n\n' +
                        '- **Interpretar** los resultados en detalle\n' +
                        '- **Ajustar** la estrategia a tu situación particular\n' +
                        '- **Concretar** la contratación del plan ideal\n\n' +
                        '¿Te gustaría hablar con un especialista?'
                    );
                    setTimeout(() => {
                        window.UIRenderer.renderCTA(self.chatArea);
                    }, 500);
                });
                break;

            default:
                console.warn('Unknown state:', nextState);
        }
    };

    /**
     * Processes user input based on the current state.
     * @private
     * @param {string} input - User input value
     */
    ChatEngine.prototype._processInput = function (input) {
        const self = this;

        switch (this.state) {
            case 'WELCOME':
                if (input === 'info_ppr') {
                    this._transitionTo('INFO_PPR');
                } else {
                    this._transitionTo('PRIVACY');
                }
                break;

            case 'INFO_PPR':
                this._transitionTo('PRIVACY');
                break;

            case 'PRIVACY':
                if (input === 'view_privacy') {
                    window.UIRenderer.showPrivacyModal();
                    this._showTypingThen(() => {
                        self._aliciaMessage('Cuando estés listo, confirma para continuar.');
                        self._showButtons([
                            { label: '✅ De acuerdo, continuar', value: 'agree', primary: true }
                        ]);
                    }, 500);
                    return;
                }
                this._transitionTo('ASK_AGE');
                break;

            case 'ASK_AGE':
                const age = parseInt(input);
                if (isNaN(age) || age < 18 || age > 75) {
                    this._showTypingThen(() => {
                        self._aliciaMessage('❌ Por favor, ingresa una edad válida entre **18 y 75 años**.');
                    });
                    return;
                }
                this.userData.edad = age;
                this._transitionTo('ASK_INCOME');
                break;

            case 'ASK_INCOME':
                if (input === 'no' || input === 'prefiero no decir' || input === 'no quiero') {
                    this.incomeAttempts++;
                    if (this.incomeAttempts >= 2) {
                        // Use a default income after multiple refusals
                        this.userData.ingresoMensual = 30000;
                        this.userData.ingresoAnual = 360000;
                        this._showTypingThen(() => {
                            self._aliciaMessage(
                                'Entendido, respeto tu decisión. Usaré un ingreso estimado de **$30,000/mes** para la simulación. ' +
                                'El cálculo fiscal será aproximado. 📊'
                            );
                            setTimeout(() => self._transitionTo('ASK_SAVINGS'), 1000);
                        });
                        return;
                    }
                    this._transitionTo('HANDLE_INCOME_OBJECTION');
                    return;
                }

                const income = _parseAmount(input);
                if (isNaN(income) || income < 1000 || income > 1000000) {
                    this._showTypingThen(() => {
                        self._aliciaMessage('❌ Por favor, ingresa un monto válido. Ejemplo: **25000** o **$25,000**');
                    });
                    return;
                }
                this.userData.ingresoMensual = income;
                this.userData.ingresoAnual = income * 12;
                this._transitionTo('ASK_SAVINGS');
                break;

            case 'HANDLE_INCOME_OBJECTION':
                if (input === 'skip_income') {
                    this.userData.ingresoMensual = 30000;
                    this.userData.ingresoAnual = 360000;
                    this._showTypingThen(() => {
                        self._aliciaMessage(
                            'Sin problema. Usaré un estimado de **$30,000/mes** para la simulación. ' +
                            'Podrás ajustar esto con tu asesor. ✅'
                        );
                        setTimeout(() => self._transitionTo('ASK_SAVINGS'), 1000);
                    });
                    return;
                }
                const objIncome = _parseAmount(input);
                if (!isNaN(objIncome) && objIncome >= 1000) {
                    this.userData.ingresoMensual = objIncome;
                    this.userData.ingresoAnual = objIncome * 12;
                    this._transitionTo('ASK_SAVINGS');
                }
                break;

            case 'ASK_SAVINGS':
                const savings = _parseAmount(input);
                if (isNaN(savings) || savings < 100) {
                    this._showTypingThen(() => {
                        self._aliciaMessage('❌ Por favor, ingresa un monto válido mayor a **$100**.');
                    });
                    return;
                }
                if (savings > this.userData.ingresoMensual * 0.50) {
                    this._showTypingThen(() => {
                        self._aliciaMessage(
                            `⚠️ **${_formatMXN(savings)}** representa más del 50% de tu ingreso. ` +
                            'Te recomiendo ser prudente para no comprometer tus gastos básicos.\n\n' +
                            '¿Deseas ajustar el monto o confirmar?'
                        );
                        self._showButtons([
                            { label: `Confirmar ${_formatMXN(savings)}`, value: String(savings), primary: true },
                            { label: 'Ajustar monto', value: 'readjust' }
                        ]);
                    });
                    // Change state temporarily
                    this.state = 'CONFIRM_SAVINGS';
                    this._pendingSavings = savings;
                    return;
                }
                this.userData.aportacionMensual = savings;
                this.userData.aportacionAnual = savings * 12;
                this._transitionTo('ASK_RETIREMENT');
                break;

            case 'CONFIRM_SAVINGS':
                if (input === 'readjust') {
                    this.state = 'ASK_SAVINGS';
                    this._transitionTo('ASK_SAVINGS');
                    return;
                }
                const confirmedSavings = _parseAmount(input);
                if (!isNaN(confirmedSavings)) {
                    this.userData.aportacionMensual = confirmedSavings;
                    this.userData.aportacionAnual = confirmedSavings * 12;
                    this._transitionTo('ASK_RETIREMENT');
                }
                break;

            case 'ASK_RETIREMENT':
                const retAge = parseInt(input);
                if (isNaN(retAge) || retAge <= this.userData.edad || retAge > 80) {
                    this._showTypingThen(() => {
                        self._aliciaMessage(
                            `❌ La edad de retiro debe ser mayor a tu edad actual (${self.userData.edad}) y menor a 80.`
                        );
                    });
                    return;
                }
                this.userData.retiro = retAge;
                this._transitionTo('ASK_RISK');
                break;

            case 'ASK_RISK':
                if (['conservador', 'moderado', 'agresivo'].includes(input)) {
                    this.userData.perfil = input;
                    this._transitionTo('ASK_FISCAL');
                }
                break;

            case 'ASK_FISCAL':
                if (['151', '93'].includes(input)) {
                    this.userData.articulo = input;
                    this._transitionTo('CONFIRM');
                }
                break;

            case 'CONFIRM':
                if (input === 'restart') {
                    this.currentStep = 0;
                    this._transitionTo('ASK_AGE');
                    return;
                }
                if (input === 'confirm') {
                    this._transitionTo('PROCESSING');
                }
                break;

            default:
                break;
        }
    };

    /**
     * Runs the actuarial calculation and renders results.
     * @private
     */
    ChatEngine.prototype._runCalculation = function () {
        const self = this;

        if (!window.ActuarialEngine) {
            this._aliciaMessage('❌ Error: El motor de cálculo no está disponible. Recarga la página.');
            return;
        }

        try {
            const resultados = window.ActuarialEngine.compararAseguradoras(
                {
                    edad: this.userData.edad,
                    retiro: this.userData.retiro,
                    aportacionAnual: this.userData.aportacionAnual,
                    ingresoAnual: this.userData.ingresoAnual,
                    perfil: this.userData.perfil,
                    articulo: this.userData.articulo
                },
                this.insurersData
            );

            // Store results for PDF
            this._results = resultados;

            // 1. Show success message
            this._aliciaMessage(
                '✅ **¡Análisis completado!**\n\n' +
                `He evaluado **${this.insurersData.length} aseguradoras** considerando:\n` +
                '- Rendimientos proyectados\n' +
                '- Costos de administración y seguro\n' +
                '- Flexibilidad y penalizaciones\n' +
                '- Beneficios fiscales\n\n' +
                'Aquí tienes los resultados:'
            );

            // 2. Render executive summary
            setTimeout(() => {
                const fiscal = window.ActuarialEngine.calcularBeneficioFiscal(
                    self.userData.ingresoAnual,
                    self.userData.aportacionAnual,
                    self.userData.articulo,
                    self.userData.retiro - self.userData.edad
                );

                window.UIRenderer.renderExecutiveSummary(self.chatArea, {
                    usuario: self.userData,
                    resultados: resultados,
                    fiscal: fiscal
                });

                // 3. Render comparison table
                setTimeout(() => {
                    window.UIRenderer.renderComparisonTable(self.chatArea, resultados);

                    // 4. Render chart
                    setTimeout(() => {
                        window.UIRenderer.renderChart(self.chatArea, resultados, self.userData.perfil);

                        // 5. Render PDF download button
                        setTimeout(() => {
                            window.UIRenderer.renderPDFButton(self.chatArea, () => {
                                return self._generatePDF(resultados, fiscal);
                            });

                            // 6. Transition to CTA
                            setTimeout(() => {
                                self._transitionTo('CTA');
                            }, 1500);
                        }, 1000);
                    }, 1000);
                }, 1000);
            }, 800);

        } catch (error) {
            console.error('Calculation error:', error);
            this._aliciaMessage(
                '❌ Hubo un error al procesar tu proyección. Por favor, intenta nuevamente o contacta a soporte.'
            );
        }
    };

    /**
     * Generates and downloads the PDF report.
     * @private
     * @param {Array} resultados - Comparison results
     * @param {Object} fiscal - Fiscal benefit data
     * @returns {Promise}
     */
    ChatEngine.prototype._generatePDF = function (resultados, fiscal) {
        if (window.PDFGenerator) {
            return window.PDFGenerator.generate({
                usuario: this.userData,
                resultados: resultados,
                fiscal: fiscal
            });
        }
        return Promise.reject(new Error('PDF Generator not available'));
    };

    // ─── Helper Methods ───────────────────────────────────────────────────────────

    /**
     * Shows the typing indicator, waits, then executes callback.
     * @private
     */
    ChatEngine.prototype._showTypingThen = function (callback, delay) {
        const self = this;
        delay = delay || 1200 + Math.random() * 800;
        window.UIRenderer.renderTypingIndicator(this.chatArea, true);
        setTimeout(() => {
            window.UIRenderer.renderTypingIndicator(self.chatArea, false);
            callback();
        }, delay);
    };

    /**
     * Sends a message as Alicia.
     * @private
     */
    ChatEngine.prototype._aliciaMessage = function (content, options) {
        return window.UIRenderer.renderMessage(this.chatArea, 'alicia', content, options);
    };

    /**
     * Shows interactive buttons.
     * @private
     */
    ChatEngine.prototype._showButtons = function (options) {
        const self = this;
        window.UIRenderer.renderButtons(this.chatArea, options, (value, label) => {
            self.handleButtonClick(value, label);
        });
    };

    /**
     * Shows a slider input.
     * @private
     */
    ChatEngine.prototype._showSlider = function (config) {
        const self = this;
        window.UIRenderer.renderSlider(this.chatArea, config, (value, displayText) => {
            // Render the selected value as a user message
            window.UIRenderer.renderMessage(self.chatArea, 'user', displayText);
            self._processInput(String(value));
        });
    };

    /**
     * Updates the progress bar.
     * @private
     */
    ChatEngine.prototype._updateProgress = function (step) {
        window.UIRenderer.renderProgressBar(this.progressBar, step, TOTAL_ONBOARDING_STEPS);
    };

    /**
     * Enables the text input area.
     * @private
     */
    ChatEngine.prototype._enableInput = function (placeholder) {
        this.inputArea.classList.remove('disabled');
        this.inputField.disabled = false;
        this.inputField.placeholder = placeholder || 'Escribe tu respuesta...';
        this.inputField.focus();
    };

    /**
     * Disables the text input area.
     * @private
     */
    ChatEngine.prototype._disableInput = function () {
        this.inputArea.classList.add('disabled');
        this.inputField.disabled = true;
        this.inputField.placeholder = 'Selecciona una opción arriba...';
    };

    // ─── Utility Functions ────────────────────────────────────────────────────────

    /**
     * Parses a Mexican peso amount from user input.
     * Accepts: "25000", "$25,000", "25,000", "$25000"
     */
    function _parseAmount(str) {
        if (!str) return NaN;
        const cleaned = str.replace(/[$,\s]/g, '');
        return parseFloat(cleaned);
    }

    function _formatMXN(amount) {
        return new Intl.NumberFormat('es-MX', {
            style: 'currency',
            currency: 'MXN',
            maximumFractionDigits: 0
        }).format(amount);
    }

    function _capitalizeFirst(str) {
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    /**
     * Fallback insurer data if JSON fails to load.
     * @private
     */
    function _getFallbackInsurers() {
        return [
            {
                id: 'axa',
                nombre: 'AXA Seguros',
                logo_emoji: '🔵',
                color: '#00539b',
                params: {
                    tasa_garantizada: 0.045,
                    rendimiento_esperado: 0.085,
                    volatilidad: 0.12,
                    comision_admin: 0.012,
                    costo_seguro_base_anual: 2800,
                    factor_mortalidad_edad: 0.0003,
                    penalizacion_retiro: 0.03,
                    flexibilidad: 'Alta',
                    calificacion_servicio: 4.5
                }
            },
            {
                id: 'monterrey',
                nombre: 'Seguros Monterrey',
                logo_emoji: '🟢',
                color: '#006341',
                params: {
                    tasa_garantizada: 0.040,
                    rendimiento_esperado: 0.078,
                    volatilidad: 0.10,
                    comision_admin: 0.015,
                    costo_seguro_base_anual: 3200,
                    factor_mortalidad_edad: 0.00035,
                    penalizacion_retiro: 0.05,
                    flexibilidad: 'Media',
                    calificacion_servicio: 4.2
                }
            },
            {
                id: 'gnp',
                nombre: 'GNP Seguros',
                logo_emoji: '🟠',
                color: '#ff6600',
                params: {
                    tasa_garantizada: 0.042,
                    rendimiento_esperado: 0.082,
                    volatilidad: 0.11,
                    comision_admin: 0.013,
                    costo_seguro_base_anual: 2500,
                    factor_mortalidad_edad: 0.00028,
                    penalizacion_retiro: 0.04,
                    flexibilidad: 'Alta',
                    calificacion_servicio: 4.4
                }
            }
        ];
    }

    // ─── Expose ───────────────────────────────────────────────────────────────────
    window.ChatEngine = ChatEngine;

})();
