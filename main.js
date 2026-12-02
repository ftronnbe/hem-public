// Matro — scroll effects. Everything degrades to a plain page without JavaScript or with
// reduced motion.
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
// The English pages live in en/ and share the images: `data-base` on <body> is the way back up.
const base = document.body.dataset.base || "";
const english = document.documentElement.lang === "en";

// Dish photos for the strip, twice over so the loop has no seam.
for (const row of document.querySelectorAll("[data-dishes]")) {
  const names = row.dataset.dishes.split(" ");
  for (const name of [...names, ...names]) {
    const picture = document.createElement("picture");
    picture.innerHTML = `<source srcset="${base}img/dishes/${name}.avif" type="image/avif">` +
      `<img src="${base}img/dishes/${name}.jpg" alt="" loading="lazy" decoding="async" width="220" height="160">`;
    row.append(picture);
  }
}

// The strip's pause button (it also stops on hover and while it has keyboard focus).
const strip = document.querySelector(".strip");
const pause = document.querySelector(".strip-pause");
pause?.addEventListener("click", () => {
  const paused = strip.classList.toggle("paused");
  pause.textContent = english ? (paused ? "Play the photos" : "Pause the photos") : (paused ? "Spela bilderna" : "Pausa bilderna");
});

// Fade things in as they arrive.
const reveal = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); reveal.unobserve(e.target); }
}, { rootMargin: "0px 0px -10% 0px" });
document.querySelectorAll("[data-reveal]").forEach((el) => reveal.observe(el));

// The statement: one span per word; *word* is a highlight.
const statement = document.querySelector("[data-words]");
const words = [];
if (statement) {
  statement.innerHTML = statement.textContent.trim().split(/\s+/).map((w) => {
    const hl = w.startsWith("*");
    return `<span class="w${hl ? " hl" : ""}">${w.replaceAll("*", "")}</span>`;
  }).join(" ");
  words.push(...statement.querySelectorAll(".w"));
}

// The story: the step in the middle of the screen picks the phone's screen and the light.
const steps = [...document.querySelectorAll(".step")];
const screens = [...document.querySelectorAll(".story-phone .screens > *")];
const toneObserver = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    const i = steps.indexOf(e.target);
    steps.forEach((s, j) => s.classList.toggle("active", j === i));
    screens.forEach((s, j) => {
      const was = s.classList.contains("active");
      s.classList.toggle("active", j === i);
      if (s.tagName === "VIDEO" && was !== (j === i)) {
        if (j === i) s.currentTime = 0; // a film starts over when its step arrives
        playIfShown(s);
      }
    });
    document.body.dataset.tone = e.target.dataset.tone;
  }
}, { rootMargin: "-45% 0px -45% 0px" });
steps.forEach((s) => toneObserver.observe(s));
// Back to warm above and below the story.
const warm = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) document.body.dataset.tone = "warm";
}, { rootMargin: "-45% 0px -45% 0px" });
document.querySelectorAll(".hero, .split, .values, .closing").forEach((s) => warm.observe(s));

// The hero's three phones fan out, then fold together as you scroll; the pointer tilts them.
const left = document.querySelector(".stage .left");
const right = document.querySelector(".stage .right");
const center = document.querySelector(".stage .center");
const bar = document.querySelector(".nav .progress");
let tiltX = 0, tiltY = 0;

function frame() {
  const y = scrollY;
  const vh = innerHeight;
  const p = Math.min(1, Math.max(0, y / (vh * 0.9)));
  const spread = innerWidth < 900 ? 0.62 : innerWidth < 1240 ? 0.72 : 1;
  if (center) {
    const lift = reduced ? 0 : p;
    center.style.transform = `translate(-50%, -50%) translateY(${-lift * 40}px) rotateX(${tiltY * 6}deg) rotateY(${tiltX * 8}deg)`;
    left.style.transform = `translate(-50%, -50%) translateX(${(-58 + lift * 30) * spread}%) translateY(${4 + lift * 10}%) rotate(${-9 + lift * 6}deg) scale(.86) rotateY(${tiltX * 8}deg)`;
    right.style.transform = `translate(-50%, -50%) translateX(${(58 - lift * 30) * spread}%) translateY(${4 + lift * 10}%) rotate(${9 - lift * 6}deg) scale(.86) rotateY(${tiltX * 8}deg)`;
  }
  if (bar) {
    const max = document.documentElement.scrollHeight - vh;
    bar.style.setProperty("--progress", max > 0 ? (y / max).toFixed(4) : 0);
  }
  // Words light up once they pass 60% of the screen height.
  for (const w of words) w.classList.toggle("on", reduced || w.getBoundingClientRect().top < vh * 0.6);
}

let queued = false;
function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; frame(); });
}
addEventListener("scroll", schedule, { passive: true });
addEventListener("resize", schedule);
if (!reduced && matchMedia("(pointer: fine)").matches) {
  addEventListener("pointermove", (e) => {
    tiltX = (e.clientX / innerWidth - 0.5) * 2;
    tiltY = -(e.clientY / innerHeight - 0.5) * 2;
    schedule();
  }, { passive: true });
}
frame();

// The demo and story films play while on screen (never with reduced motion: the poster stays).
// In the story phone the films are stacked, so only the one that is its screen plays.
function playIfShown(v) {
  const shown = v.dataset.onScreen === "true" && (!v.closest(".screens") || v.classList.contains("active"));
  if (shown && !reduced) { v.preload = "auto"; v.play().catch(() => {}); }
  else v.pause();
}
if (!reduced) {
  const films = new IntersectionObserver((entries) => {
    for (const e of entries) {
      e.target.dataset.onScreen = e.isIntersecting;
      playIfShown(e.target);
    }
  }, { threshold: 0.25 });
  document.querySelectorAll(".demo video, .story video").forEach((v) => films.observe(v));
}

// "Get the app" bar on Android (Chrome has no banner of its own; Safari on iPhone and iPad shows
// its own from the apple-itunes-app tag in <head>). Dismissed for 30 days.
(() => {
  if (!/Android/i.test(navigator.userAgent)) return;
  try { if (Date.now() < Number(localStorage.getItem("matro-banner-off") || 0)) return; } catch (e) {}
  const bar = document.createElement("aside");
  bar.className = "app-banner";
  bar.setAttribute("aria-label", english ? "Get the app" : "Hämta appen");
  bar.innerHTML = `<button type="button" class="app-banner-x" aria-label="${english ? "Close" : "Stäng"}">×</button>` +
    `<span class="app-banner-mark" aria-hidden="true"></span>` +
    `<span class="app-banner-text"><strong>Matro</strong><small>${english ? "Free on Google Play" : "Gratis på Google Play"}</small></span>` +
    `<a class="app-banner-go" href="https://play.google.com/store/apps/details?id=se.flipware.hem">${english ? "Get" : "Hämta"}</a>`;
  bar.querySelector("button").addEventListener("click", () => {
    bar.remove();
    document.body.classList.remove("has-banner");
    try { localStorage.setItem("matro-banner-off", String(Date.now() + 30 * 864e5)); } catch (e) {}
  });
  document.body.prepend(bar);
  document.body.classList.add("has-banner");
})();
