const SAMPLE_INTERVAL_SECONDS = 0.1;
const ROAD_START_PERCENT = 6;
const ROAD_END_PERCENT = 94;
const numberFormat = new Intl.NumberFormat("nl-NL", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
});

const movementSelect = document.querySelector("#movement");
const car = document.querySelector("#car");
const timeValues = document.querySelectorAll(".time-value");
const positionValue = document.querySelector("#position-value");
const velocityValue = document.querySelector("#velocity-value");
const accelerationValue = document.querySelector("#acceleration-value");
const roadDistance = document.querySelector("#road-distance");
const roadStampInterval = document.querySelector("#road-stamp-interval");
const road = document.querySelector("#road");
const startButton = document.querySelector("#start-button");
const startIcon = document.querySelector("#start-icon");
const stepButton = document.querySelector("#step-button");
const resetButton = document.querySelector("#reset-button");
const constantParameters = document.querySelector("#constant-parameters");
const constantSpeedInput = document.querySelector("#constant-speed");
const constantDurationInput = document.querySelector("#constant-duration");
const movementParameters = {
    constant: {
        container: constantParameters,
        startSpeed: constantSpeedInput,
        endSpeed: constantSpeedInput,
        duration: constantDurationInput
    },
    accelerating: {
        container: document.querySelector("#accelerating-parameters"),
        startSpeed: document.querySelector("#accelerating-start-speed"),
        endSpeed: document.querySelector("#accelerating-end-speed"),
        duration: document.querySelector("#accelerating-duration")
    },
    decelerating: {
        container: document.querySelector("#decelerating-parameters"),
        startSpeed: document.querySelector("#decelerating-start-speed"),
        endSpeed: document.querySelector("#decelerating-end-speed"),
        duration: document.querySelector("#decelerating-duration")
    }
};
const parameterInputs = [...new Set(Object.values(movementParameters)
    .flatMap(({ startSpeed, endSpeed, duration }) => [startSpeed, endSpeed, duration]))];
const parameterError = document.querySelector("#parameter-error");
const chartStatus = document.querySelector("#chart-status");
const explanation = document.querySelector("#explanation");
const explanationText = document.querySelector("#explanation-text");
const chartCanvas = document.querySelector("#position-chart");
const velocityCanvas = document.querySelector("#velocity-chart");
const accelerationCanvas = document.querySelector("#acceleration-chart");
const infoButton = document.querySelector(".info-button");
const roadStamps = document.querySelector("#road-stamps");
const diagramGrid = document.querySelector("#diagram-grid");
const diagramToggles = [
    {
        checkbox: document.querySelector("#show-position"),
        panel: document.querySelector("#position-diagram")
    },
    {
        checkbox: document.querySelector("#show-velocity"),
        panel: document.querySelector("#velocity-diagram")
    },
    {
        checkbox: document.querySelector("#show-acceleration"),
        panel: document.querySelector("#acceleration-diagram")
    }
];

let chart;
let velocityChart;
let accelerationChart;
let elapsedSeconds = 0;
let startedAt = 0;
let lastSampleTime = 0;
let nextMarkerTime = 0;
let animationFrame = null;
let isRunning = false;
let isFinished = false;
let hasStarted = false;
let isStepMode = false;
let stepGraphsPending = false;
let stepIntervalSeconds = 0;
let stepTargetSeconds = 0;
let nextRoadStampTime = 1;
let activeStepMotion = null;

function updateTooltipSide() {
    infoButton.classList.toggle(
        "tooltip-right",
        infoButton.getBoundingClientRect().left > window.innerWidth / 2
    );
}

infoButton.addEventListener("pointerenter", updateTooltipSide);
infoButton.addEventListener("focus", updateTooltipSide);
window.addEventListener("resize", () => {
    if (infoButton.matches(":hover, :focus-visible")) {
        updateTooltipSide();
    }
});

const currentTimeLine = {
    id: "currentTimeLine",
    afterDatasetsDraw(diagram) {
        if (!hasStarted) {
            return;
        }

        const { ctx, chartArea, scales } = diagram;
        const x = scales.x.getPixelForValue(elapsedSeconds);
        if (x < chartArea.left || x > chartArea.right) {
            return;
        }

        const motion = isStepMode ? activeStepMotion : selectedMovement();
        const valueAtTime = {
            "position-chart": motion.positionAt,
            "velocity-chart": motion.velocityAt,
            "acceleration-chart": motion.accelerationAt
        }[diagram.canvas.id];
        if (!valueAtTime) {
            return;
        }
        const y = scales.y.getPixelForValue(valueAtTime(elapsedSeconds));

        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#d33b35";
        ctx.moveTo(x, chartArea.bottom);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.restore();
    }
};

