const mathColor = (tokenName) => getComputedStyle(document.documentElement).getPropertyValue(tokenName).trim();
const config = {
    title: "Lengte vergelijken",
    context: "Twee kaarsen worden tegelijk aangestoken. Kaars A begint langer, maar brandt sneller op dan kaars B.",
    xLabel: "Tijd",
    xUnit: "uur",
    yLabel: "Lengte",
    yUnit: "cm",
    questionX: "Bij welke waarde van tijd zijn de uitkomsten gelijk?",
    questionY: "Welke waarde heeft lengte dan?",
    equations: {
        a: { slope: -2, intercept: 30 },
        b: { slope: -1, intercept: 24 },
    },
    bounds: { xMin: 0, xMax: 8, xStep: 1, yMin: 0, yMax: 20, yStep: 4 },
    tableX: [0, 4, 8],
    intersection: { x: 6, y: 18 },
};

const candles = {
    a: { name: "A", formula: "Lengte (cm) = 30 - 2 × tijd (uur)", color: mathColor("--wiskunde-grafiek-contrast"), points: [], line: [], equation: { slope: -2, intercept: 30 } },
    b: { name: "B", formula: "Lengte (cm) = 24 - 1 × tijd (uur)", color: mathColor("--wiskunde-blauw"), points: [], line: [], equation: { slope: -1, intercept: 24 } },
};

const chartStatus = document.querySelector("#chart-status");
const teacherStatus = document.querySelector("#teacher-status");
const chartElement = document.querySelector("#candle-chart");
const lineButton = document.querySelector("#draw-line");
let activeSeries = "a";
let candleChart;

function showMessage(element, message, type = "") {
    element.textContent = message;
    element.classList.remove("success", "error");
    if (type) {
        element.classList.add(type);
    }
}

function formatNumber(value) {
    return new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 2 }).format(value);
}

function formatAxisLabel(label, unit) {
    return unit ? `${label} (${unit})` : label;
}

function resetAnswerFeedback() {
    for (const id of ["hours", "length"]) {
        const feedback = document.querySelector(`#feedback-${id}`);
        feedback.textContent = "";
        feedback.classList.remove("correct", "incorrect");
        feedback.removeAttribute("aria-label");
        document.querySelector(`#answer-${id}`).value = "";
    }
}

function checkAnswer(input, feedback, expected) {
    const value = input.value.trim();
    feedback.textContent = "";
    feedback.classList.remove("correct", "incorrect");
    feedback.removeAttribute("aria-label");

    if (value === "") {
        return;
    }

    const numericValue = Number(value);
    const isCorrect = Number.isFinite(numericValue)
        && Math.abs(numericValue - expected) <= 1e-8 * Math.max(1, Math.abs(expected));
    feedback.textContent = isCorrect ? "✓" : "✗";
    feedback.classList.add(isCorrect ? "correct" : "incorrect");
    feedback.setAttribute("aria-label", isCorrect ? "Goed antwoord" : "Niet goed");
}

function evaluateExpression(expression, xValue = 0, allowX = false) {
    const normalized = expression
        .toLowerCase()
        .replace(/,/g, ".")
        .replace(/[×·]/g, "*")
        .replace(/−/g, "-")
        .replace(/÷/g, "/")
        .replace(/\s+/g, "");
    const tokens = normalized.match(/\d+(?:\.\d+)?|x|[()+\-*/]/g);
    if (!tokens || tokens.join("") !== normalized || (!allowX && normalized.includes("x"))) {
        throw new Error("Gebruik getallen, x, haakjes en de bewerkingen +, −, × of ÷.");
    }

    let position = 0;

    function parseExpression() {
        let result = parseTerm();
        while (tokens[position] === "+" || tokens[position] === "-") {
            const operator = tokens[position++];
            const right = parseTerm();
            result = operator === "+" ? result + right : result - right;
        }
        return result;
    }

    function parseTerm() {
        let result = parseFactor();
        while (true) {
            const token = tokens[position];
            if (token === "*" || token === "/") {
                position++;
                const right = parseFactor();
                if (token === "/" && right === 0) {
                    throw new Error("Delen door nul kan niet.");
                }
                result = token === "*" ? result * right : result / right;
            } else if (token === "x" || token === "(" || (token && /^\d/.test(token))) {
                result *= parseFactor();
            } else {
                return result;
            }
        }
    }

    function parseFactor() {
        const token = tokens[position++];
        if (token === "+" || token === "-") {
            const value = parseFactor();
            return token === "-" ? -value : value;
        }
        if (token === "(") {
            const value = parseExpression();
            if (tokens[position++] !== ")") {
                throw new Error("Controleer of je haakjes goed hebt gesloten.");
            }
            return value;
        }
        if (token === "x") {
            if (!allowX) {
                throw new Error("Gebruik in een berekening alleen getallen en bewerkingen.");
            }
            return xValue;
        }
        if (token === undefined || token === ")") {
            throw new Error("Controleer of je berekening compleet is.");
        }
        return Number(token);
    }

    const result = parseExpression();
    if (position !== tokens.length || !Number.isFinite(result)) {
        throw new Error("Controleer de volgorde van getallen en bewerkingen.");
    }
    return result;
}

