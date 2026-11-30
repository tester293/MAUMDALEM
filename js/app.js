/* ==========================================================
   7. 앱 초기화, 테마/다크모드, 알림 설정, 탭 전환 & 공통 UI 모듈
   ========================================================== */

window.onload = async function() {
    const splashStart = Date.now();
    
    try {
        if (typeof lucide !== 'undefined') lucide.createIcons();
        const savedTheme = localStorage.getItem('appTheme') || 'green';
        const savedDarkMode = localStorage.getItem('appDarkMode') === 'true';
        applyTheme(savedTheme, false);
        if(savedDarkMode) {
            document.body.classList.add('dark-mode');
            const darkToggle = document.getElementById('dark-mode-toggle');
            if(darkToggle) darkToggle.checked = true;
        }

        const now = new Date();
        const topDate = document.getElementById('top-current-date');
        if(topDate) topDate.textContent = new Intl.DateTimeFormat('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'short'}).format(now);
        
        if (typeof setRandomComfortQuote === 'function') setRandomComfortQuote();
        if (typeof updateAuthUI === 'function') updateAuthUI();
        if (typeof initEntryFlow === 'function') initEntryFlow();

        // 데이터 로딩 시도 (에러 발생 시 앱이 멈추지 않도록 처리)
        try {
            if (typeof loadUserData === 'function') {
                const restored = await loadUserData();
                if (typeof currentUser !== 'undefined' && currentUser && !restored && typeof showCloudWarning === 'function') {
                    showCloudWarning(typeof cloudLoadError !== 'undefined' ? cloudLoadError : null);
                }
            }
        } catch (err) {
            console.error("데이터 로드 중 오류 발생:", err);
        }

        // 화면 렌더링 함수들 안전하게 실행
        if (typeof renderCalendar === 'function') renderCalendar();
        if (typeof renderDiaryList === 'function') renderDiaryList();
        if (typeof renderArchiveList === 'function') renderArchiveList();
        if (typeof restoreChatHistory === 'function') restoreChatHistory();
        if (typeof renderMoodReport === 'function') renderMoodReport();
        if (typeof updateMyPageStats === 'function') updateMyPageStats();
        if (typeof fetchRealtimeWeather === 'function') fetchRealtimeWeather();

    } catch (e) {
        console.error("앱 초기화 중 치명적 오류:", e);
    } finally {
        // 최소 1.6초간 스플래시 화면을 보여준 뒤 확실하게 닫기
        const elapsed = Date.now() - splashStart;
        const remaining = Math.max(0, 1600 - elapsed);
        setTimeout(() => {
            if (typeof hideSplashScreen === 'function') {
                hideSplashScreen();
            } else {
                const splash = document.getElementById('splash-screen');
                if (splash) splash.remove();
            }
        }, remaining);
    }
};

// 네트워크 지연이나 오류가 발생해도 최대 3초 후에는 무조건 스플래시를 닫는 최종 안전장치
setTimeout(() => {
    const splash = document.getElementById('splash-screen') || document.querySelector('.splash-screen');
    if (splash) {
        splash.style.opacity = '0';
        setTimeout(() => {
            if (splash.parentNode) splash.remove();
        }, 300);
    }
}, 3000);

function openThemeModal() { document.getElementById('theme-modal')?.classList.remove('hidden'); }
function closeThemeModal() { document.getElementById('theme-modal')?.classList.add('hidden'); }

function applyTheme(themeName, showAlert = true) {
    const themes = ['green','lavender','skyblue','peach','cream'];
    if (!themes.includes(themeName)) themeName = 'green';
    document.body.classList.remove(...themes.map(t => 'theme-'+t));
    document.body.classList.add('theme-'+themeName);
    localStorage.setItem('appTheme', themeName);
    document.querySelectorAll('.theme-choice').forEach(el => el.classList.toggle('selected', el.dataset.theme === themeName));
    if (showAlert && typeof alertBox === 'function') alertBox('테마가 변경되었습니다 ✨');
}

function toggleDarkModeSetting() {
    const toggle = document.getElementById('dark-mode-toggle');
    if (!toggle) return;
    const isDark = toggle.checked;
    if(isDark) {
        document.body.classList.add('dark-mode');
        localStorage.setItem('appDarkMode', 'true');
    } else {
        document.body.classList.remove('dark-mode');
        localStorage.setItem('appDarkMode', 'false');
    }
}

function toggleMenuDrawer() {
    const drawer = document.getElementById('menu-drawer');
    const backdrop = document.getElementById('menu-drawer-backdrop');
    if (!drawer || !backdrop) return;
    const open = drawer.classList.toggle('open');
    backdrop.classList.toggle('hidden', !open);
    backdrop.classList.toggle('opacity-0', !open);
    document.body.classList.toggle('drawer-open', open);
}

function openNotificationModal() {
    const savedSettings = JSON.parse(localStorage.getItem('notificationSettings') || '{"push": true, "marketing": false, "night": false}');
    const push = document.getElementById('notif-push');
    const marketing = document.getElementById('notif-marketing');
    const night = document.getElementById('notif-night');
    if (push) push.checked = savedSettings.push;
    if (marketing) marketing.checked = savedSettings.marketing;
    if (night) night.checked = savedSettings.night;
    handleNotificationChange();
    document.getElementById('notification-modal')?.classList.remove('hidden');
}

function closeNotificationModal() { document.getElementById('notification-modal')?.classList.add('hidden'); }

function handleNotificationChange() {
    const pushChecked = document.getElementById('notif-push')?.checked;
    const marketingEl = document.getElementById('notif-marketing');
    const nightEl = document.getElementById('notif-night');
    if (!marketingEl || !nightEl) return;
    if (!pushChecked) {
        marketingEl.checked = false; nightEl.checked = false;
        marketingEl.disabled = true; nightEl.disabled = true;
    } else {
        marketingEl.disabled = false; nightEl.disabled = false;
    }
}

function saveNotificationSettings() {
    const settings = {
        push: document.getElementById('notif-push')?.checked ?? true,
        marketing: document.getElementById('notif-marketing')?.checked ?? false,
        night: document.getElementById('notif-night')?.checked ?? false
    };
    localStorage.setItem('notificationSettings', JSON.stringify(settings));
    closeNotificationModal();
    if (typeof alertBox === 'function') alertBox("알림 설정이 저장되었습니다 ⏰");
}

function switchTab(tabName) {
    document.querySelectorAll('.screen').forEach(el => { el.classList.add('hidden'); el.classList.remove('flex'); });
    const target = document.getElementById('tab-'+tabName);
    if (target) {
        target.classList.remove('hidden');
        target.classList.add('flex');
    }
    document.querySelectorAll('.side-nav-btn, .bottom-nav-btn').forEach(btn => btn.classList.remove('is-active'));
    ['nav-','nav-mobile-'].forEach(prefix => document.getElementById(prefix+tabName)?.classList.add('is-active'));
    const names = {home:'오늘의 마음',diary:'마음 일기장',chat:'AI 마음 대화',my:'나의 공간'};
    const topTitle = document.getElementById('top-current-page');
    if (topTitle && names[tabName]) topTitle.textContent = names[tabName];
    if (tabName === 'my') {
        if (typeof updateMyPageStats === 'function') updateMyPageStats();
        if (typeof renderMoodReport === 'function') renderMoodReport();
        if (typeof renderArchiveList === 'function') renderArchiveList();
    }
    if (tabName === 'diary' && typeof renderDiaryList === 'function') renderDiaryList();
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function alertBox(msg) {
    const toast = document.createElement('div');
    toast.className = 'fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-black/80 text-white px-6 py-3.5 rounded-2xl text-xs font-medium z-[300] shadow-xl whitespace-nowrap toast-animation backdrop-blur-xs';
    toast.innerText = msg;
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.25s';
        setTimeout(() => toast.remove(), 250);
    }, 2000);
}

// 안전한 이벤트 바인딩 (DOM이 완전히 로드된 후 실행되며, 요소가 없어도 에러를 내지 않음)
document.addEventListener('DOMContentLoaded', () => {
    const userEmotion = document.getElementById('user-emotion');
    if (userEmotion) {
        userEmotion.addEventListener('keypress', function (e) {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (typeof fetchGeminiAI === 'function') fetchGeminiAI();
            }
        });
    }
});