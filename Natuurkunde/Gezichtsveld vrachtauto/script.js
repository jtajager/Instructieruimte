"use strict";

const previousButton = document.querySelector("#previous-step");
const nextButton = document.querySelector("#next-step");
const resetButton = document.querySelector("#reset-step");
const instructionPanel = document.querySelector(".explanation");
const finalStepNote = document.querySelector("#final-step-note");
const instructionItems = [...document.querySelectorAll(".instruction-list li")];
const stepAnnouncement = document.querySelector("#step-announcement");
const errorMessage = document.querySelector("#construction-error");
const keyboardHelp = document.querySelector(".keyboard-help");
const keyboardHelpButton = document.querySelector("#keyboard-help-button");

keyboardHelpButton.addEventListener("click", () => {
    const isOpen = keyboardHelp.classList.toggle("is-open");
    keyboardHelpButton.setAttribute("aria-expanded", String(isOpen));
});
keyboardHelpButton.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "touch") {
        keyboardHelp.classList.remove("is-open");
        keyboardHelpButton.setAttribute("aria-expanded", "false");
    }
});
document.addEventListener("pointerdown", (event) => {
    if (!keyboardHelp.contains(event.target)) {
        keyboardHelp.classList.remove("is-open");
        keyboardHelpButton.setAttribute("aria-expanded", "false");
    }
});
keyboardHelpButton.addEventListener("blur", () => {
    keyboardHelp.classList.remove("is-open");
    keyboardHelpButton.setAttribute("aria-expanded", "false");
});

document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.isComposing || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.target instanceof Element && event.target.closest("input, textarea, select, math-field, [contenteditable]:not([contenteditable='false']), [role='textbox'], [role='combobox'], [role='slider']")) return;
    if (event.key.toLowerCase() === "t") {
        event.preventDefault();
        keyboardHelpButton.click();
    }
});