if (typeof Chart === "undefined") {
    chartStatus.textContent = "De diagrammen konden niet worden geladen. Controleer je internetverbinding en laad de pagina opnieuw.";
    startButton.disabled = true;
    console.error("Chart.js is niet beschikbaar; de diagrammen kunnen niet worden gestart.");
} else {
    chart = createDiagramChart(chartCanvas, "s (m)", 90, 10, "s", "m");
    velocityChart = createDiagramChart(
        velocityCanvas,
        "v (m/s)",
        18,
        2,
        "v",
        "m/s"
    );
    accelerationChart = createDiagramChart(
        accelerationCanvas,
        "a (m/s²)",
        2,
        0.5,
        "a",
        "m/s²",
        -2
    );
}

function createDiagramChart(canvas, verticalTitle, verticalMaximum, verticalStep, valueSymbol, valueUnit, verticalMinimum = 0) {
    return new Chart(canvas, {
        type: "line",
        plugins: [currentTimeLine],
        data: {
            datasets: [{
                label: valueSymbol,
                data: [],
                borderColor: "#176b57",
                backgroundColor: "#d5ef6b",
                borderWidth: 4,
                pointRadius: 0,
                pointHoverRadius: 5,
                pointBackgroundColor: "#105744",
                tension: 0,
                fill: false
            }, {
                label: "Elke seconde",
                data: [],
                showLine: false,
                borderColor: "#d33b35",
                backgroundColor: "#d33b35",
                pointRadius: 5,
                pointHoverRadius: 7
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            parsing: false,
            interaction: {
                intersect: false,
                mode: "nearest"
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: (context) => ` ${valueSymbol} = ${numberFormat.format(context.parsed.y)} ${valueUnit}`
                    }
                }
            },
            scales: {
                x: {
                    type: "linear",
                    min: 0,
                    max: 10,
                    title: {
                        display: true,
                        text: "t (s)",
                        color: "#172b3a",
                        font: { family: "DM Sans", size: 13, weight: "600" }
                    },
                    ticks: {
                        stepSize: 1,
                        color: "#687985",
                        font: { family: "DM Sans", size: 12 },
                        minRotation: 0,
                        maxRotation: 0
                    },
                    grid: { color: "#e6e9e3" },
                    border: { color: "#aebbb2" }
                },
                y: {
                    min: verticalMinimum,
                    max: verticalMaximum,
                    title: {
                        display: true,
                        text: verticalTitle,
                        color: "#172b3a",
                        font: { family: "DM Sans", size: 13, weight: "600" }
                    },
                    ticks: {
                        stepSize: verticalStep,
                        color: "#687985",
                        font: { family: "DM Sans", size: 12 }
                    },
                    grid: { color: "#e6e9e3" },
                    border: { color: "#aebbb2" }
                }
            }
        }
    });
}

function readMovementParameters() {
    const isConstant = movementSelect.value === "constant";
    const parameters = movementParameters[movementSelect.value];
    const inputs = isConstant
        ? [parameters.startSpeed, parameters.duration]
        : [parameters.startSpeed, parameters.endSpeed, parameters.duration];
    const invalidInput = inputs.find((input) => !input.checkValidity() || !Number.isFinite(input.valueAsNumber));

    if (invalidInput) {
        return { error: "Vul geldige getallen binnen de aangegeven grenzen in." };
    }

    const duration = parameters.duration.valueAsNumber;
    const startSpeed = parameters.startSpeed.valueAsNumber;
    const endSpeed = isConstant ? startSpeed : parameters.endSpeed.valueAsNumber;

    if (!isConstant && movementSelect.value === "accelerating" && endSpeed <= startSpeed) {
        return { error: "Bij eenparige versnelling moet v_eind groter zijn dan v_start." };
    }

    if (!isConstant && movementSelect.value === "decelerating" && endSpeed >= startSpeed) {
        return { error: "Bij eenparige vertraging moet v_eind kleiner zijn dan v_start." };
    }

    const acceleration = (endSpeed - startSpeed) / duration;
    return {
        duration,
        startSpeed,
        endSpeed,
        acceleration,
        finalPosition: (startSpeed + endSpeed) * duration / 2,
        positionAt: (time) => startSpeed * time + acceleration * time ** 2 / 2,
        velocityAt: (time) => startSpeed + acceleration * time,
        accelerationAt: () => acceleration
    };
}

