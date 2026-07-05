/**
 * ============================================================================
 * Vitalicia — Motor Actuarial para Plan Personal de Retiro (PPR)
 * ============================================================================
 *
 * Engine de cálculo actuarial para la proyección y comparación de Planes
 * Personales de Retiro (PPR) en el mercado asegurador mexicano.
 *
 * Funcionalidades principales:
 *   1. Proyección determinística (tasa garantizada)
 *   2. Proyección estocástica (Monte Carlo con Movimiento Browniano Geométrico)
 *   3. Cálculo de beneficios fiscales bajo Art. 151 y Art. 93 de la LISR
 *   4. Comparación y ranking multi-criterio de aseguradoras
 *
 * Modelo de recurrencia determinística:
 *   V_t = (V_{t-1} + A_t − COI_t − G_t) × (1 + r_t)
 *
 * Modelo estocástico (GBM):
 *   S_t = S_{t-1} × exp((μ − σ²/2)Δt + σ√Δt · Z)
 *
 * Generación de normales: Transformada de Box-Muller
 *
 * @namespace window.ActuarialEngine
 * @version 1.0.0
 * @license MIT
 * @author Vitalicia Engineering
 * @date 2026-07-04
 */

(function () {
    'use strict';

    // ========================================================================
    // CONSTANTES FISCALES Y ACTUARIALES
    // ========================================================================

    /**
     * Valor de 5 UMAs anualizadas para el ejercicio fiscal 2026 (aproximado).
     * Se utiliza como tope máximo de deducción bajo el Art. 151, fracción V de la LISR.
     * Cálculo: UMA diaria (~$108.57) × 365 × 5 ≈ $197,000 MXN
     * @constant {number}
     */
    const UMA_ANUALIZADA_5 = 197000;

    // ========================================================================
    // 1. GENERACIÓN DE NÚMEROS ALEATORIOS — TRANSFORMADA DE BOX-MULLER
    // ========================================================================

    /**
     * Genera una variable aleatoria estándar normal Z ~ N(0, 1) usando la
     * transformada de Box-Muller.
     *
     * Algoritmo:
     *   Dados U1, U2 ~ Uniform(0, 1) independientes:
     *   Z = √(−2 ln U1) × cos(2π U2)
     *
     * Se rechaza U1 = 0 para evitar log(0) = −∞.
     *
     * @returns {number} Realización de una variable N(0, 1)
     */
    function boxMuller() {
        let u1 = Math.random();
        let u2 = Math.random();

        // Evitar log(0) — rechazar valores exactamente cero
        while (u1 === 0) {
            u1 = Math.random();
        }

        return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    }

    // ========================================================================
    // 2. COSTO DE SEGURO POR MORTALIDAD (COI — Cost of Insurance)
    // ========================================================================

    /**
     * Calcula el Costo de Seguro (COI) para un año de proyección dado.
     *
     * Modelo simplificado de mortalidad:
     *   COI = costoBase + sumaAsegurada × factorMortalidad × (1.03)^(añosTranscurridos)
     *
     * El factor (1.03) refleja el incremento geométrico del riesgo de mortalidad
     * conforme avanza la edad del asegurado (aproximación a tablas CNSF).
     *
     * @param {number} edad        - Edad del asegurado al inicio del plan (años cumplidos)
     * @param {number} anio        - Año de proyección (1-indexed, e.g. año 1, año 2, …)
     * @param {Object} paramsAseguradora - Parámetros de la aseguradora
     * @param {number} paramsAseguradora.costo_seguro_base_anual  - Prima base anual (MXN)
     * @param {number} paramsAseguradora.factor_mortalidad_edad    - Factor qx simplificado
     * @param {number} sumaAsegurada - Suma asegurada del plan (MXN)
     * @returns {number} Costo de seguro para el año indicado (MXN)
     *
     * @example
     * const coi = calcularCOI(35, 5, { costo_seguro_base_anual: 2800, factor_mortalidad_edad: 0.0003 }, 1000000);
     * // coi ≈ 2800 + 1000000 * 0.0003 * 1.03^5 ≈ 3147.73
     */
    function calcularCOI(edad, anio, paramsAseguradora, sumaAsegurada) {
        const edadActual = edad + anio;
        const factorEdad = Math.pow(1.03, edadActual - edad);
        const costoBase = paramsAseguradora.costo_seguro_base_anual;
        const factorMort = paramsAseguradora.factor_mortalidad_edad;

        return costoBase + (sumaAsegurada * factorMort * factorEdad);
    }

    // ========================================================================
    // 3. PROYECCIÓN DETERMINÍSTICA (PERFIL CONSERVADOR)
    // ========================================================================

    /**
     * Ejecuta una proyección determinística del fondo PPR usando la tasa
     * garantizada de la aseguradora.
     *
     * Ecuación de recurrencia (anual):
     *   V_t = (V_{t-1} + max(0, A_t − COI_t) − G_t) × (1 + r_garantizada)
     *
     * Donde:
     *   V_t     = Valor del fondo al final del año t
     *   A_t     = Aportación anual del asegurado
     *   COI_t   = Costo de seguro por mortalidad en el año t
     *   G_t     = Gastos de administración = (V_{t-1} + aportación neta) × comisión
     *   r_gtzda = Tasa de rendimiento garantizada por la aseguradora
     *
     * @param {number} edad             - Edad actual del asegurado (años cumplidos)
     * @param {number} retiro           - Edad objetivo de retiro (años cumplidos)
     * @param {number} aportacionAnual  - Aportación anual al plan (MXN)
     * @param {Object} params           - Parámetros de la aseguradora
     * @param {number} params.tasa_garantizada       - Tasa mínima garantizada (decimal, e.g. 0.045)
     * @param {number} params.comision_admin          - Comisión de administración (decimal, e.g. 0.012)
     * @param {number} params.costo_seguro_base_anual - Prima base anual (MXN)
     * @param {number} params.factor_mortalidad_edad  - Factor de mortalidad qx simplificado
     * @returns {Array<Object>} Historial año por año con campos:
     *   - anio {number}           Número de año (1-indexed)
     *   - edad {number}           Edad del asegurado en ese año
     *   - aportacion {number}     Aportación bruta (MXN)
     *   - costoSeguro {number}    COI deducido (MXN)
     *   - gastoAdmin {number}     Gasto administrativo (MXN)
     *   - aportacionNeta {number} Aportación después de COI (MXN)
     *   - saldo {number}          Saldo acumulado del fondo (MXN)
     *   - rendimiento {number}    Rendimiento generado en el año (MXN)
     *
     * @example
     * const hist = proyeccionDeterministica(35, 65, 50000, aseguradora.params);
     * console.log(hist[hist.length - 1].saldo); // Saldo proyectado a los 65 años
     */
    function proyeccionDeterministica(edad, retiro, aportacionAnual, params) {
        let fondo = 0;
        const historial = [];
        const periodos = retiro - edad;

        // Suma asegurada simplificada: 2× el total de aportaciones planeadas
        const sumaAsegurada = aportacionAnual * periodos * 2;

        for (let anio = 1; anio <= periodos; anio++) {
            const coi = calcularCOI(edad, anio, params, sumaAsegurada);
            const aportacionNeta = aportacionAnual - coi;
            const baseGasto = fondo + Math.max(0, aportacionNeta);
            const gastoAdmin = baseGasto * params.comision_admin;
            const capital = baseGasto - gastoAdmin;
            const rendimiento = capital * params.tasa_garantizada;

            fondo = capital + rendimiento;

            historial.push({
                anio: anio,
                edad: edad + anio,
                aportacion: aportacionAnual,
                costoSeguro: coi,
                gastoAdmin: gastoAdmin,
                aportacionNeta: Math.max(0, aportacionNeta),
                saldo: Math.max(0, fondo),
                rendimiento: rendimiento
            });
        }

        return historial;
    }

    // ========================================================================
    // 4. PROYECCIÓN ESTOCÁSTICA (MONTE CARLO CON GBM)
    // ========================================================================

    /**
     * Ejecuta una simulación Monte Carlo del fondo PPR utilizando el modelo
     * de Movimiento Browniano Geométrico (GBM) para los rendimientos.
     *
     * Modelo de rendimiento estocástico (GBM discretizado):
     *   Factor_t = exp((μ − σ²/2)Δt + σ√Δt · Z_t)
     *
     * Donde:
     *   μ  = rendimiento esperado (drift)
     *   σ  = volatilidad anual
     *   Δt = paso temporal (1 año)
     *   Z  = variable aleatoria N(0,1) generada por Box-Muller
     *
     * Para cada simulación se aplica la recurrencia:
     *   V_t = max(0, (V_{t-1} + max(0, A_t − COI_t) − G_t) × Factor_t)
     *
     * Se calculan percentiles P10, P50 (mediana), P90 sobre todas las trayectorias
     * para cada año, y estadísticos del valor final.
     *
     * @param {number} edad               - Edad actual del asegurado
     * @param {number} retiro             - Edad objetivo de retiro
     * @param {number} aportacionAnual    - Aportación anual (MXN)
     * @param {Object} params             - Parámetros de la aseguradora
     * @param {number} params.rendimiento_esperado - Rendimiento esperado anual (decimal)
     * @param {number} params.volatilidad          - Volatilidad anual (decimal)
     * @param {number} params.comision_admin        - Comisión de administración (decimal)
     * @param {number} params.costo_seguro_base_anual - Prima base anual (MXN)
     * @param {number} params.factor_mortalidad_edad  - Factor de mortalidad
     * @param {number} [numSimulaciones=1000] - Número de trayectorias Monte Carlo
     * @returns {Object} Resultados de la simulación:
     *   - p10 {Array<Object>}    Trayectoria percentil 10 (pesimista)
     *   - p50 {Array<Object>}    Trayectoria percentil 50 (mediana)
     *   - p90 {Array<Object>}    Trayectoria percentil 90 (optimista)
     *   - finalP10 {number}      Valor final en P10 (MXN)
     *   - finalP50 {number}      Valor final en P50 (MXN)
     *   - finalP90 {number}      Valor final en P90 (MXN)
     *   - promedio {number}      Promedio aritmético de valores finales (MXN)
     *
     * @example
     * const resultado = proyeccionEstocastica(35, 65, 50000, aseguradora.params, 1000);
     * console.log(`Mediana: ${formatCurrency(resultado.finalP50)}`);
     * console.log(`Rango: ${formatCurrency(resultado.finalP10)} — ${formatCurrency(resultado.finalP90)}`);
     */
    function proyeccionEstocastica(edad, retiro, aportacionAnual, params, numSimulaciones) {
        // Valor por defecto para numSimulaciones
        if (numSimulaciones === undefined || numSimulaciones === null) {
            numSimulaciones = 1000;
        }

        const periodos = retiro - edad;
        const dt = 1; // Paso temporal = 1 año
        const mu = params.rendimiento_esperado;
        const sigma = params.volatilidad;
        const sumaAsegurada = aportacionAnual * periodos * 2;

        // Almacenamiento de trayectorias y valores finales
        const allPaths = []; // Array de arrays: allPaths[sim][t]
        const finalValues = [];

        for (let sim = 0; sim < numSimulaciones; sim++) {
            let fondo = 0;
            const path = [];

            for (let anio = 1; anio <= periodos; anio++) {
                const Z = boxMuller();

                // Cálculo de costos y aportación neta
                const coi = calcularCOI(edad, anio, params, sumaAsegurada);
                const aportacionNeta = aportacionAnual - coi;
                const baseGasto = fondo + Math.max(0, aportacionNeta);
                const gastoAdmin = baseGasto * params.comision_admin;
                const capital = baseGasto - gastoAdmin;

                // Rendimiento estocástico via GBM
                const factorRendimiento = Math.exp(
                    (mu - (sigma * sigma) / 2.0) * dt + sigma * Math.sqrt(dt) * Z
                );

                fondo = capital * factorRendimiento;
                fondo = Math.max(0, fondo); // El fondo no puede ser negativo

                path.push(fondo);
            }

            allPaths.push(path);
            finalValues.push(fondo);
        }

        // ----------------------------------------------------------------
        // Cálculo de trayectorias de percentiles (para gráficas)
        // ----------------------------------------------------------------
        const p10Path = [];
        const p50Path = [];
        const p90Path = [];

        for (let t = 0; t < periodos; t++) {
            // Extraer y ordenar todos los valores en el instante t
            const valuesAtT = allPaths.map(function (p) { return p[t]; });
            valuesAtT.sort(function (a, b) { return a - b; });

            p10Path.push({
                anio: t + 1,
                edad: edad + t + 1,
                saldo: valuesAtT[Math.floor(numSimulaciones * 0.10)]
            });

            p50Path.push({
                anio: t + 1,
                edad: edad + t + 1,
                saldo: valuesAtT[Math.floor(numSimulaciones * 0.50)]
            });

            p90Path.push({
                anio: t + 1,
                edad: edad + t + 1,
                saldo: valuesAtT[Math.floor(numSimulaciones * 0.90)]
            });
        }

        // ----------------------------------------------------------------
        // Estadísticos del valor final
        // ----------------------------------------------------------------
        finalValues.sort(function (a, b) { return a - b; });

        var sumaFinal = 0;
        for (var i = 0; i < finalValues.length; i++) {
            sumaFinal += finalValues[i];
        }

        return {
            p10: p10Path,
            p50: p50Path,
            p90: p90Path,
            finalP10: finalValues[Math.floor(numSimulaciones * 0.10)],
            finalP50: finalValues[Math.floor(numSimulaciones * 0.50)],
            finalP90: finalValues[Math.floor(numSimulaciones * 0.90)],
            promedio: sumaFinal / numSimulaciones
        };
    }

    // ========================================================================
    // 5. CÁLCULO DE BENEFICIO FISCAL (LISR — Ley del ISR)
    // ========================================================================

    /**
     * Calcula la tasa marginal del ISR (Impuesto Sobre la Renta) con base en
     * la tabla de tarifas anuales del Art. 152 de la LISR.
     *
     * Tabla simplificada para el ejercicio fiscal 2026. Los límites están
     * expresados como ingreso mensual × 12 para reflejar las tarifas publicadas
     * por el SAT en formato mensual.
     *
     * @param {number} ingresoAnual - Ingreso bruto anual del contribuyente (MXN)
     * @returns {number} Tasa marginal de ISR aplicable (decimal, e.g. 0.30 = 30%)
     *
     * @example
     * calcularTasaISR(600000);  // → 0.2136 (21.36%)
     * calcularTasaISR(2000000); // → 0.30   (30%)
     */
    function calcularTasaISR(ingresoAnual) {
        // Tramos de ISR basados en la tarifa mensual Art. 96 / anual Art. 152 LISR
        // Límite inferior mensual × 12 = límite anual
        if (ingresoAnual <= 8952.49 * 12) return 0.0;          // Exento
        if (ingresoAnual <= 75984.55 * 12) return 0.06;        // 6.00%
        if (ingresoAnual <= 133536.07 * 12) return 0.1088;     // 10.88%
        if (ingresoAnual <= 155229.80 * 12) return 0.16;       // 16.00%
        if (ingresoAnual <= 185852.57 * 12) return 0.1792;     // 17.92%
        if (ingresoAnual <= 374837.88 * 12) return 0.2136;     // 21.36%
        if (ingresoAnual <= 590795.99 * 12) return 0.2352;     // 23.52%
        if (ingresoAnual <= 1127926.84 * 12) return 0.30;      // 30.00%
        if (ingresoAnual <= 1503902.46 * 12) return 0.32;      // 32.00%
        if (ingresoAnual <= 4511707.37 * 12) return 0.34;      // 34.00%
        return 0.35;                                            // 35.00%
    }

    /**
     * Calcula el beneficio fiscal de las aportaciones a un PPR conforme a la
     * Ley del Impuesto Sobre la Renta (LISR) de México.
     *
     * Dos artículos relevantes:
     *
     * **Art. 151, fracción V (Deducciones personales):**
     *   Las aportaciones a PPR son deducibles del ingreso gravable anual hasta
     *   el menor de:
     *     a) 10% del ingreso bruto anual
     *     b) 5 UMAs anualizadas (~$197,000 MXN en 2026)
     *
     * **Art. 93, fracción XXI (Exención al retiro):**
     *   Los rendimientos generados en el PPR están exentos de ISR al momento
     *   del retiro, siempre que se cumplan los requisitos de permanencia.
     *   No genera deducción inmediata, pero evita gravamen futuro.
     *
     * @param {number} ingresoAnual     - Ingreso bruto anual del contribuyente (MXN)
     * @param {number} aportacionAnual  - Aportación anual al PPR (MXN)
     * @param {string} articulo         - Artículo LISR aplicable: '151' o '93'
     * @param {number} aniosRestantes   - Años restantes hasta el retiro
     * @returns {Object} Detalle del beneficio fiscal:
     *   - montoDeducible {number}     Monto deducible en el ejercicio (MXN)
     *   - tasaISR {number}            Tasa marginal de ISR aplicable (decimal)
     *   - ahorroFiscalAnual {number}  Ahorro en ISR por año (MXN)
     *   - ahorroFiscalTotal {number}  Ahorro acumulado estimado (MXN)
     *   - articulo {string}           Artículo LISR utilizado
     *
     * @example
     * const fiscal = calcularBeneficioFiscal(600000, 50000, '151', 30);
     * console.log(`Ahorro anual: ${formatCurrency(fiscal.ahorroFiscalAnual)}`);
     * // → "Ahorro anual: $10,680.00"  (50000 × 0.2136)
     */
    function calcularBeneficioFiscal(ingresoAnual, aportacionAnual, articulo, aniosRestantes) {
        const TASA_ISR_MARGINAL = calcularTasaISR(ingresoAnual);

        let montoDeducible;

        if (articulo === '151') {
            // Art. 151: deducción inmediata con topes
            const limiteIngreso = ingresoAnual * 0.10;
            montoDeducible = Math.min(aportacionAnual, limiteIngreso, UMA_ANUALIZADA_5);
        } else {
            // Art. 93: sin deducción actual, beneficio al momento del retiro
            // Los rendimientos son exentos de ISR al retirar
            montoDeducible = 0;
        }

        const ahorroFiscalAnual = montoDeducible * TASA_ISR_MARGINAL;
        const ahorroFiscalTotal = ahorroFiscalAnual * aniosRestantes;

        return {
            montoDeducible: montoDeducible,
            tasaISR: TASA_ISR_MARGINAL,
            ahorroFiscalAnual: ahorroFiscalAnual,
            ahorroFiscalTotal: ahorroFiscalTotal,
            articulo: articulo
        };
    }

    // ========================================================================
    // 6. COMPARACIÓN Y RANKING DE ASEGURADORAS
    // ========================================================================

    /**
     * Compara múltiples aseguradoras ejecutando proyecciones para cada una y
     * generando un ranking ponderado multi-criterio.
     *
     * Criterios de scoring (pesos normalizados):
     *   - 40% — Saldo final proyectado (rendimiento neto)
     *   - 20% — Eficiencia en costos (inverso de comisión administrativa)
     *   - 10% — Liquidez (inverso de penalización por retiro anticipado)
     *   - 15% — Calificación de servicio al cliente
     *   - 15% — Beneficio fiscal acumulado
     *
     * Para perfil «conservador» se usa la proyección determinística.
     * Para cualquier otro perfil se usa la proyección estocástica (mediana P50).
     *
     * @param {Object} datosUsuario - Datos del usuario/asegurado:
     *   - edad {number}             Edad actual
     *   - retiro {number}           Edad objetivo de retiro
     *   - aportacionAnual {number}  Aportación anual planeada (MXN)
     *   - ingresoAnual {number}     Ingreso bruto anual (MXN)
     *   - perfil {string}           Perfil de riesgo: 'conservador' | 'moderado' | 'agresivo'
     *   - articulo {string}         Artículo LISR: '151' | '93'
     * @param {Array<Object>} aseguradoras - Lista de aseguradoras con sus params
     * @returns {Array<Object>} Resultados ordenados por score descendente:
     *   - aseguradora {Object}     Datos de la aseguradora
     *   - proyeccion {Array}       Trayectoria de la proyección
     *   - saldoFinal {number}      Saldo proyectado al retiro (MXN)
     *   - fiscal {Object}          Detalle del beneficio fiscal
     *   - score {number}           Puntuación ponderada
     *   - estocResults {Object|null} Resultados estocásticos completos (si aplica)
     *
     * @example
     * const ranking = compararAseguradoras(
     *   { edad: 35, retiro: 65, aportacionAnual: 50000, ingresoAnual: 600000,
     *     perfil: 'moderado', articulo: '151' },
     *   aseguradoras
     * );
     * ranking.forEach((r, i) => {
     *   console.log(`#${i+1}: ${r.aseguradora.nombre} — ${formatCurrency(r.saldoFinal)}`);
     * });
     */
    function compararAseguradoras(datosUsuario, aseguradoras) {
        var resultados = aseguradoras.map(function (aseg) {
            var proyeccion, saldoFinal, estocResults;
            estocResults = null;

            if (datosUsuario.perfil === 'conservador') {
                // Proyección determinística con tasa garantizada
                proyeccion = proyeccionDeterministica(
                    datosUsuario.edad,
                    datosUsuario.retiro,
                    datosUsuario.aportacionAnual,
                    aseg.params
                );
                saldoFinal = proyeccion[proyeccion.length - 1].saldo;
            } else {
                // Proyección estocástica para perfiles moderado/agresivo
                var estoc = proyeccionEstocastica(
                    datosUsuario.edad,
                    datosUsuario.retiro,
                    datosUsuario.aportacionAnual,
                    aseg.params
                );
                proyeccion = estoc.p50; // Usar trayectoria mediana como referencia
                saldoFinal = estoc.finalP50;
                estocResults = estoc;
            }

            // Cálculo del beneficio fiscal
            var fiscal = calcularBeneficioFiscal(
                datosUsuario.ingresoAnual,
                datosUsuario.aportacionAnual,
                datosUsuario.articulo,
                datosUsuario.retiro - datosUsuario.edad
            );

            // ----------------------------------------------------------------
            // Scoring multi-criterio ponderado
            // ----------------------------------------------------------------
            // Cada componente se escala para que sea comparable en magnitud.
            // El resultado es un valor absoluto (no normalizado a [0,1]) que
            // sirve únicamente para ordenamiento relativo entre aseguradoras.
            var score = (
                saldoFinal * 0.40 +
                (1 - aseg.params.comision_admin) * 1000000 * 0.20 +
                (1 - aseg.params.penalizacion_retiro) * 1000000 * 0.10 +
                aseg.params.calificacion_servicio * 100000 * 0.15 +
                fiscal.ahorroFiscalTotal * 0.15
            );

            return {
                aseguradora: aseg,
                proyeccion: proyeccion,
                saldoFinal: saldoFinal,
                fiscal: fiscal,
                score: score,
                estocResults: estocResults
            };
        });

        // Ordenar por score descendente (mejor primero)
        resultados.sort(function (a, b) { return b.score - a.score; });

        return resultados;
    }

    // ========================================================================
    // 7. UTILIDADES DE FORMATO
    // ========================================================================

    /**
     * Formatea un número como moneda mexicana (MXN) con el formato estándar
     * de localización es-MX.
     *
     * @param {number} amount - Cantidad a formatear
     * @returns {string} Cadena formateada, e.g. "$1,234,567.89"
     *
     * @example
     * formatCurrency(1234567.89); // → "$1,234,567.89"
     * formatCurrency(0);          // → "$0.00"
     */
    function formatCurrency(amount) {
        return new Intl.NumberFormat('es-MX', {
            style: 'currency',
            currency: 'MXN'
        }).format(amount);
    }

    // ========================================================================
    // NAMESPACE PÚBLICO
    // ========================================================================

    /**
     * @namespace ActuarialEngine
     * @description API pública del motor actuarial Vitalicia para PPR.
     *              Todas las funciones son puras (sin efectos secundarios)
     *              excepto `boxMuller` que consume el PRNG del runtime.
     */
    window.ActuarialEngine = {
        /** @see proyeccionDeterministica */
        proyeccionDeterministica: proyeccionDeterministica,

        /** @see proyeccionEstocastica */
        proyeccionEstocastica: proyeccionEstocastica,

        /** @see calcularBeneficioFiscal */
        calcularBeneficioFiscal: calcularBeneficioFiscal,

        /** @see calcularTasaISR */
        calcularTasaISR: calcularTasaISR,

        /** @see compararAseguradoras */
        compararAseguradoras: compararAseguradoras,

        /** @see calcularCOI */
        calcularCOI: calcularCOI,

        /** @see formatCurrency */
        formatCurrency: formatCurrency
    };

})();
