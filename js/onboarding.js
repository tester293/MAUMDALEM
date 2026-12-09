/* ==========================================================
   2. 스플래시 스크린 & 온보딩 슬라이드 모듈
   ========================================================== */
// 스플래시 화면 제어: 초기 로드 시 자연스럽게 노출 후 페이드아웃
function hideSplashScreen() {
  const splash = document.getElementById('splash-screen');
  if (!splash || splash.classList.contains('is-fading')) return;
  splash.classList.add('is-fading');
  setTimeout(() => {
    if (splash.parentNode) splash.remove();
  }, 600);
}

const onboardingCards = [
  {kicker:'01 / 03 · YOUR DAILY MOOD',title:'마음 표정 캘린더', description:'오늘 하루를 기분에 맞게 이모티콘으로 표현해보세요.',art:'calendar'},
  {kicker:'02 / 03 · MY LITTLE DIARY',title:'나만의 일기장', description:'그날 있었던 소중한 생각들을 일기장에 차곡차곡 담아보세요.',art:'diary'},
  {kicker:'03 / 03 · WARM AI CHAT',title:'따뜻한 AI 위로 받기', description:'힘들 때 언제든 이야기를 나누고, 마음에 남는 위로는 보관해 간직해보세요.',art:'chat'}
];
let onboardingStep = 0;
let onboardingTransitioning = false;
const onboardingMotionReduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function paintOnboardingStep(index) {
  onboardingStep = Math.max(0, Math.min(index, onboardingCards.length - 1));
  const card = onboardingCards[onboardingStep];
  document.getElementById('entry-kicker').textContent = card.kicker;
  document.getElementById('entry-title').textContent = card.title;
  document.getElementById('entry-description').textContent = card.description;
  document.querySelector('#entry-art use').setAttribute('href', '#art-' + card.art);
  onboardingCards.forEach((_, i) => {
    const dot = document.getElementById('entry-dot-' + i);
    dot.classList.toggle('active', i === onboardingStep);
    dot.setAttribute('aria-current', i === onboardingStep ? 'step' : 'false');
  });
  document.getElementById('entry-next').innerHTML = onboardingStep === 2
    ? '시작하기 <i data-lucide="arrow-right" width="17"></i>'
    : '다음 <i data-lucide="arrow-right" width="17"></i>';
  if (window.lucide) lucide.createIcons();
}

function runOnboardingMotion(element, frames, options) {
  if (!element || typeof element.animate !== 'function') return null;
  return element.animate(frames, { fill: 'both', ...options });
}
function waitForOnboardingAnimations(animations) {
  return Promise.all(animations.filter(Boolean).map(animation => animation.finished.catch(() => {})));
}