function selectedMovement() {
    return readMovementParameters();
}

function niceCeiling(value) {
    const safeValue = Math.max(value, 0.1);
    const magnitude = 10 ** Math.floor(Math.log10(safeValue));
    const normalized = safeValue / magnitude;
    const niceFraction = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
    return niceFraction * magnitude;
}

function niceStep(maximum, divisions = 10) {
    return Math.max(SAMPLE_INTERVAL_SECONDS, niceCeiling(maximum / divisions));
}

function configureChartScales(motion) {
    const markerInterval = niceStep(motion.duration);
    roadStampInterval.textContent = numberFormat.format(markerInterval);
    const positionMaximum = Math.max(motion.finalPosition / 0.85, 1);
    const velocityMaximum = niceCeiling(Math.max(motion.startSpeed, motion.endSpeed, 1) * 1.1);
    const accelerationMaximum = niceCeiling(Math.max(Math.abs(motion.acceleration) * 1.25, 1));

    [chart, velocityChart, accelerationChart].forEach((diagram) => {
        diagram.options.scales.x.max = motion.duration;
        diagram.options.scales.x.ticks.stepSize = markerInterval;
    });

    chart.options.scales.y.max = positionMaximum;
    chart.options.scales.y.ticks.stepSize = niceStep(positionMaximum, 9);
    velocityChart.options.scales.y.max = velocityMaximum;
    velocityChart.options.scales.y.ticks.stepSize = niceStep(velocityMaximum, 9);
    accelerationChart.options.scales.y.min = -accelerationMaximum;
    accelerationChart.options.scales.y.max = accelerationMaximum;
    accelerationChart.options.scales.y.ticks.stepSize = niceStep(accelerationMaximum * 2, 8);

    [chart, velocityChart, accelerationChart].forEach((diagram) => diagram.update("none"));
    nextMarkerTime = markerInterval;
}

function getStepPlan(duration) {
    const usesTenths = duration <= 5;
    const unitsPerSecond = usesTenths ? 10 : 1;
    const durationUnits = usesTenths
        ? Math.round(duration * unitsPerSecond)
        : Math.floor(duration + 0.000001);
    const intervals = usesTenths ? [5, 2, 1] : [];
    if (!usesTenths) {
        for (let interval = Math.ceil(durationUnits / 10); interval >= 1; interval -= 1) {
            intervals.push(interval);
        }
    }

    for (const intervalUnits of intervals) {
        for (let targetUnits = durationUnits; targetUnits >= 0; targetUnits -= 1) {
            if (targetUnits % intervalUnits !== 0) {
                continue;
            }

            const stepCount = targetUnits / intervalUnits;
            if (stepCount >= 6 && stepCount <= 10) {
                return {
                    interval: intervalUnits / unitsPerSecond,
                    targetTime: targetUnits / unitsPerSecond
                };
            }
        }
    }

    const fallbackInterval = usesTenths ? 1 : Math.max(1, Math.ceil(durationUnits / 10));
    const fallbackTarget = Math.floor(durationUnits / fallbackInterval) * fallbackInterval;
    return {
        interval: fallbackInterval / unitsPerSecond,
        targetTime: fallbackTarget / unitsPerSecond
    };
}

function getCharts() {
    return [chart, velocityChart, accelerationChart];
}

