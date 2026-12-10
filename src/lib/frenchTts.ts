let cachedVoices: SpeechSynthesisVoice[] = [];
let voicesInitialized = false;

function refreshVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  cachedVoices = window.speechSynthesis.getVoices();
}

export function initVoices() {
  if (voicesInitialized || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }
  voicesInitialized = true;
  refreshVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
}

function getFrenchVoice(): SpeechSynthesisVoice | null {
  if (cachedVoices.length === 0) {
    refreshVoices();
  }
  return (
    cachedVoices.find((v) => v.lang.toLowerCase() === 'fr-fr') ||
    cachedVoices.find((v) => v.lang.toLowerCase().startsWith('fr')) ||
    null
  );
}

export function speakFrench(text: string, btn?: HTMLElement) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) {
    return;
  }

  initVoices();

  const synth = window.speechSynthesis;
  const wasActive = synth.speaking || synth.pending;
  if (wasActive) {
    synth.cancel();
  }
  if (synth.paused) {
    synth.resume();
  }

  const startSpeaking = () => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'fr-FR';
    utterance.rate = 0.9;

    const voice = getFrenchVoice();
    if (voice) utterance.voice = voice;

    if (btn) {
      btn.classList.add('is-speaking');
      utterance.onend = () => btn.classList.remove('is-speaking');
      utterance.onerror = () => btn.classList.remove('is-speaking');
    }

    synth.speak(utterance);
  };

  // Chromium can drop a new utterance if speak() runs in the same tick as cancel().
  if (wasActive) {
    window.setTimeout(startSpeaking, 50);
  } else {
    startSpeaking();
  }
}