function splitMeasure(value) {
    const trimmed = value.trim();
    const withUnit = trimmed.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
    const label = (withUnit ? withUnit[1] : trimmed).trim();
    if (!label) {
        throw new Error("Elke formule moet een naam voor de grootheid bevatten.");
    }
    return { label, unit: withUnit ? withUnit[2].trim() : "" };
}

function parseLinearFormula(formula) {
    const sides = formula.split("=");
    if (sides.length !== 2 || !sides[0].trim() || !sides[1].trim()) {
        throw new Error("Gebruik de vorm: grootheid (eenheid) = startwaarde + factor × grootheid (eenheid).");
    }

    const output = splitMeasure(sides[0]);
    const variableMatch = sides[1].trim().match(/^(.*?)(?:\s*([x×*])\s*|\s+)([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9 _-]*(?:\s*\([^()]*\))?)$/u);
    if (!variableMatch || !variableMatch[1].trim()) {
        throw new Error("Zet de horizontale grootheid achter de factor, bijvoorbeeld: Verdiensten (euro) = 5 + 2,50 × aantal uren (uur).");
    }
    const input = splitMeasure(variableMatch[3]);
    const expression = variableMatch[1].trim();
    const terms = expression.match(/^([+-]?\s*\d+(?:[.,]\d+)?)\s*([+-])\s*(\d+(?:[.,]\d+)?)$/);
    if (terms) {
        const intercept = evaluateExpression(terms[1]);
        const factor = evaluateExpression(terms[3]) * (terms[2] === "-" ? -1 : 1);
        return { slope: factor, intercept, output, input };
    }
    if (/^[+-]?\s*\d+(?:[.,]\d+)?$/.test(expression)) {
        return { slope: evaluateExpression(expression), intercept: 0, output, input };
    }
    throw new Error("Gebruik een vaste startwaarde en een getal als factor, bijvoorbeeld: Verdiensten (euro) = 5 + 2,50 × aantal uren (uur).");
}

function parseFormulaEntry(value, fallbackLabel) {
    const match = value.match(/^\s*([^:=]+?)\s*:\s*(.+)$/);
    if (!match || !match[2].includes("=")) {
        return { name: fallbackLabel, expression: value };
    }
    const label = match[1].trim();
    if (!label) {
        throw new Error("Vul een label in vóór de dubbele punt.");
    }
    return { name: label, expression: match[2].trim() };
}

function niceStep(rawStep) {
    if (!Number.isFinite(rawStep) || rawStep <= 0) {
        return 1;
    }
    const power = 10 ** Math.floor(Math.log10(rawStep));
    const normalized = rawStep / power;
    const multiplier = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 4 ? 4 : normalized <= 5 ? 5 : 10;
    return multiplier * power;
}

function makeAxisBounds(low, high, targetIntervals = 8) {
    const step = Math.max(1, Math.ceil(niceStep((high - low) / targetIntervals)));
    const min = Math.floor(low / step) * step;
    const max = Math.ceil(high / step) * step;
    return { min, max: max > min ? max : min + step, step };
}

function getMiddleTableValue(bounds) {
    const intervalCount = Math.round((bounds.max - bounds.min) / bounds.step);
    const midpoint = (bounds.min + bounds.max) / 2;
    const ticks = Array.from({ length: intervalCount + 1 }, (_, index) => {
        const value = Number((bounds.min + index * bounds.step).toPrecision(12));
        return { value, isInteger: Math.abs(value - Math.round(value)) < 1e-9 };
    });
    const integerTicks = ticks.filter((tick) => tick.isInteger);
    const candidates = integerTicks.length > 0 ? integerTicks : ticks;
    return candidates.reduce((best, tick) => {
        const distance = Math.abs(tick.value - midpoint);
        const bestDistance = Math.abs(best.value - midpoint);
        return distance < bestDistance || (distance === bestDistance && tick.value < best.value) ? tick : best;
    }).value;
}