if (!window.JXG || !window.JXG.JSXGraph) {
    errorMessage.hidden = false;
} else {
    const driverElement = document.querySelector("#driver");
    const mirrorElement = document.querySelector("#right-mirror");
    const diagramContainer = document.querySelector(".diagram-container");
    const protractorOverlay = document.querySelector("#protractor-overlay");
    const measurementDetail = document.querySelector("#measurement-detail");
    const measurementDiagram = document.querySelector("#measurement-diagram");
    const transform = mirrorElement.parentElement.transform.baseVal.consolidate().matrix;
    const toDiagram = (x, y) => new DOMPoint(x, y).matrixTransform(transform);
    const driver = toDiagram(driverElement.cx.baseVal.value, driverElement.cy.baseVal.value);
    const leftEdge = toDiagram(mirrorElement.x1.baseVal.value, mirrorElement.y1.baseVal.value);
    const rightEdge = toDiagram(mirrorElement.x2.baseVal.value, mirrorElement.y2.baseVal.value);
    const normalize = (vector) => {
        const length = Math.hypot(vector.x, vector.y);
        return { x: vector.x / length, y: vector.y / length };
    };
    const dot = (a, b) => a.x * b.x + a.y * b.y;
    const boardPoint = (point) => [point.x, 380 - point.y];
    const board = JXG.JSXGraph.initBoard("construction", {
        boundingbox: [0, 380, 550, 0],
        keepaspectratio: true,
        axis: false,
        showNavigation: false,
        showCopyright: false,
        showInfobox: false,
        pan: { enabled: false },
        zoom: { enabled: false }
    });
    const common = { fixed: true, highlight: false, visible: false };
    const makeSegment = (start, end, attributes) => board.create(
        "segment",
        [boardPoint(start), boardPoint(end)],
        { ...common, ...attributes }
    );
    const makeConstruction = (edge, otherEdge, normalLabelX, secondEdge = false) => {
        const color = secondEdge ? "#a85738" : "#176b57";
        const alongMirror = normalize({ x: otherEdge.x - edge.x, y: otherEdge.y - edge.y });
        const reflected = normalize({ x: driver.x - edge.x, y: driver.y - edge.y });
        let normal = { x: -alongMirror.y, y: alongMirror.x };
        if (dot(normal, reflected) < 0) {
            normal = { x: -normal.x, y: -normal.y };
        }
        const projection = dot(reflected, normal);
        const incident = {
            x: 2 * projection * normal.x - reflected.x,
            y: 2 * projection * normal.y - reflected.y
        };
        const angle = Math.round(Math.acos(Math.max(-1, Math.min(1, projection))) * 180 / Math.PI);
        const pointAlong = (direction, distance) => ({
            x: edge.x + direction.x * distance,
            y: edge.y + direction.y * distance
        });
        const makeArc = (first, second) => {
            const start = Math.atan2(first.y, first.x);
            const end = Math.atan2(second.y, second.x);
            const sweep = Math.atan2(Math.sin(end - start), Math.cos(end - start));
            const xs = [];
            const ys = [];
            for (let i = 0; i <= 30; i += 1) {
                const theta = start + sweep * i / 30;
                xs.push(edge.x + 30 * Math.cos(theta));
                ys.push(380 - edge.y - 30 * Math.sin(theta));
            }
            return board.create("curve", [xs, ys], { ...common, strokeColor: color, strokeWidth: 2 });
        };
        const makeAngleLabel = (first, second, text, firstWeight = 0.5) => {
            const direction = normalize({
                x: first.x * firstWeight + second.x * (1 - firstWeight),
                y: first.y * firstWeight + second.y * (1 - firstWeight)
            });
            const position = pointAlong(direction, 70);
            return board.create("text", [...boardPoint(position), text], {
                ...common,
                anchorX: "middle",
                anchorY: "middle",
                fontSize: 14,
                strokeColor: color
            });
        };
        const distanceToEdge = Math.min(
            incident.x > 0 ? (550 - edge.x) / incident.x : -edge.x / incident.x,
            incident.y > 0 ? (380 - edge.y) / incident.y : -edge.y / incident.y
        );
        const incidentEnd = pointAlong(incident, distanceToEdge);
        const normalLabelPosition = pointAlong(normal, -70);
        normalLabelPosition.x = normalLabelX;
        const normalLabel = board.create("text", [...boardPoint(normalLabelPosition), "normaal"], {
            ...common,
            anchorX: "left",
            anchorY: secondEdge ? "top" : "bottom",
            fontSize: 14,
            strokeColor: color
        });
        return {
            angle,
            edge,
            normal,
            reflected,
            incident,
            color,
            incidentEnd,
            reflectedLine: makeSegment(edge, driver, { strokeColor: color, strokeWidth: 2.5 }),
            normalLine: makeSegment(pointAlong(normal, -70), pointAlong(normal, 110), {
                strokeColor: color,
                strokeWidth: 1.5,
                dash: 2
            }),
            normalLabel,
            reflectionArc: makeArc(normal, reflected),
            reflectionLabel: makeAngleLabel(normal, reflected, `t = ${angle}°`),
            incidentLine: makeSegment(incidentEnd, edge, {
                strokeColor: color,
                strokeWidth: 2.5
            }),
            incidenceArc: makeArc(incident, normal),
            incidenceLabel: makeAngleLabel(incident, normal, `i = ${angle}°`, 0.75)
        };
    };
    const left = makeConstruction(leftEdge, rightEdge, 40);
    const right = makeConstruction(rightEdge, leftEdge, 110, true);
    const svgElement = (name, attributes, text) => {
        const element = document.createElementNS("http://www.w3.org/2000/svg", name);
        Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
        if (text !== undefined) element.textContent = text;
        return element;
    };
    const makeProtractor = (showLabels) => {
        const group = svgElement("g", {});
        group.append(svgElement("polygon", { points: "-92,0 0,-92 92,0", class: "protractor-body" }));
        group.append(svgElement("path", { d: "M -63 0 A 63 63 0 0 1 63 0", fill: "none", class: "protractor-mark" }));
        for (let degree = 0; degree <= 180; degree += 1) {
            const radians = degree * Math.PI / 180;
            const inner = degree % 10 === 0 ? 56 : degree % 5 === 0 ? 59 : 61;
            group.append(svgElement("line", {
                x1: 63 * Math.cos(radians), y1: -63 * Math.sin(radians),
                x2: inner * Math.cos(radians), y2: -inner * Math.sin(radians),
                class: "protractor-mark"
            }));
            if (showLabels && degree % 10 === 0) {
                group.append(svgElement("text", {
                    x: 49 * Math.cos(radians), y: -49 * Math.sin(radians),
                    class: "protractor-label"
                }, String(degree)));
            }
        }
        return group;
    };
    const mainProtractor = makeProtractor(false);
    protractorOverlay.append(mainProtractor);
    const detailProtractor = makeProtractor(true);
    const detailLabels = [...detailProtractor.querySelectorAll(".protractor-label")];
    const detailNormal = svgElement("line", { x1: -90, y1: 0, x2: 90, y2: 0, class: "measurement-normal" });
    const detailRay = svgElement("line", { x1: 0, y1: 0, class: "measurement-ray" });
    const detailAssembly = svgElement("g", {});
    detailAssembly.append(detailProtractor, detailNormal, detailRay);
    measurementDiagram.append(detailAssembly);
    const updateMeasurement = (construction, measuringIncidence) => {
        const { edge, normal, reflected, incident, color } = construction;
        const ray = measuringIncidence ? incident : reflected;
        const rotation = Math.atan2(normal.y, normal.x) * 180 / Math.PI;
        const cross = normal.x * ray.y - normal.y * ray.x;
        const flip = cross > 0 ? -1 : 1;
        const detailZoom = 2.5;
        const angle = Math.atan2(Math.abs(cross), dot(normal, ray));
        const readingPoint = {
            x: 63 * Math.cos(angle),
            y: -63 * Math.sin(angle)
        };
        const scaledReadingPoint = {
            x: detailZoom * readingPoint.x,
            y: detailZoom * flip * readingPoint.y
        };
        const originX = -(Math.cos(rotation * Math.PI / 180) * scaledReadingPoint.x
            - Math.sin(rotation * Math.PI / 180) * scaledReadingPoint.y);
        const originY = -(Math.sin(rotation * Math.PI / 180) * scaledReadingPoint.x
            + Math.cos(rotation * Math.PI / 180) * scaledReadingPoint.y);
        mainProtractor.setAttribute("transform", `translate(${edge.x} ${edge.y}) rotate(${rotation}) scale(1 ${flip})`);
        detailAssembly.setAttribute("transform", `translate(${originX} ${originY}) rotate(${rotation}) scale(${detailZoom} ${detailZoom * flip})`);
        detailLabels.forEach((label) => {
            const x = label.getAttribute("x");
            const y = label.getAttribute("y");
            label.setAttribute("transform", `translate(${x} ${y}) scale(1 ${flip}) rotate(${-rotation}) translate(${-x} ${-y})`);
            label.setAttribute("visibility", "visible");
        });
        detailRay.setAttribute("x2", 90 * dot(normal, ray));
        detailRay.setAttribute("y2", 90 * cross * flip);
        detailRay.setAttribute("stroke", color);
    };
    const field = board.create("polygon", [
        boardPoint(leftEdge),
        boardPoint(rightEdge),
        boardPoint(right.incidentEnd),
        boardPoint({ x: 550, y: 0 }),
        boardPoint(left.incidentEnd)
    ], {
        ...common,
        fillColor: "#176b57",
        fillOpacity: 0.18,
        borders: { visible: false },
        vertices: { visible: false },
        layer: 1
    });
    let currentStep = 0;
    const setConstructionVisibility = (construction, step) => {
        construction.reflectedLine.setAttribute({ visible: step >= 1 });
        [construction.normalLine, construction.normalLabel].forEach((object) => object.setAttribute({ visible: step >= 2 }));
        [construction.reflectionArc, construction.reflectionLabel].forEach((object) => object.setAttribute({ visible: step >= 3 }));
        [construction.incidentLine, construction.incidenceArc, construction.incidenceLabel].forEach((object) => object.setAttribute({ visible: step >= 4 }));
    };
    const update = () => {
        setConstructionVisibility(left, currentStep);
        setConstructionVisibility(right, currentStep - 5);
        const faded = currentStep >= 6;
        [left.reflectedLine, left.normalLine, left.reflectionArc, left.incidenceArc].forEach((object) => {
            object.setAttribute({ strokeOpacity: faded ? 0.25 : 1 });
        });
        left.normalLabel.setAttribute({ strokeColor: faded ? "rgba(23, 107, 87, 0.25)" : "#176b57" });
        [left.reflectionLabel, left.incidenceLabel].forEach((object) => {
            object.setAttribute({ strokeColor: faded ? "rgba(23, 107, 87, 0.25)" : "#176b57" });
        });
        const rightFaded = currentStep >= 11;
        [right.reflectedLine, right.normalLine, right.reflectionArc, right.incidenceArc].forEach((object) => {
            object.setAttribute({ strokeOpacity: rightFaded ? 0.25 : 1 });
        });
        [right.normalLabel, right.reflectionLabel, right.incidenceLabel].forEach((object) => {
            object.setAttribute({ strokeColor: rightFaded ? "rgba(168, 87, 56, 0.25)" : "#a85738" });
        });
        field.setAttribute({ visible: currentStep >= 11 });
        finalStepNote.hidden = currentStep !== 11;
        finalStepNote.classList.toggle("is-active", currentStep === 11);
        const measuring = [3, 4, 8, 9].includes(currentStep);
        protractorOverlay.toggleAttribute("hidden", !measuring);
        measurementDetail.hidden = !measuring;
        diagramContainer.classList.toggle("is-measuring", measuring);
        if (measuring) {
            const construction = currentStep <= 4 ? left : right;
            updateMeasurement(construction, currentStep === 4 || currentStep === 9);
        }
        const side = currentStep > 5 ? "rechts" : "links";
        const activeIndex = currentStep === 0 || currentStep === 11 ? -1 : (currentStep - 1) % instructionItems.length;
        instructionPanel.dataset.side = side;
        instructionItems.forEach((item, index) => {
            const active = index === activeIndex;
            item.classList.toggle("is-active", active);
            if (active) {
                item.setAttribute("aria-current", "step");
            } else {
                item.removeAttribute("aria-current");
            }
            item.querySelector(".side-label-text").textContent = side;
        });
        const angleText = activeIndex === 2 || activeIndex === 3
            ? ` De hoek is ${side === "links" ? left.angle : right.angle} graden.`
            : "";
        stepAnnouncement.textContent = currentStep === 11
            ? "Stap 11 van 11: het gekleurde gebied tussen de grenzen is het blikveld via de spiegel. De afronding is gemarkeerd onder de uitleg."
            : activeIndex < 0
                ? ""
                : `Stap ${currentStep} van 11, ${side}: ${instructionItems[activeIndex].querySelector(".instruction-text").textContent}${angleText}`;
        previousButton.disabled = currentStep === 0;
        nextButton.disabled = currentStep === 11;
        resetButton.disabled = currentStep === 0;
        board.update();
    };
    previousButton.addEventListener("click", () => {
        currentStep -= 1;
        update();
    });
    nextButton.addEventListener("click", () => {
        currentStep += 1;
        update();
    });
    resetButton.addEventListener("click", () => {
        currentStep = 0;
        update();
    });
    document.addEventListener("keydown", (event) => {
        if (event.defaultPrevented || event.isComposing || event.repeat || event.ctrlKey || event.altKey || event.metaKey) {
            return;
        }
        const target = event.target;
        if (target instanceof Element && target.closest("input, textarea, select, [contenteditable]:not([contenteditable='false']), [role='textbox'], [role='combobox'], [role='slider']")) {
            return;
        }
        let button;
        if (!event.shiftKey && event.key === "ArrowLeft") {
            button = previousButton;
        } else if (!event.shiftKey && event.key === "ArrowRight") {
            button = nextButton;
        } else if (event.key.toLowerCase() === "r") {
            button = resetButton;
        }
        if (button && !button.disabled) {
            event.preventDefault();
            button.click();
        }
    });
    update();
}