function initializeStepMode(motion) {
    isStepMode = true;
    hasStarted = true;
    stepGraphsPending = false;
    activeStepMotion = motion;
    const stepPlan = getStepPlan(motion.duration);
    stepIntervalSeconds = stepPlan.interval;
    stepTargetSeconds = stepPlan.targetTime;
    configureChartScales(motion);
    [chart, velocityChart, accelerationChart].forEach((diagram) => {
        diagram.options.scales.x.ticks.stepSize = stepIntervalSeconds;
    });
    roadStampInterval.textContent = numberFormat.format(stepIntervalSeconds);
    nextMarkerTime = stepIntervalSeconds;
    nextRoadStampTime = 1;
    startButton.disabled = true;
    startButton.setAttribute("aria-label", "Stapmodus actief");
    startButton.setAttribute("aria-pressed", "false");
    setStartIcon("play");

    getCharts().forEach((diagram) => {
        const line = diagram.data.datasets[0];
        line.showLine = false;
        line.pointRadius = 5;
        line.pointHoverRadius = 7;
    });

    chart.data.datasets[0].data = [{ x: 0, y: motion.positionAt(0) }];
    velocityChart.data.datasets[0].data = [{ x: 0, y: motion.velocityAt(0) }];
    accelerationChart.data.datasets[0].data = [{ x: 0, y: motion.accelerationAt(0) }];
    chart.data.datasets[1].data = [{ x: 0, y: motion.positionAt(0) }];
    velocityChart.data.datasets[1].data = [{ x: 0, y: motion.velocityAt(0) }];
    accelerationChart.data.datasets[1].data = [{ x: 0, y: motion.accelerationAt(0) }];
    addRoadStamp(0, 0, motion.finalPosition);
    updateReadouts(0, motion);
    getCharts().forEach((diagram) => diagram.update("none"));
    chartStatus.textContent = `Stapgrootte: ${numberFormat.format(stepIntervalSeconds)} s.`;
    explanation.hidden = true;
}

function drawSteppedGraphs(motion) {
    [
        [chart, motion.positionAt],
        [velocityChart, motion.velocityAt],
        [accelerationChart, motion.accelerationAt]
    ].forEach(([diagram, valueAtTime]) => {
        const points = diagram.data.datasets[0].data;
        if (points.at(-1)?.x !== motion.duration) {
            points.push({ x: motion.duration, y: valueAtTime(motion.duration) });
        }
        diagram.data.datasets[0].showLine = true;
        diagram.data.datasets[0].pointRadius = 0;
        diagram.data.datasets[0].pointHoverRadius = 5;
    });

    stepGraphsPending = false;
    isFinished = true;
    stepButton.disabled = true;
    stepButton.setAttribute("aria-label", "Grafieken getekend");
    chartStatus.textContent = "";
    explanationText.textContent = createExplanation(motion);
    explanation.hidden = false;
    getCharts().forEach((diagram) => diagram.update("none"));
}

function advanceStep() {
    if (stepGraphsPending) {
        drawSteppedGraphs(activeStepMotion);
        return;
    }

    if (isFinished || isRunning) {
        return;
    }

    let motion = isStepMode ? activeStepMotion : selectedMovement();
    if (motion.error) {
        validateParameters();
        return;
    }

    if (!isStepMode) {
        initializeStepMode(motion);
        motion = activeStepMotion;
    }

    elapsedSeconds = Math.min(
        stepTargetSeconds,
        Number((elapsedSeconds + stepIntervalSeconds).toFixed(6))
    );
    updateReadouts(elapsedSeconds, motion);

    if (elapsedSeconds < motion.duration - 0.000001) {
        chart.data.datasets[0].data.push({ x: elapsedSeconds, y: motion.positionAt(elapsedSeconds) });
        velocityChart.data.datasets[0].data.push({ x: elapsedSeconds, y: motion.velocityAt(elapsedSeconds) });
        accelerationChart.data.datasets[0].data.push({ x: elapsedSeconds, y: motion.accelerationAt(elapsedSeconds) });
    }

    while (nextMarkerTime <= elapsedSeconds + 0.000001
        && nextMarkerTime < motion.duration - 0.000001) {
        chart.data.datasets[1].data.push({ x: nextMarkerTime, y: motion.positionAt(nextMarkerTime) });
        velocityChart.data.datasets[1].data.push({ x: nextMarkerTime, y: motion.velocityAt(nextMarkerTime) });
        accelerationChart.data.datasets[1].data.push({ x: nextMarkerTime, y: motion.accelerationAt(nextMarkerTime) });
        addRoadStamp(
            nextMarkerTime,
            motion.positionAt(nextMarkerTime),
            motion.finalPosition
        );
        nextMarkerTime = Number((nextMarkerTime + chart.options.scales.x.ticks.stepSize).toFixed(6));
    }

    getCharts().forEach((diagram) => diagram.update("none"));

    if (elapsedSeconds >= stepTargetSeconds - 0.000001) {
        elapsedSeconds = stepTargetSeconds;
        updateReadouts(elapsedSeconds, motion);
        stepGraphsPending = true;
        stepButton.setAttribute("aria-label", "Teken de grafieken");
        chartStatus.textContent = `Laatste meetpunt bereikt. Druk nogmaals op ↷ om de grafieken te tekenen.`;
    } else {
        const stepNumber = Math.round(elapsedSeconds / stepIntervalSeconds);
        chartStatus.textContent = `Stap ${stepNumber}: t = ${numberFormat.format(elapsedSeconds)} s.`;
    }
}