function getAssignmentFromInputs() {
    const read = (id) => document.querySelector(`#${id}`).value.trim();
    const formulas = { a: read("teacher-formula-a"), b: read("teacher-formula-b") };
    const entries = {
        a: parseFormulaEntry(formulas.a, "A"),
        b: parseFormulaEntry(formulas.b, "B"),
    };
    const equations = {
        a: parseLinearFormula(entries.a.expression),
        b: parseLinearFormula(entries.b.expression),
    };
    const first = equations.a;
    const second = equations.b;
    const sameMeasure = (left, right) => left.label.toLocaleLowerCase("nl-NL") === right.label.toLocaleLowerCase("nl-NL")
        && left.unit.toLocaleLowerCase("nl-NL") === right.unit.toLocaleLowerCase("nl-NL");
    if (!sameMeasure(first.output, second.output)) {
        throw new Error("De formules moeten dezelfde verticale grootheid en eenheid gebruiken.");
    }
    if (!sameMeasure(first.input, second.input)) {
        throw new Error("De formules moeten dezelfde horizontale grootheid en eenheid gebruiken.");
    }
    const xLabel = first.input.label;
    const xUnit = first.input.unit;
    const yLabel = first.output.label;
    const yUnit = first.output.unit;
    const next = {
        context: read("teacher-context"),
        title: `${yLabel} vergelijken`,
        xLabel,
        xUnit,
        yLabel,
        yUnit,
        questionX: `Bij welke waarde van ${xLabel} zijn de uitkomsten gelijk?`,
        questionY: `Welke waarde heeft ${yLabel} dan?`,
        names: { a: entries.a.name, b: entries.b.name },
        formulas,
        equations,
    };
    if (!next.context) {
        throw new Error("Vul de context van de opdracht in.");
    }
    const slopeDifference = next.equations.a.slope - next.equations.b.slope;
    if (Math.abs(slopeDifference) < 1e-10) {
        throw new Error("De formules hebben dezelfde richtingscoëfficiënt. Kies formules met één snijpunt.");
    }
    next.intersectionX = (next.equations.b.intercept - next.equations.a.intercept) / slopeDifference;
    next.intersectionY = next.equations.a.slope * next.intersectionX + next.equations.a.intercept;
    if (!Number.isFinite(next.intersectionX) || !Number.isFinite(next.intersectionY)
        || Math.abs(next.intersectionX) > 1e7 || Math.abs(next.intersectionY) > 1e7) {
        throw new Error("Het snijpunt ligt te ver buiten het bereik. Kies andere formules.");
    }
    return next;
}

function calculateBounds(next) {
    const intersectionX = next.intersectionX;
    const xPadding = Math.max(1, Math.abs(intersectionX) * 0.08);
    const xLow = intersectionX < 0 ? intersectionX - xPadding : 0;
    const xHigh = intersectionX >= 0 ? Math.max(1, intersectionX * 1.6) : 0;
    const xBounds = makeAxisBounds(xLow, xHigh, 8);
    const tableX = [
        xBounds.min,
        getMiddleTableValue(xBounds),
        xBounds.max,
    ];
    const yValues = [0, next.intersectionY];
    for (const equation of Object.values(next.equations)) {
        for (const xValue of tableX) {
            yValues.push(equation.intercept + equation.slope * xValue);
        }
    }
    const yLowValue = Math.min(...yValues);
    const yHighValue = Math.max(...yValues);
    const yPadding = Math.max(1, (yHighValue - yLowValue) * 0.06);
    const yLow = yLowValue < 0 ? yLowValue - yPadding : 0;
    const yBounds = makeAxisBounds(yLow, yHighValue + yPadding, 7);
    next.bounds = {
        xMin: xBounds.min,
        xMax: xBounds.max,
        xStep: xBounds.step,
        yMin: yBounds.min,
        yMax: yBounds.max,
        yStep: yBounds.step,
    };
    next.tableX = tableX;
}

