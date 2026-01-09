/* BritCoach PWA */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js'));
}

let voices = [];
function pickBritishVoice() {
  const enGB = voices.filter(v => /en-GB|English \(United Kingdom\)/i.test(v.name + ' ' + v.lang));
  return enGB[0] || voices.find(v => /english/i.test(v.lang)) || voices[0];
}
function speak(text) {
  const rate = parseFloat(document.getElementById('rate').value || '1.0');
  const u = new SpeechSynthesisUtterance(text);
  u.rate = rate;
  const v = pickBritishVoice();
  if (v) u.voice = v;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
function loadVoices() { voices = speechSynthesis.getVoices(); }
speechSynthesis.onvoiceschanged = loadVoices; loadVoices();

/* Lessons */
const lessons = {
  greetings: [
    {prompt:"Say hello to your teacher.", answer:"Hello, sir."},
    {prompt:"Ask politely how someone is.", answer:"How are you?"},
    {prompt:"Say goodbye formally.", answer:"Goodbye."}
  ],
  pronouns: [
    {prompt:"Translate: Yo soy Ahmed.", answer:"I am Ahmed."},
    {prompt:"Translate: Ellos son mis amigos.", answer:"They are my friends."},
    {prompt:"Translate: Ella no está aquí.", answer:"She is not here."}
  ],
  toBe: [
    {prompt:"Complete: I ___ British.", answer:"am"},
    {prompt:"Complete: They ___ very kind.", answer:"are"},
    {prompt:"Complete: He ___ a doctor.", answer:"is"}
  ],
  vocabDaily: [
    {prompt:"Say: I would like a cup of tea.", answer:"I would like a cup of tea."},
    {prompt:"Say: Where is the underground station?", answer:"Where is the underground station?"}
  ]
};

let queue = [];
let idx = 0;
function startLesson() {
  const key = document.getElementById('lessonPicker').value;
  queue = [...lessons[key]];
  idx = 0;
  showPrompt();
}
function showPrompt() {
  const p = queue[idx];
  document.getElementById('prompt').textContent = p ? p.prompt : "Finished. Choose another lesson.";
}
document.getElementById('startBtn').onclick = startLesson;
document.getElementById('nextBtn').onclick = () => { idx = Math.min(idx+1, queue.length-1); showPrompt(); };
document.getElementById('speakBtn').onclick = () => {
  const p = queue[idx]; if (p) speak(p.prompt);
};

/* Simple British spelling normaliser */
function britishify(text) {
  if (!document.getElementById('britSpelling').checked) return text;
  return text
    .replace(/\bcolor\b/gi,"colour")
    .replace(/\bfavorite\b/gi,"favourite")
    .replace(/\borganize\b/gi,"organise")
    .replace(/\bcenter\b/gi,"centre");
}

/* Basic checker with hints */
function normalise(s){ return s.trim().replace(/\s+/g,' ').toLowerCase(); }
function levenshtein(a, b){
  if(a===b) return 0; const m=a.length,n=b.length;
  const dp=new Array(n+1); for(let j=0;j<=n;j++) dp[j]=j;
  for(let i=1;i<=m;i++){ let prev=dp[0]++; let tmp;
    for(let j=1;j<=n;j++){ tmp=dp[j];
      dp[j]=a[i-1]===b[j-1]?prev:Math.min(prev+1, dp[j]+1, dp[j-1]+1);
      prev=tmp;
    }
  } return dp[n];
}
async function checkAnswer() {
  const p = queue[idx]; if (!p) return;
  const target = normalise(britishify(p.answer));
  const user = normalise(britishify(document.getElementById('answer').value || ""));
  const dist = levenshtein(user, target);
  let msg = "";
  if (user.length===0) { msg = "Try saying or typing your answer."; }
  else if (dist === 0) { msg = "✅ Excellent! That’s exactly right."; }
  else {
    msg = `Almost. Try again.\n• Expected: “${p.answer}”\n• You said: “${document.getElementById('answer').value}”`;
    // Grammar hint: simple contractions & to be
    if (/^i am\b/.test(user) && /i'm/.test(target)) msg += `\nHint: Use the contraction “I'm”.`;
    if (/they is\b/.test(user)) msg += `\nHint: With “they”, use “are”: “They are…”.`;
  }
  document.getElementById('feedback').textContent = msg;
  speak(msg.replace(/["“”]/g,''));
}

document.getElementById('checkBtn').onclick = checkAnswer;

/* Speech recognition (best-effort; fallback to keyboard mic) */
let rec;
const recBtn = document.getElementById('recBtn');
const recStatus = document.getElementById('recStatus');
function setupRec(){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR){ recBtn.disabled = true; recStatus.textContent = "dictate via keyboard mic"; return; }
  rec = new SR();
  rec.continuous = false; rec.interimResults = false;
  rec.lang = 'en-GB';
  rec.onresult = (e)=>{
    const txt = Array.from(e.results).map(r=>r[0].transcript).join(' ');
    document.getElementById('answer').value = txt;
    recStatus.textContent = "heard";
  };
  rec.onerror = ()=>{ recStatus.textContent = "mic error"; };
  rec.onend = ()=>{ recBtn.disabled = false; recStatus.textContent = "mic off"; };
}
setupRec();
recBtn.onclick = ()=>{ if (rec){ recBtn.disabled = true; recStatus.textContent = "listening…"; rec.start(); } };

/* Install prompt */
let deferredPrompt;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); deferredPrompt = e;
  const btn = document.getElementById('installBtn'); btn.hidden = false;
  btn.onclick = async ()=>{ if (!deferredPrompt) return; deferredPrompt.prompt(); deferredPrompt = null; btn.hidden = true; };
});