function updateParameterControls() {
    Object.entries(movementParameters).forEach(([movement, parameters]) => {
        parameters.container.hidden = movement !== movementSelect.value;
    });
    resetMovement();
}

function createExplanation(motion) {
    const speedDescription = `De snelheid verandert van ${numberFormat.format(motion.startSpeed)} m/s naar ${numberFormat.format(motion.endSpeed)} m/s.`;

    if (movementSelect.value === "constant") {
        return `In het s-t-diagram is de lijn recht: de snelheid blijft ${numberFormat.format(motion.startSpeed)} m/s. In het v-t-diagram is de lijn horizontaal. In het a-t-diagram staat de lijn op 0 m/s², want de snelheid verandert niet.`;
    }

    if (movementSelect.value === "accelerating") {
        return `In het s-t-diagram wordt de lijn steeds steiler. In het v-t-diagram loopt de lijn omhoog. ${speedDescription} Het a-t-diagram toont een constante versnelling van ${numberFormat.format(motion.acceleration)} m/s².`;
    }

    return `In het s-t-diagram wordt de lijn steeds vlakker. In het v-t-diagram loopt de lijn omlaag. ${speedDescription} Het a-t-diagram toont een constante versnelling van ${numberFormat.format(motion.acceleration)} m/s².`;
}

function updateReadouts(time, motion = selectedMovement()) {
    if (motion.error) {
        timeValues.forEach((value) => {
            value.innerHTML = `0,0 <span>s</span>`;
        });
        positionValue.innerHTML = `0,0 <span>m</span>`;
        velocityValue.innerHTML = `0,0 <span>m/s</span>`;
        accelerationValue.innerHTML = `0,0 <span>m/s²</span>`;
        car.style.left = `${ROAD_START_PERCENT}%`;
        roadDistance.textContent = "0 m";
        return;
    }

    const position = motion.positionAt(time);
    timeValues.forEach((value) => {
        value.innerHTML = `${numberFormat.format(time)} <span>s</span>`;
    });
    positionValue.innerHTML = `${numberFormat.format(position)} <span>m</span>`;
    velocityValue.innerHTML = `${numberFormat.format(motion.velocityAt(time))} <span>m/s</span>`;
    accelerationValue.innerHTML = `${numberFormat.format(motion.accelerationAt(time))} <span>m/s²</span>`;
    roadDistance.textContent = `${numberFormat.format(motion.finalPosition)} m`;
    road.setAttribute(
        "aria-label",
        `De auto rijdt van links naar rechts over een baan van ${numberFormat.format(motion.finalPosition)} meter`
    );
    car.style.left = `${trackPercent(position, motion.finalPosition)}%`;
}

function trackPercent(position, finalPosition) {
    return ROAD_START_PERCENT
        + (position / Math.max(finalPosition, 0.1)) * (ROAD_END_PERCENT - ROAD_START_PERCENT);
}

function addRoadStamp(time, position, finalPosition) {
    const stamp = document.createElement("span");
    stamp.className = "road-stamp";
    stamp.style.left = `${trackPercent(position, finalPosition)}%`;
    stamp.dataset.time = String(time);
    roadStamps.append(stamp);
}