async function setOnboardingStep(index, instant = false) {
  const target = Math.max(0, Math.min(Number(index) || 0, onboardingCards.length - 1));
  if (onboardingTransitioning) return;
  if (instant || target === onboardingStep || onboardingMotionReduced() || typeof Element.prototype.animate !== 'function') {
    paintOnboardingStep(target);
    return;
  }
  const direction = target > onboardingStep ? 1 : -1;
  const section = document.getElementById('entry-onboarding');
  const illustration = document.getElementById('entry-art');
  const kicker = document.getElementById('entry-kicker');
  const title = document.getElementById('entry-title');
  const description = document.getElementById('entry-description');
  const elements = [illustration, kicker, title, description];
  onboardingTransitioning = true;
  section.classList.add('slide-animating');
  section.setAttribute('aria-busy', 'true');
  let animations = [];
  try {
    animations = elements.map((element, i) => runOnboardingMotion(element,
      [{ opacity: 1, translate: '0px 0px' },
       { opacity: 0, translate: `${-direction * (i === 0 ? 34 : 22)}px 0px` }],
      { duration: 165 + (i === 0 ? 25 : 0), easing: 'cubic-bezier(.4,0,1,1)' }
    ));
    await waitForOnboardingAnimations(animations);
    paintOnboardingStep(target);
    animations.forEach(animation => animation && animation.cancel());
    animations = elements.map((element, i) => runOnboardingMotion(element,
      [{ opacity: 0, translate: `${direction * (i === 0 ? 38 : 25)}px 0px` },
       { opacity: 1, translate: '0px 0px' }],
      { duration: i === 0 ? 400 : 330, delay: i === 0 ? 0 : (i - 1) * 35,
        easing: 'cubic-bezier(.22,1,.36,1)' }
    ));
    await waitForOnboardingAnimations(animations);
  } finally {
    animations.forEach(animation => animation && animation.cancel());
    section.classList.remove('slide-animating');
    section.removeAttribute('aria-busy');
    onboardingTransitioning = false;
  }
}
function nextEntrySlide() {
  if (onboardingTransitioning) return;
  if (onboardingStep < 2) setOnboardingStep(onboardingStep + 1);
  else finishOnboarding();
}
async function finishOnboarding() {
  if (onboardingTransitioning) return;
  localStorage.setItem('maeumdallaem_onboarding_v1', 'seen');
  const section = document.getElementById('entry-onboarding');
  const welcome = document.getElementById('entry-welcome');
  if (onboardingMotionReduced() || typeof Element.prototype.animate !== 'function') {
    showEntryScreen('welcome');
    return;
  }
  onboardingTransitioning = true;
  let outgoing = null, incoming = null;
  try {
    outgoing = runOnboardingMotion(section,
      [{ opacity: 1, translate: '0px 0px' }, { opacity: 0, translate: '-25px 0px' }],
      { duration: 210, easing: 'ease-in' });
    await waitForOnboardingAnimations([outgoing]);
    showEntryScreen('welcome');
    outgoing && outgoing.cancel(); outgoing = null;
    incoming = runOnboardingMotion(welcome,
      [{ opacity: 0, translate: '28px 0px' }, { opacity: 1, translate: '0px 0px' }],
      { duration: 390, easing: 'cubic-bezier(.22,1,.36,1)' });
    await waitForOnboardingAnimations([incoming]);
  } finally {
    outgoing && outgoing.cancel();
    incoming && incoming.cancel();
    onboardingTransitioning = false;
  }
}
function showEntryScreen(stage) {
  const flow = document.getElementById('entry-flow');
  if (stage === 'hidden') {
    flow.classList.add('entry-is-hidden');
    flow.setAttribute('aria-hidden', 'true');
    return;
  }
  flow.classList.remove('entry-is-hidden');
  flow.removeAttribute('aria-hidden');
  document.getElementById('entry-onboarding').classList.toggle('entry-is-hidden', stage !== 'onboarding');
  document.getElementById('entry-welcome').classList.toggle('entry-is-hidden', stage !== 'welcome');
  document.getElementById('entry-skip').classList.toggle('entry-is-hidden', stage !== 'onboarding');
  if (stage === 'onboarding') paintOnboardingStep(0);
  if (window.lucide) lucide.createIcons();
}
function initEntryFlow() {
  if (currentUser && !new URLSearchParams(location.search).has('onboarding')) {
    showEntryScreen('hidden');
    return;
  }
  showEntryScreen('onboarding');
}

function browseAsGuest(){
  localStorage.setItem('maeumdallaem_onboarding_v1','seen');
  showEntryScreen('hidden');
  switchTab('home');
}
function toggleAuthPassword(id,button){
  const field=document.getElementById(id);if(!field)return;
  field.type=field.type==='password'?'text':'password';
  button.setAttribute('aria-label',field.type==='password'?'비밀번호 보기':'비밀번호 숨기기');
  button.innerHTML=field.type==='password'?'<i data-lucide="eye-off"></i>':'<i data-lucide="eye"></i>';
  if(window.lucide)lucide.createIcons();
}
function entrySocialNotReady(){window.alert('간편 로그인은 아직 연결되지 않았어요. 지금은 기존 마음달램 아이디로 로그인하거나 회원가입해 주세요.');}
