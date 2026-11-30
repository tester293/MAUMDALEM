/* ==========================================================
   5. 마음 일기장(작성·수정·삭제·검색·즐겨찾기) & 감정 통계 리포트 모듈
   ========================================================== */
function openDiaryModal(id = null) {
            if (!currentUser) { alertBox('로그인 후 이용할 수 있습니다.'); openLoginModal(); return; }
            const item = id == null ? null : diaryData.find(d => Number(d.id) === Number(id));
            if (id != null && !item) { alertBox('일기를 찾을 수 없습니다.'); return; }
            editingDiaryId = item ? Number(item.id) : null;
            const now = new Date();
            const key = moodDateKey(now);
            document.getElementById('diary-modal-date').innerText = item ? item.date : `${now.getFullYear()}년 ${now.getMonth()+1}월 ${now.getDate()}일`;
            document.getElementById('diary-title-input').value = item?.title || '';
            document.getElementById('diary-content-input').value = item?.content || '';
            document.getElementById('diary-modal-heading').textContent = item ? '마음 일기 수정하기' : '마음 일기 기록하기';
            document.getElementById('diary-save-button-label').textContent = item ? '수정 내용 저장' : '마음 일기 저장';
            selectedEditorMood = item?.mood || moodData[key] || '😊';
            document.querySelectorAll('.mood-chip-btn').forEach(btn => {
                const chosen = btn.textContent.trim() === selectedEditorMood;
                btn.style.borderColor = chosen ? 'var(--primary)' : 'var(--border-color)';
                btn.style.opacity = chosen ? '1' : '.6';
            });
            document.getElementById('diary-modal').classList.remove('hidden');
        }

        function closeDiaryModal() { document.getElementById('diary-modal').classList.add('hidden'); }

        function selectEditorMood(emoji, btnElement) {
            selectedEditorMood = emoji;
            const chips = document.querySelectorAll('.mood-chip-btn');
            chips.forEach(b => {
                b.style.borderColor = 'var(--border-color)';
                b.style.opacity = '0.6';
            });
            btnElement.style.borderColor = 'var(--primary)';
            btnElement.style.opacity = '1';
        }