function addSamplesThrough(time) {
    const motion = selectedMovement();
    const points = chart.data.datasets[0].data;
    const secondPoints = chart.data.datasets[1].data;
    const velocityPoints = velocityChart.data.datasets[0].data;
    const velocitySecondPoints = velocityChart.data.datasets[1].data;
    const accelerationPoints = accelerationChart.data.datasets[0].data;
    const accelerationSecondPoints = accelerationChart.data.datasets[1].data;
    const previousSampleTime = lastSampleTime;

    // Vul gemiste meetmomenten ook aan als de browser een frame overslaat.
    while (lastSampleTime + SAMPLE_INTERVAL_SECONDS <= time + 0.000001) {
        lastSampleTime = Math.min(
            motion.duration,
            Number((lastSampleTime + SAMPLE_INTERVAL_SECONDS).toFixed(1))
        );
        const position = motion.positionAt(lastSampleTime);
        points.push({
            x: lastSampleTime,
            y: position
        });
        velocityPoints.push({
            x: lastSampleTime,
            y: motion.velocityAt(lastSampleTime)
        });
        accelerationPoints.push({
            x: lastSampleTime,
            y: motion.accelerationAt(lastSampleTime)
        });

        if (lastSampleTime + 0.000001 >= nextMarkerTime) {
            secondPoints.push({ x: nextMarkerTime, y: motion.positionAt(nextMarkerTime) });
            velocitySecondPoints.push({
                x: nextMarkerTime,
                y: motion.velocityAt(nextMarkerTime)
            });
            accelerationSecondPoints.push({
                x: nextMarkerTime,
                y: motion.accelerationAt(nextMarkerTime)
            });
            addRoadStamp(
                nextMarkerTime,
                motion.positionAt(nextMarkerTime),
                motion.finalPosition
            );
            nextMarkerTime = Number((nextMarkerTime + chart.options.scales.x.ticks.stepSize).toFixed(6));
        }

    }

    if (time >= motion.duration && lastSampleTime < motion.duration) {
        lastSampleTime = motion.duration;
        points.push({
            x: motion.duration,
            y: motion.positionAt(motion.duration)
        });
        velocityPoints.push({
            x: motion.duration,
            y: motion.velocityAt(motion.duration)
        });
        accelerationPoints.push({
            x: motion.duration,
            y: motion.accelerationAt(motion.duration)
        });
    }

    if (lastSampleTime > previousSampleTime || points.length === 1) {
        chart.update("none");
        velocityChart.update("none");
        accelerationChart.update("none");
    } else if (hasStarted) {
        chart.draw();
        velocityChart.draw();
        accelerationChart.draw();
    }
}

function finishMovement() {
    isRunning = false;
    isFinished = true;
    animationFrame = null;
    elapsedSeconds = selectedMovement().duration;
    updateReadouts(elapsedSeconds);
    addSamplesThrough(elapsedSeconds);
    [chart, velocityChart, accelerationChart].forEach((diagram) => diagram.draw());
    startButton.disabled = true;
    stepButton.disabled = true;
    setStartIcon("play");
    startButton.setAttribute("aria-label", "Beweging voltooid");
    startButton.setAttribute("aria-pressed", "false");
    chartStatus.textContent = "";
    explanationText.textContent = createExplanation(selectedMovement());
    explanation.hidden = false;
}

function setStartIcon(state) {
    startIcon.className = `player-icon player-icon-${state}`;
}

function animate(now) {
    if (!isRunning) {
        return;
    }

    elapsedSeconds = Math.min(selectedMovement().duration, (now - startedAt) / 1000);
    updateReadouts(elapsedSeconds);
    addSamplesThrough(elapsedSeconds);

    if (elapsedSeconds >= selectedMovement().duration) {
        finishMovement();
        return;
    }

    animationFrame = window.requestAnimationFrame(animate);
}

function startMovement() {
    if (isFinished) {
        return;
    }

    stepButton.disabled = true;
    stepButton.setAttribute("aria-label", "Stapmodus niet beschikbaar na Start");

    if (isRunning) {
        pauseMovement();
        return;
    }

    const motion = selectedMovement();
    if (motion.error) {
        validateParameters();
        return;
    }

    if (!hasStarted) {
        chart.data.datasets[0].data = [{ x: 0, y: motion.positionAt(0) }];
        chart.data.datasets[1].data = [{ x: 0, y: motion.positionAt(0) }];
        velocityChart.data.datasets[0].data = [{ x: 0, y: motion.velocityAt(0) }];
        velocityChart.data.datasets[1].data = [{ x: 0, y: motion.velocityAt(0) }];
        accelerationChart.data.datasets[0].data = [{ x: 0, y: motion.accelerationAt(0) }];
        accelerationChart.data.datasets[1].data = [{ x: 0, y: motion.accelerationAt(0) }];
        addRoadStamp(0, 0, motion.finalPosition);
        hasStarted = true;
        chart.update("none");
        velocityChart.update("none");
        accelerationChart.update("none");
    }

    isRunning = true;
    startedAt = performance.now() - elapsedSeconds * 1000;
    setStartIcon("pause");
    startButton.setAttribute("aria-label", "Onderbreken");
    startButton.setAttribute("aria-pressed", "true");
    chartStatus.textContent = "De diagrammen worden punt voor punt getekend.";
    explanation.hidden = true;
    animationFrame = window.requestAnimationFrame(animate);
}

