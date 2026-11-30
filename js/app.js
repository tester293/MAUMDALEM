/* ==========================================================
   7. 앱 초기화, 테마/다크모드, 알림 설정, 탭 전환 & 공통 UI 모듈
   ========================================================== */
}

        window.onload = async function() {
            const splashStart = Date.now();
            lucide.createIcons();
            const savedTheme = localStorage.getItem('appTheme') || 'green';
            const savedDarkMode = localStorage.getItem('appDarkMode') === 'true';
            applyTheme(savedTheme, false);
            if(savedDarkMode) {
                document.body.classList.add('dark-mode');
                document.getElementById('dark-mode-toggle').checked = true;
            }

            const now=new Date();
            const topDate=document.getElementById('top-current-date');
            if(topDate)topDate.textContent=new Intl.DateTimeFormat('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'short'}).format(now);
            setRandomComfortQuote();
            updateAuthUI();
            initEntryFlow();
            const restored = await loadUserData();
            if (currentUser && !restored) showCloudWarning(cloudLoadError);
            renderCalendar();
            renderDiaryList();
            renderArchiveList();
            restoreChatHistory();
            renderMoodReport();
            updateMyPageStats();
            fetchRealtimeWeather();

            // 최소 1.6초간 스플래시 화면을 보여준 뒤 부드럽게 전환
            const elapsed = Date.now() - splashStart;
            const remaining = Math.max(0, 1600 - elapsed);
            setTimeout(hideSplashScreen, remaining);
        };

        // 네트워크 지연 등으로 onload가 늦어져도 최대 4초 후에는 스플래시를 닫음
        setTimeout(hideSplashScreen, 4000);

        function openThemeModal() { document.getElementById('theme-modal').classList.remove('hidden'); }
        function closeThemeModal() { document.getElementById('theme-modal').classList.add('hidden'); }

        function applyTheme(themeName, showAlert = true) {
  const themes = ['green','lavender','skyblue','peach','cream'];
  if (!themes.includes(themeName)) themeName = 'green';
  document.body.classList.remove(...themes.map(t => 'theme-'+t));
  document.body.classList.add('theme-'+themeName);
  localStorage.setItem('appTheme', themeName);
  document.querySelectorAll('.theme-choice').forEach(el => el.classList.toggle('selected', el.dataset.theme === themeName));
  if (showAlert) alertBox('테마가 변경되었습니다 ✨');
}

        function toggleDarkModeSetting() {
            const isDark = document.getElementById('dark-mode-toggle').checked;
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
  const open = drawer.classList.toggle('open');
  backdrop.classList.toggle('hidden', !open);
  backdrop.classList.toggle('opacity-0', !open);
  document.body.classList.toggle('drawer-open', open);
}

        function openNotificationModal() {
            const savedSettings = JSON.parse(localStorage.getItem('notificationSettings') || '{"push": true, "marketing": false, "night": false}');
            document.getElementById('notif-push').checked = savedSettings.push;
            document.getElementById('notif-marketing').checked = savedSettings.marketing;
            document.getElementById('notif-night').checked = savedSettings.night;
            handleNotificationChange();
            document.getElementById('notification-modal').classList.remove('hidden');
        }
        function closeNotificationModal() { document.getElementById('notification-modal').classList.add('hidden'); }
        function handleNotificationChange() {
            const pushChecked = document.getElementById('notif-push').checked;
            const marketingEl = document.getElementById('notif-marketing');
            const nightEl = document.getElementById('notif-night');
            if (!pushChecked) {
                marketingEl.checked = false; nightEl.checked = false;
                marketingEl.disabled = true; nightEl.disabled = true;
            } else {
                marketingEl.disabled = false; nightEl.disabled = false;
            }
        }
        function saveNotificationSettings() {
            const settings = {
                push: document.getElementById('notif-push').checked,
                marketing: document.getElementById('notif-marketing').checked,
                night: document.getElementById('notif-night').checked
            };
            localStorage.setItem('notificationSettings', JSON.stringify(settings));
            closeNotificationModal();
            alertBox("알림 설정이 저장되었습니다 ⏰");
        }

function switchTab(tabName) {
  document.querySelectorAll('.screen').forEach(el => { el.classList.add('hidden'); el.classList.remove('flex'); });
  const target = document.getElementById('tab-'+tabName);
  target.classList.remove('hidden'); target.classList.add('flex');
  document.querySelectorAll('.side-nav-btn, .bottom-nav-btn').forEach(btn => btn.classList.remove('is-active'));
  ['nav-','nav-mobile-'].forEach(prefix => document.getElementById(prefix+tabName)?.classList.add('is-active'));
  const names = {home:'오늘의 마음',diary:'마음 일기장',chat:'AI 마음 대화',my:'나의 공간'};
  const topTitle = document.getElementById('top-current-page');
  if (topTitle && names[tabName]) topTitle.textContent = names[tabName];
  if (tabName === 'my') { updateMyPageStats(); renderMoodReport(); renderArchiveList(); }
  if (tabName === 'diary') renderDiaryList();
  lucide.createIcons();
}

        function alertBox(msg) {
            const toast = document.createElement('div');
            toast.className = 'fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-black/80 text-white px-6 py-3.5 rounded-2xl text-xs font-medium z-[300] shadow-xl whitespace-nowrap toast-animation backdrop-blur-xs';
            toast.innerText = msg; document.body.appendChild(toast);
            setTimeout(() => { toast.style.opacity = '0'; toast.style.transition = 'opacity 0.25s'; setTimeout(() => toast.remove(), 250); }, 2000);
        }

        document.getElementById('user-emotion').addEventListener('keypress', function (e) {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); fetchGeminiAI(); }
        });
