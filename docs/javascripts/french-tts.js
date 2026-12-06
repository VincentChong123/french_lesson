(() => {
  const FRENCH_HEADERS = new Set(["french", "native french"]);

  function getFrenchVoice() {
    const voices = window.speechSynthesis.getVoices();
    return (
      voices.find((v) => v.lang.toLowerCase() === "fr-fr") ||
      voices.find((v) => v.lang.toLowerCase().startsWith("fr")) ||
      null
    );
  }

  function speakFrench(text, btn) {
    if (!("speechSynthesis" in window) || !text) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "fr-FR";
    utterance.rate = 0.9;

    const voice = getFrenchVoice();
    if (voice) utterance.voice = voice;

    if (btn) {
      btn.classList.add("is-speaking");
      utterance.onend = () => btn.classList.remove("is-speaking");
      utterance.onerror = () => btn.classList.remove("is-speaking");
    }

    window.speechSynthesis.speak(utterance);
  }

  function attachSpeakButton(target, text) {
    if (target.dataset.ttsAttached === "true") return;
    const cleanText = (text || "").trim();
    if (!cleanText) return;

    target.dataset.ttsAttached = "true";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "fr-tts-btn";
    btn.title = `Listen: ${cleanText}`;
    btn.setAttribute("aria-label", `Pronounce ${cleanText} in French`);
    btn.textContent = "🔊";
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      speakFrench(cleanText, btn);
    });

    target.appendChild(document.createTextNode(" "));
    target.appendChild(btn);
  }

  function initFrenchTTS() {
    if (!("speechSynthesis" in window)) return;

    // 1. Any element explicitly marked with lang="fr"
    document.querySelectorAll('[lang="fr"]').forEach((el) => {
      attachSpeakButton(el, el.textContent);
    });

    // 2. Any table column titled "French" or "Native French"
    document.querySelectorAll("table").forEach((table) => {
      const headers = Array.from(table.querySelectorAll("thead th"));
      headers.forEach((th, colIdx) => {
        const headerText = th.textContent.trim().toLowerCase();
        if (!FRENCH_HEADERS.has(headerText)) return;

        table.querySelectorAll("tbody tr").forEach((row) => {
          const cell = row.children[colIdx];
          if (cell && !cell.querySelector('[lang="fr"]')) {
            attachSpeakButton(cell, cell.textContent);
          }
        });
      });
    });
  }

  if (typeof document$ !== "undefined" && document$.subscribe) {
    document$.subscribe(initFrenchTTS);
  } else {
    document.addEventListener("DOMContentLoaded", initFrenchTTS);
  }
})();