function updateFormulaDisplay(id, formula) {
    const target = document.querySelector(`[data-formula="${id}"]`);
    target.textContent = parseFormulaEntry(formula, "").expression;
}

function updateTableAndLabels() {
    document.querySelector("#assignment-title").textContent = config.title;
    document.querySelector("#assignment-context").textContent = config.context;
    document.querySelector("#question-x").textContent = config.questionX;
    document.querySelector("#question-y").textContent = config.questionY;
    document.querySelector("#answer-x-unit").textContent = config.xUnit;
    document.querySelector("#answer-y-unit").textContent = config.yUnit;

    for (const id of ["a", "b"]) {
        document.querySelectorAll(`[data-name="${id}"]`).forEach((element) => {
            element.textContent = candles[id].name;
        });
        document.querySelector(`[data-name-short="${id}"]`).textContent = candles[id].name;
        document.querySelector(`.series-select[data-series="${id}"]`).textContent = `Punten ${candles[id].name}`;
        const card = document.querySelector(`.table-card[data-series="${id}"]`);
        card.querySelector("caption").textContent = `Waardentabel voor ${candles[id].name}`;
        card.querySelectorAll(".x-heading").forEach((element) => {
            element.textContent = formatAxisLabel(config.xLabel, config.xUnit);
        });
        card.querySelectorAll(".y-heading").forEach((element) => {
            element.textContent = formatAxisLabel(config.yLabel, config.yUnit);
        });
        card.querySelectorAll(".x-value").forEach((element) => {
            const index = Number(element.dataset.index);
            element.textContent = formatNumber(config.tableX[index]);
        });
        card.querySelectorAll(".table-input").forEach((input, index) => {
            const xValue = config.tableX[index];
            const label = `${config.yLabel} van ${candles[id].name} bij ${config.xLabel.toLowerCase()} ${formatNumber(xValue)}${config.xUnit ? ` ${config.xUnit}` : ""}`;
            input.setAttribute("aria-label", label);
            input.previousElementSibling.textContent = label;
        });
        document.querySelector(`.calculation-label[for="calculation-${id}"]`).textContent = `Berekening bij formule van ${candles[id].name}`;
        updateFormulaDisplay(id, candles[id].formula);
        candles[id].points = [];
        candles[id].line = [];
        candles[id].equation = null;
        card.querySelectorAll(".table-input").forEach((input) => { input.value = ""; });
    }

    document.querySelector(".x-axis-label").textContent = formatAxisLabel(config.xLabel, config.xUnit);
    document.querySelector(".y-axis-label").textContent = formatAxisLabel(config.yLabel, config.yUnit);
    chartElement.setAttribute("aria-label", `Assenstelsel voor ${config.yLabel.toLowerCase()} bij ${config.xLabel.toLowerCase()}`);
    document.querySelectorAll(".calculation-input").forEach((input) => { input.value = ""; });
    document.querySelectorAll(".calculation-result").forEach((output) => { output.textContent = ""; output.classList.remove("error"); });
    resetAnswerFeedback();
    document.querySelector("#answer-text").value = "";
}

function updateLineButton() {
    lineButton.disabled = candles[activeSeries].points.length < 2
        || new Set(candles[activeSeries].points.map((point) => point.x)).size < 2;
    lineButton.textContent = `Teken een rechte lijn voor ${candles[activeSeries].name}`;
}

function fitLine(points) {
    const meanX = points.reduce((sum, point) => sum + point.x, 0) / points.length;
    const meanY = points.reduce((sum, point) => sum + point.y, 0) / points.length;
    const varianceX = points.reduce((sum, point) => sum + (point.x - meanX) ** 2, 0);
    if (varianceX === 0) {
        return null;
    }
    const covariance = points.reduce((sum, point) => sum + (point.x - meanX) * (point.y - meanY), 0);
    const slope = covariance / varianceX;
    return { slope, intercept: meanY - slope * meanX };
}

function updatePlotDatasets() {
    if (!candleChart) {
        return;
    }
    candleChart.data.datasets[0].data = candles.a.line;
    candleChart.data.datasets[1].data = candles.a.points;
    candleChart.data.datasets[2].data = candles.b.line;
    candleChart.data.datasets[3].data = candles.b.points;
    candleChart.data.datasets[4].data = getIntersection();
    candleChart.update();
}

