/* ==========================================================
   1. 전역 상태 변수 & Firebase Firestore 연동 모듈
   ========================================================== */
let moodData = {};
        let diaryData = [];
        let archiveItems = [];
        let savedRecommendations = [];
        let selectedEditorMood = '🌱';
        
        // 🔥 Firebase 설정
        const firebaseConfig = {
  apiKey: "AIzaSyDrJYvvCXqANf-2MWHxsmjBMSkuNvXkcyQ",
  authDomain: "project-2213546322241431465.firebaseapp.com",
  projectId: "project-2213546322241431465",
  storageBucket: "project-2213546322241431465.firebasestorage.app",
  messagingSenderId: "790970900473",
  appId: "1:790970900473:web:f8719e874b1d99bd0c2728",
  measurementId: "G-DZKFXRQLTN"
};
        firebase.initializeApp(firebaseConfig);
        const db = firebase.firestore();
    
        let currentUser = null;
        try {
          const stored=JSON.parse(localStorage.getItem('currentUser')||'null');
          if(stored && stored.id){currentUser={id:stored.id,nickname:stored.nickname||stored.id,statusMsg:stored.statusMsg||''};localStorage.setItem('currentUser',JSON.stringify(currentUser));}
        } catch(e) {localStorage.removeItem('currentUser');}

        let isChatStarted = false; 
        let diaryFilterMode = 'all';
        let diarySearchText = '';
        let diarySearchDate = '';
        let diaryFavoritesOnly = false;
        let editingDiaryId = null;
        let currentDiaryDetailId = null;
        let calendarViewDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
        let selectedMoodDate = new Date();
        let reportInterval = 'week';
        let chatHistoryData = [];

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

        function readableFirebaseError(error, action = '로그인') {
            const code = String(error?.code || '');
            console.error(action + ' 실패:', code, error);
            if (code.includes('permission-denied')) return 'Firebase Firestore 접근이 거부되었습니다.\n이 앱은 users 및 userData 컬렉션을 직접 사용합니다. Firebase 콘솔 → Firestore Database → 규칙에서 이 컬렉션의 읽기/쓰기 권한을 확인해주세요. (현재 HTML에는 Firebase Authentication 로그인이 없습니다.)';
            if (code.includes('unavailable') || code.includes('deadline-exceeded')) return 'Firebase 서버에 연결할 수 없습니다. 인터넷 연결과 Firebase 서비스 상태를 확인해주세요.';
            if (code.includes('not-found')) return 'Firebase 데이터베이스를 찾을 수 없습니다. 프로젝트와 데이터베이스 설정을 확인해주세요.';
            if (code.includes('failed-precondition')) return 'Firestore 설정이 완료되지 않았거나 요청 조건을 충족하지 않습니다. Firebase 콘솔을 확인해주세요.';
            if (code.includes('invalid-argument')) return '아이디 또는 Firebase 설정이 올바르지 않습니다.';
            return action + ' 중 오류가 발생했습니다. 브라우저 개발자도구(F12) → Console에서 오류 내용을 확인해주세요.';
        }
        function showAuthError(type, message) {
            const target = document.getElementById(type + '-error');
            if (!target) return;
            target.textContent = message || '';
            target.hidden = !message;
        }
        function showCloudWarning(error) {
            const existing = document.getElementById('cloud-warning');
            if (existing) existing.remove();
            if (!currentUser || !error) return;
            const banner = document.createElement('div');
            banner.id = 'cloud-warning'; banner.className = 'cloud-warning';
            const heading = document.createElement('strong');
            heading.textContent = '기록을 불러오지 못했어요';
            const detail = document.createElement('div');
            detail.textContent = readableFirebaseError(error, '기록 불러오기') + ' 기록 보호를 위해 저장을 잠시 중지합니다.';
            const retry = document.createElement('button');
            retry.textContent = '다시 불러오기'; retry.onclick = retryCloudData;
            banner.append(heading, detail, retry);
            document.querySelector('.app-container').appendChild(banner);
        }
        async function retryCloudData() {
            const ok = await loadUserData();
            if (ok) {
                document.getElementById('cloud-warning')?.remove();
                restoreChatHistory(); renderCalendar(); renderDiaryList(); renderArchiveList(); updateMyPageStats(); renderMoodReport();
                alertBox('기록을 다시 불러왔어요 🌿');
            } else showCloudWarning(cloudLoadError);
        }

        async function loadUserData() {
            if (!currentUser) {
                cloudDataReady = false; cloudLoadError = null;
                moodData = {}; diaryData = []; archiveItems = []; savedRecommendations = []; chatHistoryData = [];
                return true;
            }
            cloudDataReady = false;
            const userId = currentUser.id;
            try {
                const doc = await db.collection('userData').doc(userId).get();
                if (!currentUser || currentUser.id !== userId) return false;
                const data = doc.exists ? doc.data() : {};
                moodData = data.moodData && typeof data.moodData === 'object' && !Array.isArray(data.moodData) ? data.moodData : {};
                diaryData = Array.isArray(data.diaryData) ? data.diaryData : [];
                archiveItems = Array.isArray(data.archiveItems) ? data.archiveItems : [];
                savedRecommendations = Array.isArray(data.savedRecommendations) ? data.savedRecommendations.slice(0,60) : [];
                chatHistoryData = Array.isArray(data.chatHistoryData) ? data.chatHistoryData.slice(-40) : [];
                cloudLoadError = null; cloudDataReady = true;
                return true;
            } catch (error) {
                console.error('기존 기록 불러오기 실패:', error);
                cloudLoadError = error; cloudDataReady = false;
                return false;
            }
        }

        async function saveUserDataToCloud() {
            if (!currentUser) return false;
            if (!cloudDataReady) {
                showCloudWarning(cloudLoadError || {code:'permission-denied'});
                return false;
            }
            try {
                await db.collection('userData').doc(currentUser.id).set({
                    moodData: moodData, diaryData: diaryData,
                    archiveItems: archiveItems, chatHistoryData: chatHistoryData.slice(-40),
                    savedRecommendations: savedRecommendations.slice(0,60)
                }, { merge: true });
                return true;
            } catch (error) {
                console.error('기록 저장 실패:', error);
                showCloudWarning(error);
                return false;
