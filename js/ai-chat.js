/* ==========================================================
   6. AI 마음 대화(Gemini 연동·책/음악 추천 카드) & 위로 보관함 모듈
   ========================================================== */
const CHAT_API_KEY = "AQ.Ab8RN6L5lnkPfUbLpq3erF7S1AaLZ3XnDfNe5AIS8EmRFDR2Gw";
        const geminiModels = ["gemini-3.1-flash", "gemini-2.5-flash", "gemini-2.0-flash"];
        let activeChatAiMessage = "";
        let activeChatAiCards = [];
        let lastAiCardsMap = {};
        let lastChatAiDataMap = {};
        const aiEmotionKeywords = [
            {word:"지치", label:"피로감"},{word:"힘들", label:"지친 마음"},{word:"슬퍼", label:"슬픔"},
            {word:"우울", label:"가라앉은 기분"},{word:"불안", label:"불안감"},{word:"걱정", label:"걱정"},
            {word:"화나", label:"속상함과 화"},{word:"답답", label:"답답함"},{word:"외롭", label:"외로움"},
            {word:"기쁘", label:"기쁨"},{word:"행복", label:"행복"},{word:"평온", label:"평온함"},{word:"고마", label:"감사함"}
        ];

        function analyzeRecentMoodTrend() {
            const entries = Object.entries(moodData || {}).filter(([,e]) => moodMeta[e]);
            if (entries.length === 0) return "";
            const sorted = entries.sort((a,b) => new Date(...b[0].split('-').map((n,i)=>i===1?+n-1:+n)) - new Date(...a[0].split('-').map((n,i)=>i===1?+n-1:+n))).slice(0,5);
            return sorted.map(([d,e]) => `${d} (${e} ${moodMeta[e].label})`).join(", ");
        }

        function buildAiContextPrompt() {
            let lines = [
                "당신은 '마음달램 AI'입니다. 사용자에게 과장되지 않고 따뜻한 친구처럼 공감하며 대화합니다.",
                "공감과 위로를 중심으로 짧고 부드럽게 답변하세요(2~4문장).",
                "치료나 의학적 진단은 하지 말고, 필요 시 가벼운 휴식이나 생각 정리를 제안해주세요.",
                "대화 문맥에 어울릴 때는 도움이 될 만한 실제 존재하는 책이나 잔잔한 음악을 자연스럽게 추천할 수 있습니다. 책이나 음악 추천은 매번 억지로 넣지 말고, 감정이 깊거나 위로·휴식이 필요해 보일 때만 1~2개 추천하세요.",
                "추천할 책이나 음악이 있을 때만, 따뜻한 위로 글이 모두 끝난 맨 마지막 줄에 반드시 [RECO] JSON배열 [/RECO] 형식으로 한 번만 작성하세요. 본문에는 JSON이나 태그를 절대 쓰지 마세요.",
                "형식 예시: [RECO][{\"type\":\"book\",\"title\":\"책 제목\",\"creator\":\"저자명\",\"reason\":\"이 마음이 들 때 어울리는 이유 한 문장\"},{\"type\":\"music\",\"title\":\"곡 제목\",\"creator\":\"아티스트명\",\"reason\":\"이 순간에 어울리는 이유 한 문장\"}][/RECO]",
                "추천이 불필요한 짧은 인사나 일상적인 질문이라면 [RECO] 블록을 아예 쓰지 마세요."
            ];
            if (currentUser?.nickname) lines.push(`사용자 호칭: ${currentUser.nickname} 님`);
            const moodSummary = analyzeRecentMoodTrend();
            if (moodSummary) lines.push(`최근 달력 감정 기록: ${moodSummary}`);
            if (diaryData.length > 0) {
                const recent = diaryData.slice(0,2).map(d => `${d.date} "${d.title}"`).join(" / ");
                lines.push(`최근 일기 제목 참고(직접 캐묻지 말고 맥락만 참고): ${recent}`);
            }
            const history = chatHistoryData.slice(-10);
            if (history.length > 0) {
                lines.push("이전 대화 기록:");
                history.forEach(m => lines.push(`${m.role === 'user' ? '사용자' : '마음달램 AI'}: ${m.text}`));
            }
            return lines.join("\n");
        }

        function sanitizeRecommendationCards(rawList) {
            if (!Array.isArray(rawList)) return [];
            const seen = new Set();
            return rawList.reduce((acc, item) => {
                if (acc.length >= 2 || !item || typeof item !== 'object') return acc;
                const type = String(item.type || '').toLowerCase() === 'book' ? 'book' : (String(item.type || '').toLowerCase() === 'music' ? 'music' : '');
                const title = String(item.title || '').trim().slice(0, 70);
                const creator = String(item.creator || item.author || item.artist || '').trim().slice(0, 50);
                const reason = String(item.reason || item.note || '').trim().slice(0, 140);
                if (!type || !title) return acc;
                const key = `${type}|${title.toLowerCase()}`;
                if (seen.has(key)) return acc;
                seen.add(key);
                acc.push({ type, title, creator, reason });
                return acc;
            }, []);
        }

        function parseAiResponseWithCards(rawText) {
            const source = String(rawText || '').trim();
            const match = source.match(/\[RECO\]\s*([\s\S]*?)\s*\[\/RECO\]/i);
            const cleanMessage = source.replace(/\[RECO\][\s\S]*?\[\/RECO\]/gi, '').trim();
            if (!match) return { message: cleanMessage || source, cards: [] };
            try {
                const parsed = JSON.parse(match[1].trim());
                return { message: cleanMessage || '마음이 조금은 편안해지길 바랄게요.', cards: sanitizeRecommendationCards(parsed) };
            } catch (e) {
                return { message: cleanMessage || source, cards: [] };
            }
        }

        function renderRecommendationCardsHtml(cards, messageId = '', allowBookmark = true) {
            const clean = sanitizeRecommendationCards(cards);
            if (clean.length === 0) return '';
            const itemsHtml = clean.map((card, idx) => {
                const isBook = card.type === 'book';
                const isSaved = savedRecommendations.some(s => s.type === card.type && s.title === card.title);
                const icon = isBook ? 'book-open' : 'music';
                const label = isBook ? '책 추천' : '음악 추천';
                const saveButton = allowBookmark && messageId
                    ? `<button type="button" class="ai-reco-save ${isSaved ? 'is-saved' : ''}" onclick="saveRecommendationItem('${messageId}', ${idx})"><i data-lucide="${isSaved ? 'bookmark-check' : 'bookmark-plus'}"></i>${isSaved ? '보관됨' : '위로 보관함 저장'}</button>`
                    : '';
                return `<article class="ai-reco-card kind-${card.type}" aria-label="${label}: ${escapeHtml(card.title)}">
                    <div class="ai-reco-category"><i data-lucide="${icon}"></i><span>${label}</span></div>
                    <h4 class="ai-reco-name">${escapeHtml(card.title)}</h4>
                    ${card.creator ? `<p class="ai-reco-creator">${escapeHtml(card.creator)}</p>` : ''}
                    ${card.reason ? `<p class="ai-reco-reason">${escapeHtml(card.reason)}</p>` : ''}
                    ${saveButton}
                </article>`;
            }).join('');
            return `<div class="ai-reco-list">${itemsHtml}</div>`;
        }

        async function saveRecommendationItem(messageId, cardIndex) {
            if (!currentUser) { alertBox('로그인 후 보관할 수 있어요.'); openLoginModal(); return; }
            if (!cloudDataReady) { showCloudWarning(cloudLoadError); return; }
            const aiData = lastChatAiDataMap[messageId];
            const card = aiData?.cards?.[cardIndex];
            if (!aiData || !card) return;
            const message = aiData.message || '';
            const existingIdx = archiveItems.findIndex(item => item.message === message);
            const before = JSON.parse(JSON.stringify(archiveItems));
            if (existingIdx !== -1) {
                const cards = sanitizeRecommendationCards(archiveItems[existingIdx].cards || []);
                if (cards.some(c => c.type === card.type && c.title === card.title)) { alertBox('이미 위로 보관함에 저장된 콘텐츠예요.'); return; }
                archiveItems[existingIdx].cards = sanitizeRecommendationCards([...cards, card]);
            } else {
                const now = new Date();
                archiveItems.unshift({
                    id: Date.now() + Math.floor(Math.random()*1000),
                    date: `${now.getFullYear()}. ${String(now.getMonth()+1).padStart(2,'0')}. ${String(now.getDate()).padStart(2,'0')}`,
                    message,
                    cards: [card]
                });
            }
            if (!(await saveUserDataToCloud())) { archiveItems = before; alertBox('저장하지 못했어요.'); return; }
            renderArchiveList(); updateMyPageStats();
            document.querySelectorAll(`button[onclick="saveRecommendationItem('${messageId}', ${cardIndex})"]`).forEach(btn => {
                btn.classList.add('is-saved');
                btn.innerHTML = '<i data-lucide="bookmark-check"></i>보관됨';
            });
            lucide.createIcons();
            alertBox(`${card.type === 'book' ? '추천 도서' : '추천 음악'}을 위로 보관함에 함께 담았어요 📖`);
        }

        function createLocalFallbackReply(userMsg) {
            const found = aiEmotionKeywords.find(item => userMsg.includes(item.word));
            const name = currentUser?.nickname ? `${currentUser.nickname}님` : "당신";
            const recentMood = analyzeRecentMoodTrend();
            const moodNote = recentMood ? ` 최근에 남겨주신 감정 기록을 함께 떠올려보니 그 마음이 더 가깝게 느껴져요.` : "";
            if (found && (found.label === "기쁨" || found.label === "행복" || found.label === "감사함")) {
                return `${name}에게 기분 좋은 순간이 찾아온 것 같아 저도 마음이 따뜻해지네요.${moodNote} 오늘의 좋은 기억을 일기장에도 짧게 남겨두시면 오래 꺼내 볼 수 있을 거예요.`;
            }
            if (found) {
                return `${name}, 지금 많이 ${found.label}이 느껴지셨군요. 그 마음을 혼자 참지 않고 이렇게 털어놓아주셔서 고마워요.${moodNote} 지금 가장 마음을 무겁게 하는 일이 무엇인지 편한 만큼만 더 들려주시겠어요?`;
            }
            return `${name}의 이야기를 차분히 듣고 있어요.${moodNote} 어떤 하루였는지 편하게 이어서 말씀해주세요. 급하지 않게 함께 정리해볼게요.`;
        }

        async function callGeminiWithFallback(userMsg) {
            const prompt = `${buildAiContextPrompt()}\n\n현재 사용자 메시지: ${userMsg}\n마음달램 AI 답변:`;
            for (const model of geminiModels) {
                try {
                    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${CHAT_API_KEY}`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            contents: [{ parts: [{ text: prompt }] }],
                            generationConfig: { temperature: 0.78, maxOutputTokens: 760 }
                        })
                    });
                    const data = await response.json();
                    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
                    if (response.ok && text) return { text, fallback: false };
                } catch (e) { console.warn(`${model} 호출 실패`, e); }
            }
            return { text: createLocalFallbackReply(userMsg), fallback: true };
        }

        function renderChatBubble(role, text, saveId = "", cards = []) {
            const messagesDiv = document.getElementById('chat-messages');
            const safe = escapeHtml(text).replace(/\n/g,'<br>');
            if (role === 'user') {
                messagesDiv.innerHTML += `<div class="flex justify-end mb-4 message-bubble"><div class="text-white px-4 py-3 rounded-2xl rounded-tr-xs max-w-[78%] text-xs leading-relaxed shadow-xs" style="background-color: var(--primary);">${safe}</div></div>`;
            } else {
                const cardsHtml = renderRecommendationCardsHtml(cards, saveId, true);
                const heartBtn = saveId ? `<button onclick="toggleHeartSave('${saveId}')" id="heart-btn-${saveId}" class="ml-2 p-2 rounded-full border border-[var(--border-color)] hover:scale-110 active:scale-95 transition flex-shrink-0 shadow-xs" style="background-color: var(--bg-container);" title="위로 보관하기"><i data-lucide="heart" id="heart-icon-${saveId}" class="w-4 h-4 opacity-70" style="color: var(--primary);"></i></button>` : "";
                messagesDiv.innerHTML += `<div class="flex items-start space-x-2.5 mb-5 message-bubble"><div class="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 border border-[var(--border-color)] mt-1 shadow-xs" style="background-color: var(--sub-bg); color: var(--primary);"><i data-lucide="bot" class="w-4 h-4"></i></div><div class="ai-msg-content px-4 py-3.5 rounded-2xl rounded-tl-xs border border-[var(--border-color)] shadow-xs max-w-[85%] text-xs leading-relaxed flex flex-col" style="background-color: var(--bg-container);"><div class="flex justify-between items-start gap-2"><div class="flex-grow">${safe}</div>${heartBtn}</div>${cardsHtml}</div></div>`;
            }
        }

        function restoreChatHistory() {
            const messagesDiv = document.getElementById('chat-messages');
            const introDiv = document.getElementById('chat-intro');
            const newChatBtn = document.getElementById('new-chat-btn-container');
            const memoryInfo = document.getElementById('chat-memory-info');
            lastChatAiDataMap = {};
            if (memoryInfo) {
                memoryInfo.textContent = currentUser ? `· ${chatHistoryData.length > 0 ? `최근 ${chatHistoryData.length}개 대화를 기억해요` : "대화가 자동 저장돼요"}` : "· 로그인하면 대화가 저장돼요";
            }
            if (!currentUser || chatHistoryData.length === 0) {
                messagesDiv.innerHTML = ''; messagesDiv.style.display = 'none';
                introDiv.style.display = 'flex'; newChatBtn.classList.add('hidden');
                isChatStarted = false; return;
            }
            isChatStarted = true;
            introDiv.style.display = 'none'; messagesDiv.style.display = 'block'; newChatBtn.classList.remove('hidden');
            messagesDiv.innerHTML = '';
            chatHistoryData.forEach((msg, index) => {
                const msgId = msg.role === 'assistant' ? `saved-${index}` : '';
                if (msgId) lastChatAiDataMap[msgId] = { message: msg.text, cards: msg.cards || [] };
                renderChatBubble(msg.role, msg.text, msgId, msg.cards || []);
            });
            lucide.createIcons();
            const historyBox = document.getElementById('chat-history');
            historyBox.scrollTop = historyBox.scrollHeight;
        }

        function resetChat(clearCloud = true) {
            isChatStarted = false; activeChatAiMessage = ""; activeChatAiCards = []; lastAiCardsMap = {}; lastChatAiDataMap = {};
            const messagesDiv = document.getElementById('chat-messages');
            messagesDiv.innerHTML = ''; messagesDiv.style.display = 'none';
            document.getElementById('chat-intro').style.display = 'flex';
            document.getElementById('new-chat-btn-container').classList.add('hidden');
            if (clearCloud && currentUser && cloudDataReady) {
                chatHistoryData = [];
                saveUserDataToCloud();
                const memoryInfo = document.getElementById('chat-memory-info');
                if (memoryInfo) memoryInfo.textContent = "· 대화가 자동 저장돼요";
                alertBox("새로운 마음 대화를 시작할게요 🌿");
            }
        }

        function sendQuickMessage(msgText) {
            document.getElementById('user-emotion').value = msgText;
            fetchGeminiAI();
        }

        async function fetchGeminiAI() {
            const inputField = document.getElementById('user-emotion');
            const submitBtn = document.getElementById('submit-btn');
            const historyBox = document.getElementById('chat-history');
            const messagesDiv = document.getElementById('chat-messages');
            const introDiv = document.getElementById('chat-intro');
            const newChatBtn = document.getElementById('new-chat-btn-container');
            
            const userMsg = inputField.value.trim();
            if (!userMsg || submitBtn.disabled) return;
            
            if (!isChatStarted) {
                isChatStarted = true;
                introDiv.style.display = 'none';
                messagesDiv.style.display = 'block';
                newChatBtn.classList.remove('hidden');
            }

            renderChatBubble('user', userMsg);
            inputField.value = ''; inputField.style.height = '';
            submitBtn.disabled = true; submitBtn.style.opacity = '0.5';

            const loadingId = "loading-" + Date.now();
            messagesDiv.innerHTML += `<div id="${loadingId}" class="flex items-start space-x-2.5 mb-5 message-bubble"><div class="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 border border-[var(--border-color)] mt-1 shadow-xs" style="background-color: var(--sub-bg); color: var(--primary);"><i data-lucide="bot" class="w-4 h-4"></i></div><div class="px-4 py-3.5 rounded-2xl rounded-tl-xs border border-[var(--border-color)] shadow-xs text-xs flex items-center space-x-1.5" style="background-color: var(--bg-container);"><span class="w-1.5 h-1.5 rounded-full animate-bounce" style="background-color: var(--primary);"></span><span class="w-1.5 h-1.5 rounded-full animate-bounce" style="background-color: var(--primary); animation-delay: 0.15s;"></span><span class="w-1.5 h-1.5 rounded-full animate-bounce" style="background-color: var(--primary); animation-delay: 0.3s;"></span></div></div>`;
            lucide.createIcons();
            historyBox.scrollTop = historyBox.scrollHeight;

            try {
                const result = await callGeminiWithFallback(userMsg);
                const parsed = parseAiResponseWithCards(result.text);
                activeChatAiMessage = parsed.message;
                activeChatAiCards = parsed.cards;
                document.getElementById(loadingId)?.remove();

                const msgId = "msg-" + Date.now();
                lastAiCardsMap[msgId] = parsed.cards;
                lastChatAiDataMap[msgId] = { message: parsed.message, cards: parsed.cards };
                renderChatBubble('assistant', parsed.message, msgId, parsed.cards);
                lucide.createIcons();
                historyBox.scrollTop = historyBox.scrollHeight;

                if (currentUser && cloudDataReady) {
                    chatHistoryData.push({ role: 'user', text: userMsg, at: Date.now() });
                    chatHistoryData.push({ role: 'assistant', text: parsed.message, cards: parsed.cards, at: Date.now() });
                    chatHistoryData = chatHistoryData.slice(-40);
                    await saveUserDataToCloud();
                    const memoryInfo = document.getElementById('chat-memory-info');
                    if (memoryInfo) memoryInfo.textContent = `· 최근 ${chatHistoryData.length}개 대화를 기억해요`;
                }
            } catch (error) {
                console.error(error);
                document.getElementById(loadingId)?.remove();
                const fallbackReply = createLocalFallbackReply(userMsg);
                renderChatBubble('assistant', fallbackReply);
                lucide.createIcons();
            } finally {
                submitBtn.disabled = false;
                submitBtn.style.opacity = '1';
                inputField.focus();
            }
        }

        async function toggleHeartSave(msgId) {
            if (!currentUser) { alertBox('로그인 후 보관할 수 있습니다.'); openLoginModal(); return; }
            if (!cloudDataReady) { showCloudWarning(cloudLoadError); return; }
            const aiData = lastChatAiDataMap[msgId] || { message: activeChatAiMessage, cards: lastAiCardsMap[msgId] || activeChatAiCards || [] };
            const msgToSave = String(aiData.message || '').trim();
            if (!msgToSave) return;
            const incomingCards = sanitizeRecommendationCards(aiData.cards || []);
            const heartIcon = document.getElementById(`heart-icon-${msgId}`);
            const heartBtn = document.getElementById(`heart-btn-${msgId}`);
            const before = JSON.parse(JSON.stringify(archiveItems));
            const existingIndex = archiveItems.findIndex(item => item.message === msgToSave);
            if (existingIndex !== -1) {
                const existingCards = sanitizeRecommendationCards(archiveItems[existingIndex].cards || []);
                if (incomingCards.length === 0 || incomingCards.every(nc => existingCards.some(ec => ec.type === nc.type && ec.title === nc.title))) {
                    alertBox("이미 보관함에 저장된 위로입니다 🌿"); return;
                }
                archiveItems[existingIndex].cards = sanitizeRecommendationCards([...existingCards, ...incomingCards]);
            } else {
                const now = new Date();
                const dateStr = `${now.getFullYear()}. ${String(now.getMonth()+1).padStart(2,'0')}. ${String(now.getDate()).padStart(2,'0')}`;
                archiveItems.unshift({ id: Date.now(), date: dateStr, message: msgToSave, cards: incomingCards });
            }
            if (!(await saveUserDataToCloud())) {
                archiveItems = before;
                alertBox("서버에 저장하지 못해 보관함은 변경되지 않았어요.");
                return;
            }
            if (heartIcon) { heartIcon.style.fill = "#e53e3e"; heartIcon.style.color = "#e53e3e"; heartIcon.style.opacity = "1"; }
            if (heartBtn) { heartBtn.style.borderColor = "#fed7d7"; heartBtn.style.backgroundColor = "#fff5f5"; }
            renderArchiveList(); updateMyPageStats();
            alertBox(incomingCards.length > 0 ? "위로와 추천 콘텐츠를 함께 보관했어요 ❤️" : "위로가 보관함에 저장되었습니다 ❤️");
        }

        function renderArchiveList() {
            const listEl = document.getElementById('archive-list');
            const countEl = document.getElementById('archive-count');
            if (!currentUser) {
                countEl.innerText = `0개의 위로`;
                listEl.innerHTML = `<div class="subtle-card" style="padding:20px;text-align:center;font-size:12px">로그인 후 나만의 위로와 추천 콘텐츠를 저장해보세요 ✨</div>`;
                return;
            }
            const totalCount = archiveItems.length + savedRecommendations.length;
            countEl.innerText = `${totalCount}개의 위로`;
            if (totalCount === 0) {
                listEl.innerHTML = `<div class="subtle-card" style="padding:20px;text-align:center;font-size:12px">AI 대화에서 하트나 추천 저장을 눌러 위로와 책·음악을 함께 보관해보세요!</div>`;
                return;
            }
            const archiveHtml = archiveItems.map(item => {
                const cardsHtml = renderRecommendationCardsHtml(item.cards || [], '', false);
                return `<div class="unified-archive-item"><div class="unified-archive-head"><span class="text-[11px] font-semibold opacity-60">${escapeHtml(item.date)}</span><button type="button" onclick="deleteArchive(${Number(item.id)})" class="unified-archive-remove">삭제</button></div><div class="unified-archive-content"><p class="unified-archive-message">${sanitizeArchiveMarkup(item.message)}</p>${cardsHtml}</div></div>`;
            }).join('');
            const legacyHtml = savedRecommendations.map(rec => {
                const isBook = rec.type === 'book';
                return `<div class="unified-archive-item"><div class="unified-archive-head"><span class="text-[11px] font-semibold opacity-60">${escapeHtml(rec.date || '이전 보관')}</span><button type="button" onclick="deleteLegacyRecommendation(${Number(rec.id)})" class="unified-archive-remove">삭제</button></div><div class="unified-archive-content"><div class="ai-reco-card kind-${isBook ? 'book' : 'music'}"><div class="ai-reco-category"><i data-lucide="${isBook ? 'book-open' : 'music'}"></i><span>${isBook ? '책 추천' : '음악 추천'}</span></div><h4 class="ai-reco-name">${escapeHtml(rec.title)}</h4>${rec.creator ? `<p class="ai-reco-creator">${escapeHtml(rec.creator)}</p>` : ''}${rec.reason ? `<p class="ai-reco-reason">${escapeHtml(rec.reason)}</p>` : ''}</div></div></div>`;
            }).join('');
            listEl.innerHTML = archiveHtml + legacyHtml;
            lucide.createIcons();
        }
        async function deleteLegacyRecommendation(id) {
            if (!currentUser || !cloudDataReady) return;
            const before = JSON.parse(JSON.stringify(savedRecommendations));
            savedRecommendations = savedRecommendations.filter(r => Number(r.id) !== Number(id));
            if (!(await saveUserDataToCloud())) { savedRecommendations = before; return; }
            renderArchiveList(); updateMyPageStats(); alertBox("보관함에서 삭제했습니다.");
        }

        async function deleteArchive(id) {
            if (!currentUser) return;
            if (!cloudDataReady) { showCloudWarning(cloudLoadError); return; }
            const before = JSON.parse(JSON.stringify(archiveItems));
            archiveItems = archiveItems.filter(item => Number(item.id) !== Number(id));
            if (!(await saveUserDataToCloud())) {
                archiveItems = before;
                alertBox("삭제를 저장하지 못했습니다.");
                return;
            }
            renderArchiveList(); updateMyPageStats(); alertBox("보관함에서 삭제되었습니다.");
        }
