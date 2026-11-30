/* ==========================================================
   3. 회원 인증(로그인·회원가입·로그아웃) & 프로필 관리 모듈
   ========================================================== */
function escapeHtml(value) {
          return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
        }
        function sanitizeArchiveMarkup(input) {
          const doc=document.createElement('template');doc.innerHTML=String(input||'');
          doc.content.querySelectorAll('script,style,iframe,object,embed,svg,math,form,input,video,audio,link,meta').forEach(el=>el.remove());
          doc.content.querySelectorAll('*').forEach(el=>{
            [...el.attributes].forEach(attr=>{
              if(/^on/i.test(attr.name)||['src','href','srcdoc','formaction','style'].includes(attr.name.toLowerCase()))el.removeAttribute(attr.name);
            });
          });
          return doc.innerHTML;
        }
        function updateAuthUI() {
            const drawerNick = document.getElementById('drawer-nickname');
            const drawerStatus = document.getElementById('drawer-status');
            const authMenuArea = document.getElementById('drawer-auth-menu-area');
            const drawerBottomAuthArea = document.getElementById('drawer-bottom-auth-area');
            
            const nicknameDisplay = document.getElementById('my-nickname-display');
            const idDisplay = document.getElementById('my-id-display');
            const statusBadge = document.getElementById('my-status-badge');
            const profileEditBtnContainer = document.getElementById('profile-edit-btn-container');

            const homeTitle = document.getElementById('home-welcome-title');
            const homeSub = document.getElementById('home-welcome-sub');

            if (currentUser) {
                if(drawerNick) drawerNick.innerText = `${currentUser.nickname} 님`;
                if(drawerStatus) drawerStatus.innerText = currentUser.id;
                
                if(homeTitle) homeTitle.innerText = `${currentUser.nickname} 님, 오늘 하루도 어떠셨나요?`;
                if(homeSub) homeSub.innerText = currentUser.statusMsg || "오늘도 따뜻한 하루를 보내는 중 ☀️";

                authMenuArea.innerHTML = `
                    <div onclick="switchTab('my'); toggleMenuDrawer();" class="px-3.5 py-3 flex items-center justify-between text-xs font-semibold hover:opacity-80 cursor-pointer">
                        <div class="flex items-center space-x-2"><i data-lucide="user" class="w-4 h-4 opacity-70"></i><span>마이페이지</span></div>
                        <i data-lucide="chevron-right" class="w-4 h-4 opacity-40"></i>
                    </div>
                `;

                if(drawerBottomAuthArea) {
                    drawerBottomAuthArea.innerHTML = `
                        <button onclick="handleLogout(); toggleMenuDrawer();" class="w-full py-2.5 rounded-xl border border-red-200 text-xs font-bold text-red-500 hover:bg-red-50 transition shadow-xs flex items-center justify-center space-x-1.5" style="background-color: var(--bg-container);">
                            <i data-lucide="log-out" class="w-4 h-4"></i>
                            <span>로그아웃 하기</span>
                        </button>
                    `;
                }

                if(nicknameDisplay) nicknameDisplay.innerText = `${currentUser.nickname} 님`;
                if(idDisplay) idDisplay.innerText = `아이디: ${currentUser.id}`;
                if(statusBadge) statusBadge.innerText = currentUser.statusMsg || "오늘도 따뜻한 하루를 보내는 중 ☀️";
                if(profileEditBtnContainer) {
                    profileEditBtnContainer.innerHTML = `<button onclick="openProfileEditModal()" class="text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-[var(--border-color)] hover:opacity-80" style="background-color: var(--sub-bg); color: var(--primary);">편집</button>`;
                }
            } else {
                if(drawerNick) drawerNick.innerText = `방문객`;
                if(drawerStatus) drawerStatus.innerText = `로그인이 필요합니다`;

                if(homeTitle) homeTitle.innerText = `오늘 하루도 어떠셨나요?`;
                if(homeSub) homeSub.innerText = `마음의 새싹이 상큼한 햇살 속에서 자라나요 🍃`;

                authMenuArea.innerHTML = `<div class="px-3.5 py-3 text-xs opacity-60 text-center">환영합니다! 아래 버튼을 눌러 시작하세요.</div>`;

                if(drawerBottomAuthArea) {
                    drawerBottomAuthArea.innerHTML = `
                        <div class="space-y-2">
                            <button onclick="openLoginModal(); toggleMenuDrawer();" class="w-full py-2.5 text-white text-xs font-bold rounded-xl hover:opacity-90 shadow-xs transition flex items-center justify-center space-x-1.5" style="background-color: var(--primary);">
                                <i data-lucide="key-round" class="w-4 h-4"></i><span>로그인 하기</span>
                            </button>
                            <button onclick="openSignupModal(); toggleMenuDrawer();" class="w-full py-2.5 text-xs font-bold rounded-xl border border-[var(--border-color)] hover:opacity-85 shadow-xs transition flex items-center justify-center space-x-1.5" style="background-color: var(--bg-container); color: var(--text-title);">
                                <i data-lucide="sparkles" class="w-4 h-4"></i><span>회원가입 하기</span>
                            </button>
                        </div>
                    `;
                }

                if(nicknameDisplay) nicknameDisplay.innerText = `방문객 (로그인 필요)`;
                if(idDisplay) idDisplay.innerText = ``;
                if(statusBadge) statusBadge.innerText = `로그인 후 나만의 기록을 남겨보세요 ☀️`;
                if(profileEditBtnContainer) profileEditBtnContainer.innerHTML = ``;
            }
            const sideName=document.getElementById('sidebar-name');
            const sideStatus=document.getElementById('sidebar-status');
            if(sideName)sideName.textContent=currentUser?currentUser.nickname:'방문객';
            if(sideStatus)sideStatus.textContent=currentUser?'나만의 마음 공간':'마음이 쉬어가는 공간';
            lucide.createIcons();
        }

        function openProfileEditModal() {
            if (!currentUser) return;
            document.getElementById('edit-nickname').value = currentUser.nickname || '';
            document.getElementById('edit-status').value = currentUser.statusMsg || '';
            document.getElementById('edit-pw').value = '';
            document.getElementById('profile-edit-modal').classList.remove('hidden');
        }
        function closeProfileEditModal() { document.getElementById('profile-edit-modal').classList.add('hidden'); }

        async function handleSaveProfile() {
  if (!currentUser) return;
  const newNick = document.getElementById('edit-nickname').value.trim();
  const newStatus = document.getElementById('edit-status').value.trim();
  const newPw = document.getElementById('edit-pw').value;
  if (!newNick) { alertBox('닉네임을 입력해주세요.'); return; }
  const changes = { nickname: newNick, statusMsg: newStatus || currentUser.statusMsg || '' };
  if (newPw) changes.pw = newPw;
  try {
    await db.collection('users').doc(currentUser.id).update(changes);
    currentUser = {id:currentUser.id, nickname:newNick, statusMsg:changes.statusMsg};
    localStorage.setItem('currentUser', JSON.stringify(currentUser));
    closeProfileEditModal(); updateAuthUI();
    alertBox('프로필이 성공적으로 수정되었습니다 ✨');
  } catch (error) { console.error(error); alertBox('프로필 수정 중 오류가 발생했습니다.'); }
}

        function openLoginModal() {
            document.body.classList.add('auth-screen-visible');
            showAuthError('login', '');
            document.getElementById('signup-modal').classList.add('hidden');
            document.getElementById('login-modal').classList.remove('hidden');
        }
        function closeLoginModal() { document.getElementById('login-modal').classList.add('hidden'); document.body.classList.remove('auth-screen-visible'); }
        function openSignupModal() {
            document.body.classList.add('auth-screen-visible');
            showAuthError('signup', '');
            document.getElementById('login-modal').classList.add('hidden');
            document.getElementById('signup-modal').classList.remove('hidden');
        }
        function closeSignupModal() { document.getElementById('signup-modal').classList.add('hidden'); document.body.classList.remove('auth-screen-visible'); }

        async function handleSignup() {
            const id = document.getElementById('signup-id').value.trim();
            const pw = document.getElementById('signup-pw').value;
            const nickname = document.getElementById('signup-nickname').value.trim();
            const confirmPw = document.getElementById('signup-confirm').value;
            showAuthError('signup', '');
            if(pw !== confirmPw) { showAuthError('signup','비밀번호 확인이 일치하지 않아요.'); return; }
            if (!id || !pw || !nickname) { showAuthError('signup','모든 정보를 입력해주세요.'); return; }
            if (!/^[a-zA-Z0-9_-]{4,30}$/.test(id)) { showAuthError('signup','아이디는 영문/숫자/밑줄/하이픈 4~30자로 입력해주세요.'); return; }
            if (pw.length < 6) { showAuthError('signup','비밀번호는 6자 이상 입력해주세요.'); return; }
            const btn = document.getElementById('signup-submit');
            if (btn.disabled) return;
            btn.disabled = true; btn.textContent = '확인 중...';
            try {
                const userRef = db.collection('users').doc(id);
                const doc = await userRef.get();
                if (doc.exists) { showAuthError('signup','이미 존재하는 아이디입니다.'); return; }
                await userRef.set({id, pw, nickname, statusMsg:'오늘도 따뜻한 하루를 보내는 중 ☀️'});
                closeSignupModal();
                ['signup-id','signup-pw','signup-nickname','signup-confirm'].forEach(key => document.getElementById(key).value = '');
                openLoginModal(); document.getElementById('login-id').value = id;
                alertBox('회원가입 완료! 로그인해주세요 🌿');
            } catch (error) { showAuthError('signup', readableFirebaseError(error,'회원가입')); }
            finally { btn.disabled = false; btn.textContent = '회원가입 완료'; }
        }

        async function handleLogin() {
            const id = document.getElementById('login-id').value.trim();
            const pw = document.getElementById('login-pw').value;
            showAuthError('login','');
            if (!id || !pw) { showAuthError('login','아이디와 비밀번호를 모두 입력해주세요.'); return; }
            const btn = document.getElementById('login-submit');
            if (btn.disabled) return;
            btn.disabled = true; btn.textContent = '로그인 확인 중...';
            try {
                const doc = await db.collection('users').doc(id).get();
                if (!doc.exists) { showAuthError('login','등록된 아이디가 없습니다. 이전에 사용하던 아이디를 정확히 입력했는지 확인해주세요.'); return; }
                const data = doc.data() || {};
                if (data.pw !== pw) { showAuthError('login','비밀번호가 일치하지 않습니다.'); return; }
                currentUser = {id, nickname:data.nickname || id, statusMsg:data.statusMsg || '오늘도 따뜻한 하루를 보내는 중 ☀️'};
                if (document.getElementById('auth-remember')?.checked) localStorage.setItem('currentUser',JSON.stringify(currentUser));
                else localStorage.removeItem('currentUser');
                cloudDataReady = false;
                moodData = {}; diaryData = []; archiveItems = []; savedRecommendations = []; chatHistoryData = [];
                resetChat(false);
                const loaded = await loadUserData();
                restoreChatHistory(); updateAuthUI(); renderCalendar(); renderDiaryList(); renderArchiveList(); updateMyPageStats(); renderMoodReport();
                closeLoginModal();
                showEntryScreen('hidden');
                document.getElementById('login-id').value = '';
                document.getElementById('login-pw').value = '';
                if (loaded) {
                    document.getElementById('cloud-warning')?.remove();
                    alertBox(`${currentUser.nickname}님, 환영합니다!`);
                } else {
                    showCloudWarning(cloudLoadError);
                }
            } catch (error) {
                showAuthError('login', readableFirebaseError(error,'로그인'));
            } finally { btn.disabled = false; btn.textContent = '로그인'; }
        }

        function handleLogout() {
            cloudDataReady = false; cloudLoadError = null;
            currentUser = null;
            localStorage.removeItem('currentUser');
            moodData = {}; diaryData = []; archiveItems = []; savedRecommendations = []; chatHistoryData = [];
            document.getElementById('cloud-warning')?.remove();
            resetChat(false); updateAuthUI(); renderCalendar(); renderDiaryList(); renderArchiveList(); updateMyPageStats(); renderMoodReport();
            alertBox('로그아웃 되었습니다.'); switchTab('home'); showEntryScreen('welcome');
        }
