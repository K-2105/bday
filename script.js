// Personalise the photo filenames in this list if you prefer different names.
const PHOTO_FILES = Array.from({ length: 12 }, (_, index) => `photos/photo-${index + 1}.jpg`);
const PHOTO_CAPTIONS = [
  "a day to remember", "one for the scrapbook", "little moments",
  "the good old days", "a favourite memory", "just because",
  "somewhere in time", "this makes me smile", "a lovely little memory",
  "kept close", "another chapter", "more memories to come"
];

async function loadLetter() {
  const target = document.querySelector("#letter-content");
  try {
    const response = await fetch("letter.txt");
    if (!response.ok) throw new Error("letter.txt was not found");
    const text = (await response.text()).trim();
    if (!text || text.startsWith("PASTE YOUR LETTER")) {
      target.innerHTML = '<p class="letter-loading">Your letter will appear here once you add it to <code>letter.txt</code>.</p>';
      return;
    }
    target.replaceChildren();
    text.split(/\n\s*\n/).forEach(block => {
      const p = document.createElement("p");
      p.textContent = block.trim();
      target.appendChild(p);
    });
  } catch {
    target.innerHTML = '<p class="letter-loading">Add your letter to <code>letter.txt</code>, then refresh this page.</p>';
  }
}

function buildGallery() {
  const gallery = document.querySelector("#gallery");
  let loaded = 0;
  let resolved = 0;
  PHOTO_FILES.forEach((src, index) => {
    const figure = document.createElement("figure");
    figure.className = "photo-card";
    figure.style.setProperty("--tilt", `${index % 2 === 0 ? -1.4 : 1.3}deg`);
    const img = document.createElement("img");
    img.src = src;
    img.alt = `Birthday memory ${index + 1}`;
    img.loading = "lazy";
    img.onerror = () => { resolved++; figure.remove(); showEmptyGalleryWhenFinished(); };
    img.onload = () => {
      loaded++; resolved++;
      gallery.querySelector(".gallery-empty")?.remove();
      showEmptyGalleryWhenFinished();
    };
    const tag = document.createElement("span");
    tag.className = "photo-index";
    tag.textContent = String(index + 1).padStart(2, "0");
    const caption = document.createElement("figcaption");
    caption.textContent = PHOTO_CAPTIONS[index] || "a memory to keep";
    figure.append(img, tag, caption);
    gallery.appendChild(figure);
  });
  function showEmptyGalleryWhenFinished() {
    if (resolved === PHOTO_FILES.length && loaded === 0) {
      gallery.innerHTML = '<div class="gallery-empty">Your photographs will live here.<br><small>Add images to the <code>photos</code> folder to fill this little gallery.</small></div>';
    }
  }
}

const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add("visible");
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });
document.querySelectorAll(".reveal").forEach(el => observer.observe(el));

loadLetter();
buildGallery();

const cake = document.querySelector("#cake-art");
const micButton = document.querySelector("#mic-button");
const blowButton = document.querySelector("#blow-button");
const relightButton = document.querySelector("#relight-button");
const statusText = document.querySelector("#cake-status");
const wishMessage = document.querySelector("#wish-message");
let audioContext, analyser, micStream, micFrame, loudSince = null;

function extinguishCandles() {
  if (cake.classList.contains("is-out")) return;
  cake.classList.add("is-out");
  wishMessage.hidden = false;
  statusText.textContent = "You did it. Make that wish count. ♡";
  micButton.textContent = "Candles are out";
  micButton.disabled = true;
  stopMicrophone();
}
function relightCandles() {
  cake.classList.remove("is-out");
  wishMessage.hidden = true;
  statusText.textContent = "The candles are waiting for you.";
  micButton.disabled = false;
  micButton.innerHTML = 'Enable microphone <span>↗</span>';
}
async function enableMicrophone() {
  if (!navigator.mediaDevices?.getUserMedia) {
    statusText.textContent = "Microphone access isn't available here — use the tap option instead.";
    return;
  }
  try {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 1024;
    audioContext.createMediaStreamSource(micStream).connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    statusText.textContent = "Microphone ready. Give the candles a gentle blow!";
    micButton.textContent = "Listening for your wish…";
    const listen = () => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (const sample of data) {
        const value = (sample - 128) / 128;
        sum += value * value;
      }
      const rms = Math.sqrt(sum / data.length);
      if (rms > 0.105) {
        if (!loudSince) loudSince = performance.now();
        if (performance.now() - loudSince > 650) { extinguishCandles(); return; }
      } else loudSince = null;
      micFrame = requestAnimationFrame(listen);
    };
    listen();
  } catch {
    statusText.textContent = "No microphone permission — no worries, tap the button below instead.";
  }
}
function stopMicrophone() {
  if (micFrame) cancelAnimationFrame(micFrame);
  if (micStream) micStream.getTracks().forEach(track => track.stop());
  if (audioContext && audioContext.state !== "closed") audioContext.close();
  micStream = null;
}
micButton.addEventListener("click", enableMicrophone);
blowButton.addEventListener("click", extinguishCandles);
relightButton.addEventListener("click", relightCandles);
window.addEventListener("pagehide", stopMicrophone);