function pauseMovement() {
    if (!isRunning) {
        return;
    }

    isRunning = false;
    window.cancelAnimationFrame(animationFrame);
    animationFrame = null;
    setStartIcon("resume");
    startButton.setAttribute("aria-label", "Hervatten");
    startButton.setAttribute("aria-pressed", "false");
    chartStatus.textContent = "Onderbroken. Druk op Hervatten om verder te gaan.";
    [chart, velocityChart, accelerationChart].forEach((diagram) => diagram.draw());
}

function resetMovement() {
    if (animationFrame !== null) {
        window.cancelAnimationFrame(animationFrame);
    }

    isRunning = false;
    isFinished = false;
    hasStarted = false;
    isStepMode = false;
    stepGraphsPending = false;
    stepIntervalSeconds = 0;
    stepTargetSeconds = 0;
    nextRoadStampTime = 1;
    activeStepMotion = null;
    elapsedSeconds = 0;
    startedAt = 0;
    lastSampleTime = 0;
    nextMarkerTime = 0;
    animationFrame = null;
    [chart, velocityChart, accelerationChart].forEach((diagram) => {
        diagram.data.datasets[0].data = [];
        diagram.data.datasets[1].data = [];
        diagram.data.datasets[0].showLine = true;
        diagram.data.datasets[0].pointRadius = 0;
        diagram.data.datasets[0].pointHoverRadius = 5;
        diagram.draw();
    });
    roadStamps.replaceChildren();
    const motion = selectedMovement();
    parameterError.hidden = !motion.error;
    parameterError.textContent = motion.error || "";
    startButton.disabled = Boolean(motion.error);
    stepButton.disabled = Boolean(motion.error);
    stepButton.setAttribute("aria-label", "Een stap vooruit");
    parameterInputs.forEach((input) => input.setAttribute("aria-invalid", String(!input.checkValidity())));
    if (motion.error && movementSelect.value !== "constant") {
        movementParameters[movementSelect.value].endSpeed.setAttribute("aria-invalid", "true");
    }
    if (!motion.error) {
        configureChartScales(motion);
    } else {
        [chart, velocityChart, accelerationChart].forEach((diagram) => diagram.update("none"));
    }
    updateReadouts(0);
    setStartIcon("play");
    startButton.setAttribute("aria-label", "Start");
    startButton.setAttribute("aria-pressed", "false");
    chartStatus.textContent = "Druk op Start voor een doorlopende beweging of gebruik ↷ om stap voor stap te bewegen.";
    explanation.hidden = true;
}

function validateParameters() {
    const motion = selectedMovement();
    const isValid = !motion.error;

    parameterInputs.forEach((input) => input.setAttribute("aria-invalid", String(!input.checkValidity())));
    if (motion.error && movementSelect.value !== "constant") {
        movementParameters[movementSelect.value].endSpeed.setAttribute("aria-invalid", "true");
    }

    parameterError.hidden = isValid;
    parameterError.textContent = motion.error || "";
    startButton.disabled = !isValid || isFinished;
    stepButton.disabled = !isValid || hasStarted || isFinished;
    explanation.hidden = true;
}

function updateDiagramVisibility() {
    const visibleDiagrams = diagramToggles.filter(({ checkbox }) => checkbox.checked);

    diagramToggles.forEach(({ checkbox, panel }) => {
        panel.hidden = !checkbox.checked;
    });

    diagramGrid.dataset.visibleCount = String(visibleDiagrams.length);
    if (chart && velocityChart && accelerationChart) {
        window.requestAnimationFrame(() => {
            chart.resize();
            velocityChart.resize();
            accelerationChart.resize();
        });
    }
}

if (chart && velocityChart && accelerationChart) {
    startButton.addEventListener("click", startMovement);
    stepButton.addEventListener("click", advanceStep);
    resetButton.addEventListener("click", resetMovement);
    movementSelect.addEventListener("change", updateParameterControls);
    parameterInputs.forEach((input) => input.addEventListener("input", resetMovement));
    diagramToggles.forEach(({ checkbox }) => {
        checkbox.addEventListener("change", updateDiagramVisibility);
    });
}

updateDiagramVisibility();
Object.entries(movementParameters).forEach(([movement, parameters]) => {
    parameters.container.hidden = movement !== movementSelect.value;
});
if (chart && velocityChart && accelerationChart) {
    resetMovement();
}