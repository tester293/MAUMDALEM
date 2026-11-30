/* ==========================================================
   4. 홈 화면(위로 문구·실시간 날씨·감정 캘린더·1분 마음 안정·배너 캐러셀) 모듈
   ========================================================== */
const comfortQuotes = [
            "“조금 서툴러도 괜찮아요, 오늘의 당신도 참 소중합니다.”",
            "“오늘 하루도 버텨내느라 수고 많았어요. 가만히 숨을 고르며 쉬어가세요.”",
            "“꽃이 피는 시기가 다르듯, 당신의 속도도 그저 아름다워요.”",
            "“마음이 지칠 땐 잠시 눈을 감고 따뜻한 차 한 잔의 여유를 가져보세요.”",
            "“당신의 오늘은 그 자체로 찬란하고 빛나는 하루예요.”"
        ];

        function setRandomComfortQuote() {
            const quoteEl = document.getElementById('today-comfort-quote');
            if(quoteEl) {
                const randomIndex = Math.floor(Math.random() * comfortQuotes.length);
                quoteEl.innerText = comfortQuotes[randomIndex];
            }
        }

        const nowInit = new Date();
        document.getElementById('diary-modal-date').innerText = `${nowInit.getFullYear()}년 ${nowInit.getMonth()+1}월 ${nowInit.getDate()}일`;

        let cloudDataReady = false;
        let cloudLoadError = null;

function closeAlarmBanner() {
            const banner = document.getElementById('alarm-banner');
            banner.style.opacity = '0'; banner.style.transform = 'scale(0.95)';
            setTimeout(() => { banner.style.display = 'none'; }, 200);
        }

