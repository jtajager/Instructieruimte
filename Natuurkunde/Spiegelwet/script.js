const incidenceInstruction = "Leg het middelpunt op het snijpunt en de lange zijde langs de normaal. Lees hoek i af.";
const reflectionInstruction = "Draai de geodriehoek om en lees de hoek van terugkaatsing t af.";

const steps = [
    {
        code: "a",
        part: "a",
        title: "Spiegelbeeld van punt K",
        explanation: "Teken het beeldpunt even ver achter de spiegel als K ervoor. Verbind beide punten met een stippellijn."
    },
    {
        code: "b1",
        part: "b",
        title: "Kijklijn naar het spiegelbeeld",
        explanation: "Teken eerst een stippellijn van het oog van Pope naar het spiegelbeeldpunt."
    },
    {
        code: "b2",
        part: "b",
        title: "Snijpunt met de spiegel.",
        explanation: "Markeer waar de kijklijn de spiegel raakt. Daar wordt het licht teruggekaatst."
    },
    {
        code: "b3",
        part: "b",
        title: "De lichtstraal tekenen",
        explanation: "Teken de lichtstraal van K via de spiegel naar het oog. De pijlen geven de lichtrichting aan."
    },
    {
        code: "c1",
        part: "c",
        title: "De normaal",
        explanation: "Teken door het snijpunt een normaal: een lijn die loodrecht op de spiegel staat."
    },
    {
        code: "c2",
        part: "c",
        title: "Hoek van inval en hoek van terugkaatsing",
        explanation: "Markeer de hoeken van inval en terugkaatsing."
    },
    {
        code: "c3",
        part: "c",
        title: "Meet de hoek van inval",
        explanation: incidenceInstruction
    },
    {
        code: "c4",
        part: "c",
        title: "Meet de hoek van inval",
        explanation: `${incidenceInstruction} De hoek van inval (i) is ongeveer 19°.`
    },
    {
        code: "c5",
        part: "c",
        title: "Meet de hoek van terugkaatsing",
        explanation: reflectionInstruction
    },
    {
        code: "c6",
        part: "c",
        title: "Meet de hoek van terugkaatsing",
        explanation: `${reflectionInstruction} De hoek van terugkaatsing (t) is ook ongeveer 19°.`
    },
    {
        code: "c7",
        part: "c",
        title: "Controleer de spiegelwet",
        explanation: "De hoek van inval en de hoek van terugkaatsing zijn allebei ongeveer 19°. Ze zijn even groot: de spiegelwet klopt."
    }
];

const previousButton = document.querySelector("#previous-button");
const nextButton = document.querySelector("#next-button");
const resetButton = document.querySelector("#reset-button");
const stepTitle = document.querySelector("#step-title");
const stepExplanation = document.querySelector("#step-explanation");
const progressText = document.querySelector("#progress-text");
const progressFill = document.querySelector("#progress-fill");
const stepLayers = document.querySelectorAll(".step-layer");
const taskItems = document.querySelectorAll(".task-item");
const lightRayLayer = document.querySelector(".step-4");
const geoUp = document.querySelector("#geo-up");
const geoDown = document.querySelector("#geo-down");
const incidenceDetail = document.querySelector("#incidence-detail");
const reflectionDetail = document.querySelector("#reflection-detail");

let currentStep = 0;
let transitionTask = null;

function renderStep() {
    const step = currentStep > 0 ? steps[currentStep - 1] : null;
    const activePart = transitionTask || (step ? step.part : "");
    let nextLabel = "Volgende";
    if (!transitionTask) {
        if (currentStep === 0) {
            nextLabel = "Naar a";
        } else if (currentStep === 1) {
            nextLabel = "Naar b";
        } else if (currentStep === 4) {
            nextLabel = "Naar c";
        }
    }

    stepLayers.forEach((layer) => {
        const layerStep = Number(layer.classList[1].replace("step-", ""));
        layer.classList.toggle("is-visible", layerStep <= currentStep);
    });
    geoDown.classList.toggle("is-visible", step?.code === "c3" || step?.code === "c4");
    incidenceDetail.classList.toggle("is-visible", step?.code === "c3" || step?.code === "c4");
    geoUp.classList.toggle("is-visible", step?.code === "c5" || step?.code === "c6");
    reflectionDetail.classList.toggle("is-visible", step?.code === "c5" || step?.code === "c6");

    taskItems.forEach((item) => {
        const isActive = item.dataset.taskItem === activePart;
        item.classList.toggle("is-active", isActive);
        if (isActive) {
            item.setAttribute("aria-current", "step");
        } else {
            item.removeAttribute("aria-current");
        }
    });

    previousButton.disabled = currentStep === 0 && !transitionTask;
    nextButton.disabled = currentStep === steps.length && !transitionTask;
    nextButton.innerHTML = `${nextLabel} <span aria-hidden="true">→</span>`;

    if (transitionTask) {
        if (transitionTask === "a") {
            stepTitle.textContent = "Opdracht a gestart";
            stepExplanation.textContent = "We maken eerst opdracht a. Klik op Volgende om te zien hoe je het spiegelbeeld van punt K tekent.";
        } else if (transitionTask === "b") {
            stepTitle.textContent = "Opdracht b: lichtstraal van kaars naar oog";
            stepExplanation.textContent = "In opdracht b gaan we de lichtstraal van punt K naar het oog tekenen. Klik op Volgende om te zien hoe dat moet.";
        } else {
            stepTitle.textContent = "Spiegelwet";
            stepExplanation.textContent = "Nu de lichtstraal is getekend, kunnen we controleren of de spiegelwet klopt in jouw tekening.";
        }
        progressText.textContent = `Onderdeel ${transitionTask} gestart`;
    } else if (currentStep === 0) {
        stepTitle.textContent = "Hoe teken je een lichtstraal via de spiegel?";
        stepExplanation.textContent = "Volg de deelopdrachten links en bouw de tekening stap voor stap op.";
        progressText.textContent = "Klaar om te beginnen";
    } else {
        stepTitle.textContent = step.title;
        stepExplanation.textContent = step.explanation;
        progressText.textContent = currentStep === steps.length
            ? "Opdracht afgerond"
            : `Onderdeel ${step.part} actief`;
    }

    progressFill.style.width = `${(currentStep / steps.length) * 100}%`;
}

nextButton.addEventListener("click", () => {
    if (transitionTask) {
        transitionTask = null;
        currentStep += 1;
    } else if (currentStep === 0) {
        transitionTask = "a";
    } else if (currentStep === 1) {
        transitionTask = "b";
    } else if (currentStep === 4) {
        lightRayLayer.classList.add("is-complete");
        transitionTask = "c";
    } else if (currentStep === 3) {
        lightRayLayer.classList.remove("is-complete");
        currentStep += 1;
    } else if (currentStep < steps.length) {
        currentStep += 1;
    }
    renderStep();
});

previousButton.addEventListener("click", () => {
    if (transitionTask) {
        transitionTask = null;
    } else if (currentStep > 0) {
        currentStep -= 1;
    }
    renderStep();
});

resetButton.addEventListener("click", () => {
    currentStep = 0;
    transitionTask = null;
    lightRayLayer.classList.remove("is-complete");
    renderStep();
});

renderStep();