function updateMyPageStats() {
  const now=new Date();const yyyy=now.getFullYear();const mm=now.getMonth()+1;
  const dates=diaryData.map(d=>String(d.date||'').replace(/\s/g,'')).filter(Boolean);
  const monthly=dates.filter(d=>d.startsWith(`${yyyy}.${String(mm).padStart(2,'0')}.`)).length;
  const recorded=new Set(dates.map(d=>d.replace(/\.$/,'').split('.').map((n,i)=>i===0?n:n.padStart(2,'0')).join('-')));
  let streak=0;const cursor=new Date(yyyy,mm-1,now.getDate());
  const key=()=>[cursor.getFullYear(),String(cursor.getMonth()+1).padStart(2,'0'),String(cursor.getDate()).padStart(2,'0')].join('-');
  if(!recorded.has(key()))cursor.setDate(cursor.getDate()-1);
  while(recorded.has(key())){streak++;cursor.setDate(cursor.getDate()-1);if(streak>5000)break;}
  document.getElementById('report-diary-count').innerText=`${monthly}개`;
  document.getElementById('report-streak-count').innerText=`${streak}일`;
  document.getElementById('report-archive-count').innerText=`${archiveItems.length+savedRecommendations.length}개`;
  document.getElementById('my-report-month').innerText=`${yyyy}년 ${mm}월`;
}

        async function saveDiary() {
            if (!currentUser) return;
            if (!cloudDataReady) { showCloudWarning(cloudLoadError); return; }
            const titleInput=document.getElementById('diary-title-input');
            const contentInput=document.getElementById('diary-content-input');
            const title=titleInput.value.trim(), content=contentInput.value.trim();
            if(!title||!content){alertBox('제목과 내용을 모두 입력해주세요!');return;}
            const beforeSave=JSON.parse(JSON.stringify(diaryData));
            const editing=editingDiaryId!==null;
            if(editing){
                const item=diaryData.find(d=>Number(d.id)===editingDiaryId);
                if(!item){alertBox('수정할 일기를 찾을 수 없습니다.');return;}
                Object.assign(item,{title,content,mood:selectedEditorMood,updatedAt:Date.now()});
            }else{
                const now=new Date();
                const dateStr=`${now.getFullYear()}. ${String(now.getMonth()+1).padStart(2,'0')}. ${String(now.getDate()).padStart(2,'0')}`;
                diaryData.unshift({id:Date.now(),date:dateStr,title,content,mood:selectedEditorMood||'🌱',favorite:false});
            }
            if (!(await saveUserDataToCloud())) {
                diaryData=beforeSave;
                alertBox('일기를 저장하지 못했어요. 작성 내용은 창에 남아 있습니다.');
                return;
            }
            editingDiaryId=null;
            titleInput.value='';contentInput.value='';closeDiaryModal();
            renderDiaryList();updateMyPageStats();
            if(editing && currentDiaryDetailId!=null){
                const detailVisible=!document.getElementById('tab-diary-detail').classList.contains('hidden');
                if(detailVisible)openDiaryDetail(currentDiaryDetailId);
            }
            alertBox(editing?'마음 일기를 수정했어요 ✏️':'마음 일기가 저장되었습니다 📖');
        }
        async function toggleDiaryFavorite(id,event){
            if(event)event.stopPropagation();
            const item=diaryData.find(d=>Number(d.id)===Number(id));
            if(!item||!currentUser)return;
            item.favorite=!item.favorite;
            await saveUserDataToCloud();
            renderDiaryList();
            if(currentDiaryDetailId===Number(id) && !document.getElementById('tab-diary-detail').classList.contains('hidden')) openDiaryDetail(id);
            alertBox(item.favorite?'즐겨찾기에 추가했어요 ⭐':'즐겨찾기를 해제했어요');
        }
        async function deleteDiary(id, event) {
            if (event) event.stopPropagation();
            if (!currentUser) return;
            diaryData = diaryData.filter(item => Number(item.id) !== Number(id));
            if(currentDiaryDetailId===Number(id))currentDiaryDetailId=null; 
            
            await saveUserDataToCloud();
            
            renderDiaryList(); 
            updateMyPageStats();
            alertBox("일기가 삭제되었습니다.");
        }

        function openDiaryDetail(id) {
            const item = diaryData.find(d => d.id === id);
            if (!item) return;

            document.getElementById('detail-screen-date').innerText = item.date;
            document.getElementById('detail-screen-mood').innerText = item.mood || '🌱';
            document.getElementById('detail-screen-title').innerText = item.title;
            document.getElementById('detail-screen-content').innerText = item.content;
            currentDiaryDetailId = Number(item.id);
            document.getElementById('detail-edit-actions').innerHTML = `
                <button class="secondary-btn" onclick="toggleDiaryFavorite(${Number(item.id)},event)">${item.favorite ? '⭐ 즐겨찾기 됨' : '☆ 즐겨찾기'}</button>
                <button class="secondary-btn" onclick="openDiaryModal(${Number(item.id)})"><i data-lucide="pencil"></i>수정</button>
                <button class="secondary-btn" onclick="deleteDiary(${Number(item.id)},event);closeDiaryDetailScreen()">삭제</button>
            `;

            document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
            document.getElementById('tab-diary-detail').classList.remove('hidden');
            document.getElementById('tab-diary-detail').classList.add('flex');
            lucide.createIcons();
        }

        function closeDiaryDetailScreen() {
            switchTab('diary');
        }

        function filterDiaryMonth(mode) {
            diaryFilterMode = mode;
            const btnAll = document.getElementById('filter-btn-all');
            const btnThis = document.getElementById('filter-btn-this');
            if (mode === 'all') { btnAll.classList.add('active'); btnThis.classList.remove('active'); }
            else { btnThis.classList.add('active'); btnAll.classList.remove('active'); }
            renderDiaryList();
        }

        function setDiarySearch(value) { diarySearchText = value.trim().toLowerCase(); renderDiaryList(); }
        function setDiaryDateFilter(value) { diarySearchDate = value; renderDiaryList(); }
        function toggleDiaryFavoriteFilter() {
            diaryFavoritesOnly = !diaryFavoritesOnly;
            const btn = document.getElementById('diary-fav-filter');
            btn.classList.toggle('active', diaryFavoritesOnly);
            btn.textContent = diaryFavoritesOnly ? '⭐ 즐겨찾기만' : '☆ 즐겨찾기';
            renderDiaryList();
        }
        function clearDiarySearch() {
            diarySearchText = ''; diarySearchDate = ''; diaryFavoritesOnly = false;
            document.getElementById('diary-search').value = '';
            document.getElementById('diary-date-search').value = '';
            const btn = document.getElementById('diary-fav-filter');
            btn.classList.remove('active'); btn.textContent = '☆ 즐겨찾기';
            renderDiaryList();
        }
        function renderDiaryList() {
            const listEl = document.getElementById('diary-list');
            if (!currentUser) {
                listEl.innerHTML = `<div class="p-8 text-center rounded-2xl border border-[var(--border-color)]" style="background-color: var(--sub-bg);"><p class="text-xs opacity-65">로그인 후 나만의 일기를 작성하고 열어볼 수 있습니다 🌿</p></div>`;
                return;
            }
            const now = new Date();
            const prefix = `${now.getFullYear()}. ${String(now.getMonth()+1).padStart(2,'0')}`;
            let filtered = diaryFilterMode === 'this' ? diaryData.filter(d => String(d.date||'').startsWith(prefix)) : [...diaryData];
            if (diaryFavoritesOnly) filtered = filtered.filter(d => Boolean(d.favorite));
            if (diarySearchDate) filtered = filtered.filter(d => dateFromDiary(d.date) === diarySearchDate);
            if (diarySearchText) filtered = filtered.filter(d => `${d.title||''} ${d.content||''}`.toLowerCase().includes(diarySearchText));
            if (filtered.length === 0) {
                const isFiltered = diaryFavoritesOnly || diarySearchDate || diarySearchText || diaryFilterMode==='this';
                listEl.innerHTML = `<div class="p-8 text-center rounded-2xl border border-[var(--border-color)]" style="background-color: var(--sub-bg);"><p class="text-xs opacity-65">${isFiltered ? '조건에 맞는 일기가 없어요.' : '작성된 일기가 아직 없습니다.'}</p></div>`;
                return;
            }
            listEl.innerHTML = filtered.map(item => `
                <div onclick="openDiaryDetail(${Number(item.id)})" class="magazine-card group">
                    <div class="flex justify-between items-start mb-1.5">
                        <div class="flex items-center space-x-2">
                            <span class="text-base">${escapeHtml(item.mood || '🌱')}</span>
                            <span class="text-[11px] font-medium opacity-60">${escapeHtml(item.date)}</span>
                        </div>
                        <div class="diary-card-actions">
                            <button type="button" class="${item.favorite ? 'favorite' : ''}" onclick="toggleDiaryFavorite(${Number(item.id)}, event)" aria-label="${item.favorite ? '즐겨찾기 해제' : '즐겨찾기'}" title="${item.favorite ? '즐겨찾기 해제' : '즐겨찾기'}">${item.favorite ? '⭐' : '☆'}</button>
                            <button type="button" onclick="openDiaryModal(${Number(item.id)}); event.stopPropagation()" aria-label="일기 수정" title="수정"><i data-lucide="pencil"></i></button>
                            <button type="button" onclick="deleteDiary(${Number(item.id)}, event)" aria-label="일기 삭제" title="삭제"><i data-lucide="trash-2"></i></button>
                        </div>
                    </div>
                    <h4 class="font-bold text-sm" style="color: var(--text-title);">${escapeHtml(item.title)}</h4>
                    <div class="pt-1 flex justify-end"><span class="text-[11px] font-semibold opacity-60 group-hover:opacity-100 flex items-center gap-1" style="color: var(--primary);"><span>일기 열기</span><i data-lucide="arrow-up-right" class="w-3 h-3"></i></span></div>
                </div>`).join('');
            lucide.createIcons();
        }

        function setReportInterval(mode) {
            reportInterval = mode;
            document.getElementById('report-tab-week').classList.toggle('active', mode === 'week');
            document.getElementById('report-tab-month').classList.toggle('active', mode === 'month');
            renderMoodReport();
        }
        function renderMoodReport() {
            const chartEl = document.getElementById('insight-chart'), summaryEl = document.getElementById('insight-summary'), periodEl = document.getElementById('insight-period');
            if (!chartEl) return;
            const daysCount = reportInterval === 'week' ? 7 : 30;
            const today = new Date(), days = [];
            for (let i = daysCount - 1; i >= 0; i--) {
                const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
                days.push({date: d, emoji: moodData[moodDateKey(d)] || ''});
            }
            const first = days[0].date, last = days[days.length - 1].date;
            periodEl.textContent = `${first.getMonth()+1}월 ${first.getDate()}일 ~ ${last.getMonth()+1}월 ${last.getDate()}일`;
            const recorded = days.filter(d => moodMeta[d.emoji]);
            const counts = {}; Object.keys(moodMeta).forEach(e => counts[e] = 0);
            recorded.forEach(d => counts[d.emoji]++);
            const top = Object.entries(counts).sort((a,b) => b[1]-a[1])[0];
            summaryEl.textContent = !currentUser ? '로그인 후 감정을 기록하면 변화를 그래프로 볼 수 있어요.' : recorded.length === 0 ? `최근 ${daysCount === 7 ? '일주일' : '한 달'} 동안 기록된 감정이 없어요. 달력에서 오늘의 기분을 기록해보세요.` : `${daysCount === 7 ? '일주일' : '한 달'} 동안 ${recorded.length}일을 기록했고, 가장 자주 느낀 감정은 ${top[0]} ${moodMeta[top[0]].label}(${top[1]}일)이에요.`;
            chartEl.innerHTML = days.map((d, idx) => {
                const info = moodMeta[d.emoji];
                const label = daysCount === 7 ? `${d.date.getMonth()+1}/${d.date.getDate()}` : (idx % 5 === 0 || idx === days.length - 1 ? `${d.date.getDate()}일` : '');
                return `<div class="insight-column" title="${d.date.getMonth()+1}월 ${d.date.getDate()}일: ${info ? `${d.emoji} ${info.label}` : '기록 없음'}"><div class="insight-bar ${info ? 'filled' : ''}" style="height:${info ? info.height : 7}%;background:${info ? info.color : 'var(--border-color)'}"></div><span class="insight-label">${label}</span></div>`;
            }).join('');