async function fetchRealtimeWeather() {
            if (navigator.geolocation) {
                navigator.geolocation.getCurrentPosition(async (position) => {
                    loadWeatherData(position.coords.latitude, position.coords.longitude);
                }, () => { loadWeatherData(37.5665, 126.9780); });
            } else { loadWeatherData(37.5665, 126.9780); }
        }

        async function loadWeatherData(lat, lon) {
            try {
                const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=temperature_2m,weathercode&current_weather=true`);
                const data = await response.json();
                if (data && data.hourly) {
                    const times = data.hourly.time; const temps = data.hourly.temperature_2m; const codes = data.hourly.weathercode;
                    const nowIndex = times.findIndex(t => new Date(t) >= new Date());
                    if (nowIndex !== -1) {
                        const gridEl = document.getElementById('weather-forecast-grid'); let html = '';
                        for (let i = 0; i < 5; i++) {
                            const targetIdx = nowIndex + (i * 3);
                            if (targetIdx < times.length) {
                                const tStr = new Date(times[targetIdx]).getHours() + '시';
                                const temp = Math.round(temps[targetIdx]); const code = codes[targetIdx];
                                let iconName = 'sun';
                                if (code >= 1 && code <= 3) iconName = 'cloud';
                                if (code >= 51 && code <= 67) iconName = 'cloud-rain';
                                if (code >= 71) iconName = 'snowflake';
                                html += `<div class="p-2 rounded-xl flex flex-col items-center space-y-1 border border-[var(--border-color)]" style="background-color: var(--sub-bg);">
                                        <span class="text-[10px] opacity-70">${tStr}</span>
                                        <i data-lucide="${iconName}" class="w-4 h-4" style="color: var(--primary);"></i>
                                        <span class="text-[10px] font-bold" style="color: var(--primary);">${temp}°</span>
                                    </div>`;
                            }
                        }
                        gridEl.innerHTML = html;
                        lucide.createIcons();
                    }
                }
            } catch (e) { console.error("날씨 연동 오류", e); }
        }

        const moodMeta = {
            '😊': {label:'기쁨', color:'#e3b75e', height:100},
            '😌': {label:'평온', color:'#79b39e', height:78},
            '😢': {label:'슬픔', color:'#87aacf', height:52},
            '😡': {label:'화남', color:'#ce8e8e', height:30}
        };
        function moodDateKey(date) { return `${date.getFullYear()}-${date.getMonth()+1}-${date.getDate()}`; }
        function dateFromDiary(dateText) {
            const match = String(dateText || '').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
            return match ? `${match[1]}-${match[2].padStart(2,'0')}-${match[3].padStart(2,'0')}` : '';
        }
        function moveCalendarMonth(step) {
            calendarViewDate = new Date(calendarViewDate.getFullYear(), calendarViewDate.getMonth()+step, 1);
            const now = new Date();
            selectedMoodDate = calendarViewDate.getFullYear()===now.getFullYear() && calendarViewDate.getMonth()===now.getMonth()
                ? now : new Date(calendarViewDate.getFullYear(),calendarViewDate.getMonth(),1);
            renderCalendar();
        }
        function goCalendarToday() {
            const now = new Date();
            calendarViewDate = new Date(now.getFullYear(),now.getMonth(),1);
            selectedMoodDate = now;
            renderCalendar();
        }
        function selectCalendarDate(key) {
            const parts = key.split('-').map(Number);
            const date = new Date(parts[0], parts[1]-1, parts[2]);
            const today = new Date(); today.setHours(0,0,0,0);
            if (date > today) { alertBox('미래 날짜에는 감정을 기록할 수 없어요.'); return; }
            selectedMoodDate = date;
            renderCalendar();
        }
        function renderCalendar() {
            const year = calendarViewDate.getFullYear(), month=calendarViewDate.getMonth();
            const today=new Date(), todayKey=moodDateKey(today), selectedKey=moodDateKey(selectedMoodDate);
            document.getElementById('cal-month-num').textContent=String(month+1).padStart(2,'0');
            const monthNames=['January','February','March','April','May','June','July','August','September','October','November','December'];
            document.getElementById('cal-year-text').textContent=`${year} ${monthNames[month]}`;
            const first=new Date(year,month,1).getDay(), last=new Date(year,month+1,0).getDate();
            const counts={}; Object.keys(moodMeta).forEach(k=>counts[k]=0);
            let html = '';
            for(let i=0;i<first;i++)html+='<div aria-hidden="true"></div>';
            const todayStart = new Date(today.getFullYear(),today.getMonth(),today.getDate());
            for(let d=1;d<=last;d++){
                const date=new Date(year,month,d), key=moodDateKey(date), emoji=moodData[key]||'';
                if(Object.prototype.hasOwnProperty.call(counts,emoji))counts[emoji]++;
                const classes=['calendar-day',key===todayKey?'is-today':'',key===selectedKey?'is-selected':''].filter(Boolean).join(' ');
                html+=`<div><button class="${classes}" onclick="selectCalendarDate('${key}')" ${date>todayStart?'disabled title="미래 날짜"':''} aria-label="${year}년 ${month+1}월 ${d}일 ${emoji ? (moodMeta[emoji]?.label||'기록됨') : '기록 없음'}" aria-pressed="${key===selectedKey}"><span class="day-num">${d}</span><span class="${emoji?'day-emoji':'day-empty'}">${escapeHtml(emoji || '·')}</span></button></div>`;
            }
            document.getElementById('calendar-grid').innerHTML=html;
            const sum=Object.values(counts).reduce((a,b)=>a+b,0);
            const summary=document.getElementById('calendar-summary');
            summary.innerHTML=`<span class="summary-chip">선택한 달 기록 <strong>${sum}일</strong></span>`+
                Object.entries(moodMeta).map(([emoji,meta])=>`<span class="summary-chip">${emoji} ${meta.label} <strong>${counts[emoji]}일</strong></span>`).join('');
            renderCalendarMoodPicker();

            if(typeof lucide!=='undefined')lucide.createIcons();
        }
        function renderCalendarMoodPicker() {
            const picker=document.getElementById('calendar-mood-picker');
            if(!picker)return;
            const date=selectedMoodDate;
            const key=moodDateKey(date), chosen=moodData[key]||'';
            const buttons=Object.entries(moodMeta).map(([emoji,meta])=>
                `<button type="button" class="calendar-pick-emoji ${emoji===chosen?'selected':''}" onclick="stampMood('${emoji}','${meta.label}')" aria-label="${meta.label} 이모티콘 붙이기" aria-pressed="${emoji===chosen}" title="${meta.label}"><span class="pick-face">${emoji}</span><span>${meta.label}</span></button>`
            ).join('');
            picker.innerHTML=`<div class="calendar-picker-heading"><span><i data-lucide="smile-plus"></i> <strong>${date.getMonth()+1}월 ${date.getDate()}일</strong> 이모티콘 붙이기</span><span class="calendar-picker-caption">${chosen?'다른 표정으로 바꿀 수 있어요':'표정을 골라 기록해요'}</span></div>`+
                `<div class="calendar-picker-row">${buttons}`+
                (chosen?'<button type="button" class="calendar-remove-emoji" onclick="removeSelectedCalendarEmoji()" aria-label="선택한 날짜의 이모티콘 지우기"><i data-lucide="eraser"></i><span>지우기</span></button>':'')+'</div>';
        }
        async function removeSelectedCalendarEmoji() {
            if(!currentUser){alertBox('로그인 후 사용할 수 있어요.');openLoginModal();return;}
            if(!cloudDataReady){showCloudWarning(cloudLoadError);return;}
            const key=moodDateKey(selectedMoodDate);
            if(!Object.prototype.hasOwnProperty.call(moodData,key))return;
            const old=moodData[key]; delete moodData[key];
            if(!(await saveUserDataToCloud())){
                moodData[key]=old;
                renderCalendar();renderMoodReport();
                alertBox('저장에 실패해 이모티콘을 유지했어요.');return;
            }
            renderCalendar();renderMoodReport();updateMyPageStats();
            alertBox('선택한 날짜의 이모티콘을 지웠어요.');
        }
        async function stampMood(emoji, label) {
            if (!currentUser) { alertBox('로그인 후 이용할 수 있습니다.');openLoginModal();return; }
            if (!cloudDataReady) { showCloudWarning(cloudLoadError); return; }
            const today=new Date();today.setHours(0,0,0,0);
            if(selectedMoodDate>today){alertBox('미래 날짜에는 감정을 기록할 수 없어요.');return;}
            const key=moodDateKey(selectedMoodDate);
            const oldMood=moodData[key];
            const hadMood=Object.prototype.hasOwnProperty.call(moodData,key);
            moodData[key]=emoji;
            if (!(await saveUserDataToCloud())) {
                if (hadMood) moodData[key]=oldMood; else delete moodData[key];
                renderCalendar();renderMoodReport();
                alertBox('서버에 저장하지 못했습니다. 기록은 변경되지 않았어요.');
                return;
            }
            renderCalendar();renderMoodReport();
            alertBox(`${selectedMoodDate.getMonth()+1}월 ${selectedMoodDate.getDate()}일 감정이 [${label}]으로 저장되었어요 ✨`);
        }

const restPhrases = [
            '괜찮아요. 지금 이 순간에만 집중해보세요.',
            '어깨와 턱에 들어간 힘을 살짝 내려놓아 주세요.',
            '들이마시는 숨마다 따뜻한 휴식이 들어옵니다.',
            '조급할 필요 없어요. 1분 동안은 아무것도 하지 않아도 돼요.',
            '내쉬는 숨과 함께 오늘의 긴장도 천천히 흘려보내요.'
        ];
        let restRemaining = 60, restRunning = false, restTimerId = null;
        function openRestScreen() {
            document.getElementById('rest-overlay').classList.remove('hidden');
            resetRestTimer();
        }
        function closeRestScreen() {
            stopRestTimer();
            document.getElementById('rest-overlay').classList.add('hidden');
        }
        function stopRestTimer() {
            restRunning = false;
            if (restTimerId) { clearInterval(restTimerId); restTimerId = null; }
            const orb = document.getElementById('rest-orb');
            orb.classList.remove('is-breathing'); orb.classList.add('paused');
            document.getElementById('rest-toggle').innerHTML = '<i data-lucide="play"></i>계속하기';
            lucide.createIcons();
        }
        function resetRestTimer() {
            stopRestTimer();
            restRemaining = 60;
            document.getElementById('rest-phrase').textContent = restPhrases[0];
            document.getElementById('rest-phase').textContent = '편안한 자세로 시작해요';
            document.getElementById('rest-toggle').innerHTML = '<i data-lucide="play"></i>시작';
            renderRestClock(); lucide.createIcons();
        }
        function toggleRestTimer() {
            if (restRunning) { stopRestTimer(); return; }
            if (restRemaining <= 0) restRemaining = 60;
            restRunning = true;
            const orb = document.getElementById('rest-orb');
            orb.classList.add('is-breathing'); orb.classList.remove('paused');
            document.getElementById('rest-toggle').innerHTML = '<i data-lucide="pause"></i>잠시 멈춤';
            renderRestClock(); lucide.createIcons();
            restTimerId = setInterval(() => {
                restRemaining--;
                if (restRemaining <= 0) {
                    restRemaining = 0;
                    renderRestClock();
                    stopRestTimer();
                    document.getElementById('rest-phrase').textContent = '수고했어요. 고요한 1분이 마음에 작은 여유가 되었길 바라요.';
                    document.getElementById('rest-phase').textContent = '1분 휴식 완료 🌿';
                    document.getElementById('rest-toggle').innerHTML = '<i data-lucide="rotate-ccw"></i>다시 1분';
                    lucide.createIcons();
                    alertBox('1분 마음 안정을 마쳤어요 🌿');
                    return;
                }
                renderRestClock();
            }, 1000);
        }
        function renderRestClock() {
            const min = String(Math.floor(restRemaining / 60)).padStart(2,'0');
            const sec = String(restRemaining % 60).padStart(2,'0');
            document.getElementById('rest-time').textContent = `${min}:${sec}`;
            const elapsed = 60 - restRemaining;
            document.getElementById('rest-orb-ring').style.background = `conic-gradient(var(--primary) ${(elapsed/60)*360}deg,var(--border-color) 0deg)`;
            if (restRunning && restRemaining > 0) {
                document.getElementById('rest-phase').textContent = (elapsed % 8) < 4 ? '천천히 들이마셔요 · 4초' : '부드럽게 내쉬어요 · 4초';
                document.getElementById('rest-phrase').textContent = restPhrases[Math.floor(elapsed / 12) % restPhrases.length];
            }

/* 홈 상단 배너 캐러셀 (3단) */
let homeHeroIndex = 0;
let homeHeroTimer = null;
const HOME_HERO_COUNT = 3;

function goToHomeHero(index, announce = true) {
  homeHeroIndex = ((Number(index) % HOME_HERO_COUNT) + HOME_HERO_COUNT) % HOME_HERO_COUNT;
  const track = document.getElementById('home-hero-track');
  if (track) track.style.setProperty('--hero-index', homeHeroIndex);
  for (let i = 0; i < HOME_HERO_COUNT; i++) {
    const active = i === homeHeroIndex;
    const slide = document.getElementById(`home-hero-slide-${i}`);
    if (slide) {
      slide.setAttribute('aria-hidden', active ? 'false' : 'true');
      if (active) slide.removeAttribute('inert');
      else slide.setAttribute('inert', '');
    }
    const dot = document.querySelector(`[data-hero-dot="${i}"]`);
    if (dot) {
      dot.classList.toggle('is-active', active);
      if (active) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    }
  }
  if (announce) {
    const status = document.getElementById('home-hero-status');
    if (status) status.textContent = `${HOME_HERO_COUNT}개 배너 중 ${homeHeroIndex + 1}번째`;
  }
  restartHomeHeroAutoplay();
}
function moveHomeHero(delta) { goToHomeHero(homeHeroIndex + delta); }
function stopHomeHeroAutoplay() { clearInterval(homeHeroTimer); homeHeroTimer = null; }
function restartHomeHeroAutoplay() {
  stopHomeHeroAutoplay();
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  homeHeroTimer = setInterval(() => goToHomeHero(homeHeroIndex + 1, false), 6500);
}
(function setupHomeHeroCarousel() {
  const carousel = document.getElementById('home-hero-carousel');
  if (!carousel) return;
  carousel.addEventListener('mouseenter', stopHomeHeroAutoplay);
  carousel.addEventListener('mouseleave', restartHomeHeroAutoplay);
  carousel.addEventListener('focusin', stopHomeHeroAutoplay);
  carousel.addEventListener('focusout', e => { if (!carousel.contains(e.relatedTarget)) restartHomeHeroAutoplay(); });
  let touchStartX = null;
  carousel.addEventListener('touchstart', e => { touchStartX = e.changedTouches[0].clientX; }, { passive: true });
  carousel.addEventListener('touchend', e => {
    if (touchStartX === null) return;
    const diff = e.changedTouches[0].clientX - touchStartX;
    touchStartX = null;
    if (Math.abs(diff) > 45) moveHomeHero(diff < 0 ? 1 : -1);
  }, { passive: true });
  restartHomeHeroAutoplay();
})();