function getIntersection() {
    if (!candles.a.equation || !candles.b.equation) {
        return [];
    }
    const slopeDifference = candles.a.equation.slope - candles.b.equation.slope;
    if (slopeDifference === 0) {
        return [];
    }
    const x = (candles.b.equation.intercept - candles.a.equation.intercept) / slopeDifference;
    const y = candles.a.equation.slope * x + candles.a.equation.intercept;
    const { xMin, xMax, yMin, yMax } = config.bounds;
    return x >= xMin && x <= xMax && y >= yMin && y <= yMax ? [{ x, y }] : [];
}

function initializeChart() {
    if (typeof Chart === "undefined") {
        showMessage(chartStatus, "Het assenstelsel kon niet worden geladen. Controleer je internetverbinding en laad de pagina opnieuw.", "error");
        return;
    }

    const axisLabels = {
        id: "axisLabels",
        afterDraw(chart) {
            const { ctx, chartArea } = chart;
            if (!chartArea) {
                return;
            }
            ctx.save();
            ctx.fillStyle = mathColor("--wiskunde-tekst");
            ctx.font = '600 13px "DM Sans", Arial, sans-serif';
            ctx.textAlign = "right";
            ctx.textBaseline = "top";
            ctx.fillText(document.querySelector(".x-axis-label").textContent, chartArea.right, chartArea.bottom + 34);
            ctx.textAlign = "left";
            ctx.textBaseline = "bottom";
            ctx.fillText(document.querySelector(".y-axis-label").textContent, chartArea.left, chartArea.top - 8);
            ctx.font = 'italic 16px "Manrope", Arial, sans-serif';
            ctx.textBaseline = "top";
            ctx.fillText("O", chartArea.left - 18, chartArea.bottom + 5);
            ctx.restore();
        },
    };
    let fitUpdateScheduled = false;
    const fitDiagram = {
        id: "fitDiagram",
        afterLayout(chart) {
            const { chartArea } = chart;
            const wrapper = chart.canvas.parentElement;
            if (!chartArea || !wrapper) {
                return;
            }
            const xScale = chart.scales.x;
            const yScale = chart.scales.y;
            const xIntervals = (xScale.max - xScale.min) / xScale.options.ticks.stepSize;
            const yIntervals = (yScale.max - yScale.min) / yScale.options.ticks.stepSize;
            const padding = chart.options.layout.padding;
            const extraHorizontalPadding = (padding.left - 4) + (padding.right - 28);
            const horizontalOverhead = wrapper.clientWidth - chartArea.width - extraHorizontalPadding;
            const verticalOverhead = wrapper.clientHeight - chartArea.height;
            const availableWidth = Math.max(180, wrapper.parentElement.clientWidth - horizontalOverhead);
            const maxHeight = Math.min(620, Math.max(260, window.innerHeight * 0.55));
            const availableHeight = Math.max(180, maxHeight - verticalOverhead);
            const cellSize = Math.min(availableWidth / xIntervals, availableHeight / yIntervals);
            const plotWidth = cellSize * xIntervals;
            const height = Math.round(cellSize * yIntervals + verticalOverhead);
            const extraPadding = Math.max(0, (wrapper.clientWidth - horizontalOverhead - plotWidth) / 2);
            const leftPadding = Math.round(4 + extraPadding);
            const rightPadding = Math.round(28 + extraPadding);
            const paddingChanged = Math.abs(padding.left - leftPadding) > 1 || Math.abs(padding.right - rightPadding) > 1;
            if (paddingChanged) {
                padding.left = leftPadding;
                padding.right = rightPadding;
            }
            wrapper.style.removeProperty("width");
            wrapper.style.removeProperty("margin-inline");
            if (Math.abs(wrapper.clientHeight - height) > 1) {
                wrapper.style.height = `${height}px`;
            }
            if (paddingChanged && !fitUpdateScheduled) {
                fitUpdateScheduled = true;
                requestAnimationFrame(() => {
                    fitUpdateScheduled = false;
                    chart.update("none");
                });
            }
        },
    };

    candleChart = new Chart(chartElement, {
        type: "scatter",
        data: {
            datasets: [
                { label: "", data: [], borderColor: candles.a.color, backgroundColor: candles.a.color, pointRadius: 0, borderWidth: 3, showLine: true, tension: 0 },
                { label: "", data: [], borderColor: candles.a.color, backgroundColor: candles.a.color, pointRadius: 6, pointHoverRadius: 8, showLine: false },
                { label: "", data: [], borderColor: candles.b.color, backgroundColor: candles.b.color, pointRadius: 0, borderWidth: 3, showLine: true, tension: 0 },
                { label: "", data: [], borderColor: candles.b.color, backgroundColor: candles.b.color, pointRadius: 6, pointHoverRadius: 8, showLine: false },
                { label: "Snijpunt", data: [], borderColor: mathColor("--wiskunde-tekst"), backgroundColor: mathColor("--wiskunde-opdracht"), pointRadius: 8, pointHoverRadius: 10, borderWidth: 2, showLine: false },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 180 },
            layout: { padding: { top: 30, right: 28, bottom: 34, left: 4 } },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label(context) {
                            return `${context.dataset.label}: (${formatNumber(context.parsed.x)} ${config.xUnit}, ${formatNumber(context.parsed.y)} ${config.yUnit})`;
                        },
                    },
                },
            },
            scales: {
                x: {
                    type: "linear",
                    min: config.bounds.xMin,
                    max: config.bounds.xMax,
                    title: { display: false },
                    ticks: { stepSize: config.bounds.xStep, color: mathColor("--wiskunde-tekst-gedempt"), callback(value) { return value === 0 ? "" : formatNumber(value); } },
                    grid: { color: mathColor("--wiskunde-rand") },
                },
                y: {
                    min: config.bounds.yMin,
                    max: config.bounds.yMax,
                    title: { display: false },
                    ticks: { stepSize: config.bounds.yStep, color: mathColor("--wiskunde-tekst-gedempt"), callback(value) { return value === 0 ? "" : formatNumber(value); } },
                    grid: { color: mathColor("--wiskunde-rand") },
                },
            },
            onClick(event, _elements, chart) {
                const { left, right, top, bottom } = chart.chartArea;
                const box = chart.canvas.getBoundingClientRect();
                const xPixel = event.native.clientX - box.left;
                const yPixel = event.native.clientY - box.top;
                if (xPixel < left || xPixel > right || yPixel < top || yPixel > bottom) {
                    return;
                }
                const point = {
                    x: Math.round(chart.scales.x.getValueForPixel(xPixel)),
                    y: Math.round(chart.scales.y.getValueForPixel(yPixel)),
                };
                const candle = candles[activeSeries];
                if (candle.points.some((existing) => existing.x === point.x && existing.y === point.y)) {
                    showMessage(chartStatus, `Er staat al een punt op (${point.x}, ${point.y}). Klik op een andere plek.`);
                    return;
                }
                candle.points.push(point);
                candle.line = [];
                candle.equation = null;
                updateLineButton();
                updatePlotDatasets();
                showMessage(chartStatus, `${candle.name}: punt ${candle.points.length} gezet bij (${point.x} ${config.xUnit}, ${point.y} ${config.yUnit}).`);
            },
        },
        plugins: [axisLabels, fitDiagram],
    });

    window.addEventListener("resize", () => {
        chartElement.parentElement.style.removeProperty("width");
        chartElement.parentElement.style.removeProperty("height");
        chartElement.parentElement.style.removeProperty("margin-inline");
        candleChart.options.layout.padding.left = 4;
        candleChart.options.layout.padding.right = 28;
    });
}

function applyAssignment() {
    try {
        const next = getAssignmentFromInputs();
        calculateBounds(next);
        Object.assign(config, {
            title: next.title,
            context: next.context,
            xLabel: next.xLabel,
            xUnit: next.xUnit,
            yLabel: next.yLabel,
            yUnit: next.yUnit,
            questionX: next.questionX,
            questionY: next.questionY,
            equations: next.equations,
            bounds: next.bounds,
            tableX: next.tableX,
            intersection: { x: next.intersectionX, y: next.intersectionY },
        });
        for (const id of ["a", "b"]) {
            candles[id].name = next.names[id];
            candles[id].formula = next.formulas[id];
            candles[id].equation = null;
        }

        updateTableAndLabels();
        candleChart.options.scales.x.min = config.bounds.xMin;
        candleChart.options.scales.x.max = config.bounds.xMax;
        candleChart.options.scales.x.ticks.stepSize = config.bounds.xStep;
        candleChart.options.scales.y.min = config.bounds.yMin;
        candleChart.options.scales.y.max = config.bounds.yMax;
        candleChart.options.scales.y.ticks.stepSize = config.bounds.yStep;
        candleChart.data.datasets.forEach((dataset, index) => {
            if (index < 2) {
                dataset.label = `${index === 0 ? "Lijn" : "Punten"} ${candles.a.name}`;
            } else if (index < 4) {
                dataset.label = `${index === 2 ? "Lijn" : "Punten"} ${candles.b.name}`;
            }
        });
        activeSeries = "a";
        document.querySelectorAll(".series-select").forEach((button) => {
            const selected = button.dataset.series === activeSeries;
            button.classList.toggle("active", selected);
            button.setAttribute("aria-pressed", String(selected));
        });
        updateLineButton();
        updatePlotDatasets();
        if (window.MathJax?.typesetPromise) {
            window.MathJax.typesetPromise().catch(() => {
                showMessage(teacherStatus, "De opdracht is bijgewerkt, maar de formules konden niet worden opgemaakt.", "error");
            });
        }
        showMessage(teacherStatus, "De opdracht is bijgewerkt. De tabellen, grafiek en vragen gebruiken nu de nieuwe gegevens.", "success");
    } catch (error) {
        showMessage(teacherStatus, error.message, "error");
    }
}

document.querySelector("#apply-assignment").addEventListener("click", applyAssignment);

document.querySelectorAll(".series-select").forEach((button) => {
    button.addEventListener("click", () => {
        activeSeries = button.dataset.series;
        document.querySelectorAll(".series-select").forEach((choice) => {
            const isSelected = choice === button;
            choice.classList.toggle("active", isSelected);
            choice.setAttribute("aria-pressed", String(isSelected));
        });
        updateLineButton();
        showMessage(chartStatus, `Je tekent nu punten voor ${candles[activeSeries].name}.`);
    });
});

lineButton.addEventListener("click", () => {
    const candle = candles[activeSeries];
    if (candle.points.length < 2) {
        showMessage(chartStatus, "Zet eerst twee punten voor deze grafiek.", "error");
        return;
    }
    const equation = fitLine(candle.points);
    if (!equation) {
        showMessage(chartStatus, "De punten staan allemaal boven dezelfde horizontale waarde. Zet een punt op een andere plek.", "error");
        return;
    }
    const { xMin, xMax } = config.bounds;
    candle.equation = equation;
    candle.line = [
        { x: xMin, y: equation.slope * xMin + equation.intercept },
        { x: xMax, y: equation.slope * xMax + equation.intercept },
    ];
    updatePlotDatasets();
    showMessage(chartStatus, `De rechte lijn voor ${candle.name} is getekend op basis van ${candle.points.length} punten. Je kunt extra punten zetten en de lijn opnieuw tekenen.`, "success");
});

document.querySelector("#clear-points").addEventListener("click", () => {
    Object.values(candles).forEach((candle) => {
        candle.points = [];
        candle.line = [];
        candle.equation = null;
    });
    updateLineButton();
    updatePlotDatasets();
    showMessage(chartStatus, "Alle punten en lijnen zijn gewist. Kies een naam en zet opnieuw punten.");
});

document.querySelectorAll(".calculation-input").forEach((input) => {
    input.addEventListener("input", () => {
        const output = document.querySelector(`#result-${input.id.slice(-1)}`);
        const equalsIndex = input.value.indexOf("=");
        output.textContent = "";
        output.classList.remove("error");
        if (equalsIndex === -1) {
            return;
        }
        try {
            if (input.value.indexOf("=", equalsIndex + 1) !== -1) {
                throw new Error("Gebruik één =-teken in de berekening.");
            }
            const result = evaluateExpression(input.value.slice(0, equalsIndex));
            output.textContent = `${formatNumber(result)} ${config.yUnit}`;
        } catch (error) {
            output.textContent = error.message;
            output.classList.add("error");
        }
    });
});

const answerChecks = [
    { input: document.querySelector("#answer-hours"), feedback: document.querySelector("#feedback-hours"), key: "x" },
    { input: document.querySelector("#answer-length"), feedback: document.querySelector("#feedback-length"), key: "y" },
];

answerChecks.forEach(({ input, feedback, key }) => {
    input.addEventListener("blur", () => checkAnswer(input, feedback, config.intersection[key]));
    input.addEventListener("input", () => {
        feedback.textContent = "";
        feedback.classList.remove("correct", "incorrect");
        feedback.removeAttribute("aria-label");
    });
});

initializeChart();
applyAssignment();
