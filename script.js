// 記帳數據儲存
let records = [];

// 錢罌模式狀態
let piggyDragState = {
    isDragging: false,
    startY: 0,
    currentY: 0,
    pendingAmount: 0,
    currency: 'HKD' // 新增：選擇的貨幣
};

// 匯率數據快取
let exchangeRates = {
    rates: {},
    lastUpdate: null,
    baseCurrency: 'HKD'
};

// ExchangeRate-API 配置
const EXCHANGE_API_URL = 'https://open.er-api.com/v6/latest/HKD';

// 音效系統
const AudioContext = window.AudioContext || window.webkitAudioContext;
let audioContext = null;
let soundEnabled = true;

// 初始化音效系統
function initAudio() {
    if (!audioContext) {
        audioContext = new AudioContext();
    }
}

// 切換音效開關
function toggleSound() {
    soundEnabled = !soundEnabled;
    const toggleBtn = document.getElementById('soundToggle');
    if (toggleBtn) {
        toggleBtn.textContent = soundEnabled ? '🔊' : '🔇';
        toggleBtn.title = soundEnabled ? '關閉音效' : '開啟音效';
    }
    
    // 儲存設定
    localStorage.setItem('soundEnabled', soundEnabled);
    
    // 播放測試音效
    if (soundEnabled) {
        playSuccessSound();
    }
}

// 播放金幣收入音效（清脆悅耳）
function playCoinIncomeSound() {
    if (!soundEnabled) return;
    initAudio();
    
    const now = audioContext.currentTime;
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    // 金幣掉落音效 - 高音清脆
    oscillator.frequency.setValueAtTime(800, now);
    oscillator.frequency.exponentialRampToValueAtTime(1200, now + 0.1);
    oscillator.frequency.exponentialRampToValueAtTime(600, now + 0.2);
    
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(0.3, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
    
    oscillator.start(now);
    oscillator.stop(now + 0.3);
}

// 播放金幣支出音效（較低沉）
function playCoinExpenseSound() {
    if (!soundEnabled) return;
    initAudio();
    
    const now = audioContext.currentTime;
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    // 金幣支出音效 - 稍低沉
    oscillator.frequency.setValueAtTime(600, now);
    oscillator.frequency.exponentialRampToValueAtTime(400, now + 0.1);
    oscillator.frequency.exponentialRampToValueAtTime(300, now + 0.2);
    
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(0.3, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
    
    oscillator.start(now);
    oscillator.stop(now + 0.3);
}

// 播放成功音效（叮咚）
function playSuccessSound() {
    if (!soundEnabled) return;
    initAudio();
    
    const now = audioContext.currentTime;
    
    // 第一個音符
    const osc1 = audioContext.createOscillator();
    const gain1 = audioContext.createGain();
    osc1.connect(gain1);
    gain1.connect(audioContext.destination);
    osc1.frequency.value = 523.25; // C5
    osc1.type = 'sine';
    gain1.gain.setValueAtTime(0.2, now);
    gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
    osc1.start(now);
    osc1.stop(now + 0.2);
    
    // 第二個音符
    const osc2 = audioContext.createOscillator();
    const gain2 = audioContext.createGain();
    osc2.connect(gain2);
    gain2.connect(audioContext.destination);
    osc2.frequency.value = 659.25; // E5
    osc2.type = 'sine';
    gain2.gain.setValueAtTime(0.2, now + 0.1);
    gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
    osc2.start(now + 0.1);
    osc2.stop(now + 0.3);
}

// 從本地儲存載入數據
function loadRecords() {
    const savedRecords = localStorage.getItem('accountingRecords');
    if (savedRecords) {
        records = JSON.parse(savedRecords);
        renderRecords();
        updateStatistics();
    }
}

// 儲存數據到本地儲存
function saveRecords() {
    localStorage.setItem('accountingRecords', JSON.stringify(records));
}

// 初始化
document.addEventListener('DOMContentLoaded', function() {
    // 載入已儲存的數據
    loadRecords();

    // 載入匯率數據
    loadExchangeRates();

    // 載入音效設定
    const savedSoundSetting = localStorage.getItem('soundEnabled');
    if (savedSoundSetting !== null) {
        soundEnabled = savedSoundSetting === 'true';
        const toggleBtn = document.getElementById('soundToggle');
        if (toggleBtn) {
            toggleBtn.textContent = soundEnabled ? '🔊' : '🔇';
            toggleBtn.title = soundEnabled ? '關閉音效' : '開啟音效';
        }
    }

    // 設定預設日期為今天
    document.getElementById('date').valueAsDate = new Date();

    // 初始化時設定預設為支出，並顯示支出類別
    document.getElementById('type').value = 'expense';
    updateCategoryOptions();

    // 類型改變時更新類別選項
    document.getElementById('type').addEventListener('change', updateCategoryOptions);
    
    // 表單提交
    document.getElementById('recordForm').addEventListener('submit', function(e) {
        e.preventDefault();
        addRecord();
    });

    // 篩選功能
    document.getElementById('filterType').addEventListener('change', renderRecords);
    document.getElementById('filterCategory').addEventListener('change', renderRecords);

    // 初始化錢罌模式
    initPiggyMode();
    
    // 初始化圖表
    initChart();
    
    // 初始化字體大小
    initFontSize();
    
    // 顯示匯率資訊
    displayExchangeRates();

    // 模式切換
    document.querySelectorAll('.mode-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const mode = this.dataset.mode;
            switchMode(mode);
        });
    });
});

// 更新類別選項
function updateCategoryOptions() {
    const type = document.getElementById('type').value;
    const category = document.getElementById('category');
    const options = category.querySelectorAll('option');
    
    // 隱藏/顯示對應類別
    options.forEach(option => {
        if (type === 'income') {
            option.style.display = option.classList.contains('income-category') ? '' : 'none';
        } else {
            option.style.display = option.classList.contains('expense-category') ? '' : 'none';
        }
    });
    
    // 自動選擇第一個可見的選項
    const firstVisible = Array.from(options).find(option => 
        option.style.display !== 'none'
    );
    if (firstVisible) {
        category.value = firstVisible.value;
    }
}

// 新增記錄
function addRecord() {
    const date = document.getElementById('date').value;
    const type = document.getElementById('type').value;
    const category = document.getElementById('category').value;
    const currency = document.getElementById('currency').value;
    const amount = parseFloat(document.getElementById('amount').value);
    const description = document.getElementById('description').value;

    const record = {
        id: Date.now(),
        date: date,
        type: type,
        category: category,
        currency: currency,
        amount: amount,
        description: description
    };

    records.unshift(record); // 新增到最前面
    saveRecords();
    renderRecords();
    updateStatistics();
    
    // 重置表單
    document.getElementById('recordForm').reset();
    document.getElementById('date').valueAsDate = new Date();
    document.getElementById('currency').value = 'HKD'; // 重置為預設港幣
}

// 刪除記錄
function deleteRecord(id) {
    if (confirm('確定要刪除這筆記錄嗎？')) {
        records = records.filter(record => record.id !== id);
        saveRecords();
        renderRecords();
        updateStatistics();
    }
}

// 排序記錄
function sortRecords(recordsArray, sortBy) {
    const sortedRecords = [...recordsArray]; // 創建副本避免修改原數組
    
    switch (sortBy) {
        case 'date-desc': // 時間順序（新→舊）預設
            sortedRecords.sort((a, b) => {
                const dateA = new Date(a.date + 'T' + (a.time || '00:00:00'));
                const dateB = new Date(b.date + 'T' + (b.time || '00:00:00'));
                return dateB - dateA; // 新的在前
            });
            break;
            
        case 'date-asc': // 時間順序（舊→新）
            sortedRecords.sort((a, b) => {
                const dateA = new Date(a.date + 'T' + (a.time || '00:00:00'));
                const dateB = new Date(b.date + 'T' + (b.time || '00:00:00'));
                return dateA - dateB; // 舊的在前
            });
            break;
            
        case 'amount-desc': // 金額（高→低）
            sortedRecords.sort((a, b) => {
                const amountA = convertToHKD(a.amount, a.currency || 'HKD');
                const amountB = convertToHKD(b.amount, b.currency || 'HKD');
                return amountB - amountA; // 金額大的在前
            });
            break;
            
        case 'amount-asc': // 金額（低→高）
            sortedRecords.sort((a, b) => {
                const amountA = convertToHKD(a.amount, a.currency || 'HKD');
                const amountB = convertToHKD(b.amount, b.currency || 'HKD');
                return amountA - amountB; // 金額小的在前
            });
            break;
            
        default:
            // 預設按時間倒序
            sortedRecords.sort((a, b) => {
                const dateA = new Date(a.date + 'T' + (a.id || '00:00:00'));
                const dateB = new Date(b.date + 'T' + (b.id || '00:00:00'));
                return dateB - dateA;
            });
    }
    
    return sortedRecords;
}

// 渲染記錄列表
function renderRecords() {
    const recordsList = document.getElementById('recordsList');
    const filterType = document.getElementById('filterType').value;
    const filterCategory = document.getElementById('filterCategory').value;
    const sortBy = document.getElementById('sortBy') ? document.getElementById('sortBy').value : 'date-desc';

    // 更新類別篩選選項
    updateCategoryFilter(filterType);

    // 篩選記錄
    let filteredRecords = records;
    if (filterType !== 'all') {
        filteredRecords = filteredRecords.filter(record => record.type === filterType);
    }
    if (filterCategory !== 'all') {
        filteredRecords = filteredRecords.filter(record => record.category === filterCategory);
    }

    // 排序記錄
    filteredRecords = sortRecords(filteredRecords, sortBy);

    // 如果沒有記錄
    if (filteredRecords.length === 0) {
        recordsList.innerHTML = '<div class="empty-message">暫無記錄 📝</div>';
        return;
    }

    // 渲染記錄（卡片式佈局）
    recordsList.innerHTML = filteredRecords.map(record => {
        const categoryNames = {
            // 收入
            'salary': '薪水',
            'bonus': '獎金',
            'investment': '投資',
            'other-income': '其他收入',
            // 支出
            'food': '餐飲',
            'transport': '交通',
            'shopping': '購物',
            'entertainment': '娛樂',
            'housing': '居住',
            'health': '醫療',
            'other-expense': '其他支出'
        };

        const categoryName = categoryNames[record.category] || record.category;
        const emoji = getCategoryEmoji(categoryName);
        const currency = record.currency || 'HKD';
        const amountDisplay = formatCurrency(record.amount, currency);
        const sign = record.type === 'income' ? '+' : '-';

        return `
            <div class="swipe-container" data-record-id="${record.id}">
                <div class="swipe-item record-item ${record.type}">
                    <div class="record-icon">${emoji}</div>
                    <div class="record-main">
                        <div class="record-title">
                            <span>${categoryName}</span>
                            <span class="record-type ${record.type}-text">
                                ${record.type === 'income' ? '收入' : '支出'}
                            </span>
                        </div>
                        <div class="record-meta">
                            <span>📅 ${formatDate(record.date)}</span>
                            ${record.description ? `<span>📝 ${record.description}</span>` : ''}
                        </div>
                    </div>
                    <div class="record-actions">
                        <div class="record-amount-display ${record.type}">
                            ${sign}${amountDisplay}
                        </div>
                        <button class="btn-delete" onclick="deleteRecord(${record.id}); event.stopPropagation();">
                            🗑️
                        </button>
                    </div>
                </div>
                <div class="swipe-actions">
                    <button class="swipe-delete-btn" onclick="deleteRecord(${record.id})">
                        🗑️ 刪除
                    </button>
                </div>
            </div>
        `;
    }).join('');
    
    // 初始化滑動刪除功能
    initSwipeDelete();
}

// 更新類別篩選選項
function updateCategoryFilter(selectedType) {
    const categoryFilter = document.getElementById('filterCategory');
    
    // 清空選項
    categoryFilter.innerHTML = '<option value="all">全部類別</option>';
    
    // 根據類型添加選項
    const categoryMap = {
        'all': {
            'income': ['💰 薪水', '🎁 獎金', '📈 投資', '💵 其他收入'],
            'expense': ['🍽️ 餐飲', '🚗 交通', '🛍️ 購物', '🎬 娛樂', '🏠 居住', '🏥 醫療', '💸 其他支出']
        },
        'income': ['💰 薪水', '🎁 獎金', '📈 投資', '💵 其他收入'],
        'expense': ['🍽️ 餐飲', '🚗 交通', '🛍️ 購物', '🎬 娛樂', '🏠 居住', '🏥 醫療', '💸 其他支出']
    };
    
    const categories = selectedType === 'all' 
        ? [...categoryMap['income'], ...categoryMap['expense']]
        : categoryMap[selectedType];
    
    const categoryValues = {
        '💰 薪水': 'salary',
        '🎁 獎金': 'bonus',
        '📈 投資': 'investment',
        '💵 其他收入': 'other-income',
        '🍽️ 餐飲': 'food',
        '🚗 交通': 'transport',
        '🛍️ 購物': 'shopping',
        '🎬 娛樂': 'entertainment',
        '🏠 居住': 'housing',
        '🏥 醫療': 'health',
        '💸 其他支出': 'other-expense'
    };
    
    categories.forEach(category => {
        const option = document.createElement('option');
        option.value = categoryValues[category];
        option.textContent = category;
        categoryFilter.appendChild(option);
    });
}

// 更新統計（使用港幣等值）
function updateStatistics() {
    let totalIncomeHKD = 0;
    let totalExpenseHKD = 0;
    
    // 計算所有記錄的港幣等值
    records.forEach(record => {
        const currency = record.currency || 'HKD';
        const amountHKD = convertToHKD(record.amount, currency);
        
        if (record.type === 'income') {
            totalIncomeHKD += amountHKD;
        } else {
            totalExpenseHKD += amountHKD;
        }
    });

    const balance = totalIncomeHKD - totalExpenseHKD;

    // 顯示港幣總額
    document.getElementById('totalIncome').textContent = 
        `HK$ ${totalIncomeHKD.toLocaleString('zh-TW', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    document.getElementById('totalExpense').textContent = 
        `HK$ ${totalExpenseHKD.toLocaleString('zh-TW', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    document.getElementById('totalBalance').textContent = 
        `HK$ ${balance.toLocaleString('zh-TW', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    // 更新餘額顏色
    const balanceElement = document.getElementById('totalBalance');
    if (balance >= 0) {
        balanceElement.style.color = '#4caf50';
    } else {
        balanceElement.style.color = '#f44336';
    }
    
    // 更新圖表
    initChart();
}

// 格式化日期
function formatDate(dateString) {
    const date = new Date(dateString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}/${month}/${day}`;
}

// 載入匯率數據
async function loadExchangeRates() {
    try {
        // 檢查快取是否有效（24小時內）
        const savedRates = localStorage.getItem('exchangeRates');
        if (savedRates) {
            const cached = JSON.parse(savedRates);
            const now = new Date().getTime();
            const cacheAge = now - cached.lastUpdate;
            
            // 如果快取小於24小時，使用快取
            if (cacheAge < 24 * 60 * 60 * 1000) {
                exchangeRates = cached;
                console.log('使用快取匯率');
                updateStatistics();
                return;
            }
        }

        // 從 API 獲取最新匯率
        console.log('正在獲取最新匯率...');
        const response = await fetch(EXCHANGE_API_URL);
        const data = await response.json();

        if (data.result === 'success') {
            exchangeRates.rates = data.rates;
            exchangeRates.lastUpdate = new Date().getTime();
            
            // 儲存到 localStorage
            localStorage.setItem('exchangeRates', JSON.stringify(exchangeRates));
            console.log('匯率更新成功');
            updateStatistics();
        }
    } catch (error) {
        console.error('獲取匯率失敗:', error);
        // 使用預設匯率
        exchangeRates.rates = {
            'HKD': 1,
            'USD': 0.128,
            'JPY': 19.5,
            'TWD': 4.1
        };
    }
}

// 轉換為港幣等值
function convertToHKD(amount, currency) {
    if (currency === 'HKD') return amount;
    
    const rate = exchangeRates.rates[currency];
    if (!rate) return amount;
    
    // 從該貨幣轉換為港幣
    return amount / rate;
}

// 模式切換
function switchMode(mode) {
    const formMode = document.getElementById('formMode');
    const piggyMode = document.getElementById('piggyMode');
    const buttons = document.querySelectorAll('.mode-btn');

    buttons.forEach(btn => {
        if (btn.dataset.mode === mode) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    if (mode === 'piggy') {
        formMode.style.display = 'none';
        piggyMode.style.display = 'flex';
    } else {
        formMode.style.display = 'grid';
        piggyMode.style.display = 'none';
    }
}

// 初始化錢罌模式
function initPiggyMode() {
    const piggyBank = document.getElementById('piggyBank');
    const piggyContainer = document.querySelector('.piggy-container');
    const modal = document.getElementById('amountModal');
    const amountInput = document.getElementById('piggyAmount');
    const confirmBtn = document.getElementById('confirmAmount');
    const cancelBtn = document.getElementById('cancelAmount');
    const dragIndicator = document.getElementById('dragIndicator');

    // 錢罌跟隨滑鼠/觸控（但不在拖曳時）
    function followPointer(e) {
        if (piggyDragState.isDragging) return;
        
        const rect = piggyContainer.getBoundingClientRect();
        const x = (e.clientX || e.touches?.[0]?.clientX) - rect.left;
        const y = (e.clientY || e.touches?.[0]?.clientY) - rect.top;
        
        // 計算相對於中心的偏移（限制範圍）
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;
        const offsetX = (x - centerX) * 0.15; // 15% 跟隨
        const offsetY = (y - centerY) * 0.15;
        
        // 限制最大偏移
        const maxOffset = 30;
        const clampedX = Math.max(-maxOffset, Math.min(maxOffset, offsetX));
        const clampedY = Math.max(-maxOffset, Math.min(maxOffset, offsetY));
        
        piggyBank.style.transform = `translate(${clampedX}px, ${clampedY}px)`;
    }
    
    // 添加跟隨監聽
    if (piggyContainer) {
        piggyContainer.addEventListener('mousemove', followPointer);
        piggyContainer.addEventListener('touchmove', followPointer, { passive: true });
        
        // 離開時回到中心
        piggyContainer.addEventListener('mouseleave', () => {
            if (!piggyDragState.isDragging) {
                piggyBank.style.transform = '';
            }
        });
    }

    // 點擊錢罌顯示輸入框
    piggyBank.addEventListener('click', function(e) {
        if (!piggyDragState.isDragging) {
            showAmountModal();
        }
    });

    // 確認金額
    confirmBtn.addEventListener('click', function() {
        const amount = parseFloat(amountInput.value);
        const currencySelect = document.getElementById('piggyCurrency');
        const currency = currencySelect ? currencySelect.value : 'HKD';
        
        if (amount && amount > 0) {
            piggyDragState.pendingAmount = amount;
            piggyDragState.currency = currency; // 儲存選擇的貨幣
            modal.style.display = 'none';
            amountInput.value = '';
            // 提示用戶拖曳
            piggyBank.classList.add('ready-to-drag');
            setTimeout(() => piggyBank.classList.remove('ready-to-drag'), 2000);
        } else {
            alert('請輸入有效金額');
        }
    });

    // 取消
    cancelBtn.addEventListener('click', function() {
        modal.style.display = 'none';
        amountInput.value = '';
    });

    // Enter 鍵確認
    amountInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            confirmBtn.click();
        }
    });

    // 拖曳功能（支援滑鼠和觸控）
    let startY = 0;
    let startTime = 0;

    // 滑鼠事件
    piggyBank.addEventListener('mousedown', handleDragStart);
    document.addEventListener('mousemove', handleDragMove);
    document.addEventListener('mouseup', handleDragEnd);

    // 觸控事件
    piggyBank.addEventListener('touchstart', handleDragStart);
    document.addEventListener('touchmove', handleDragMove);
    document.addEventListener('touchend', handleDragEnd);

    function handleDragStart(e) {
        if (piggyDragState.pendingAmount === 0) return;

        piggyDragState.isDragging = true;
        startTime = Date.now();
        
        const clientX = e.type === 'touchstart' ? e.touches[0].clientX : e.clientX;
        const clientY = e.type === 'touchstart' ? e.touches[0].clientY : e.clientY;
        startY = clientY;
        piggyDragState.startY = clientY;
        piggyDragState.startX = clientX;
        
        piggyBank.classList.add('dragging');
        e.preventDefault();
    }

    function handleDragMove(e) {
        if (!piggyDragState.isDragging) return;

        const clientX = e.type === 'touchmove' ? e.touches[0].clientX : e.clientX;
        const clientY = e.type === 'touchmove' ? e.touches[0].clientY : e.clientY;
        
        const startX = piggyDragState.startX || clientX;
        const deltaX = clientX - startX;
        const deltaY = clientY - startY;
        
        piggyDragState.currentX = deltaX;
        piggyDragState.currentY = deltaY;

        // 計算角度和距離
        const angle = Math.atan2(deltaY, deltaX) * 180 / Math.PI;
        const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

        // 移動錢罌
        piggyBank.style.transform = `translate(${deltaX}px, ${deltaY}px) scale(1.1)`;

        // 更新方向提示
        updateDirectionHints(angle, distance);
    }

    function handleDragEnd(e) {
        if (!piggyDragState.isDragging) return;

        const dragTime = Date.now() - startTime;
        const deltaX = piggyDragState.currentX || 0;
        const deltaY = piggyDragState.currentY || 0;
        const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
        const angle = Math.atan2(deltaY, deltaX) * 180 / Math.PI;

        piggyDragState.isDragging = false;
        piggyBank.classList.remove('dragging');
        piggyBank.style.transform = '';
        
        // 清除所有高亮
        document.querySelectorAll('.direction-hint').forEach(hint => {
            hint.classList.remove('active', 'expense', 'income');
        });

        // 判斷拖曳距離和時間
        if (distance > 80 && dragTime > 100) {
            const directionData = getDirectionFromAngle(angle);
            addPiggyRecordWithCategory(directionData, piggyDragState.pendingAmount);
            piggyDragState.pendingAmount = 0;
        } else if (piggyDragState.pendingAmount > 0) {
            // 拖曳不足，保留金額
            console.log('拖曳距離不足，請再試一次');
        }
    }
}

// 根據角度判斷方向和類別
function getDirectionFromAngle(angle) {
    // 8個方向的配置
    const directions = {
        'top-left': { // -135 到 -90 度 (左上)
            range: [-135, -90],
            type: 'expense',
            category: 'transport',
            name: '交通',
            icon: '🚗'
        },
        'top': { // -112.5 到 -67.5 度 (正上)
            range: [-112.5, -67.5],
            type: 'expense',
            category: 'food',
            name: '餐飲',
            icon: '🍽️'
        },
        'top-right': { // -90 到 -45 度 (右上)
            range: [-67.5, -22.5],
            type: 'expense',
            category: 'shopping',
            name: '購物',
            icon: '🛍️'
        },
        'right': { // -22.5 到 22.5 度 (右)
            range: [-22.5, 22.5],
            type: 'expense',
            category: 'entertainment',
            name: '娛樂',
            icon: '🎬'
        },
        'bottom-right': { // 22.5 到 67.5 度 (右下)
            range: [22.5, 67.5],
            type: 'income',
            category: 'investment',
            name: '投資',
            icon: '📈'
        },
        'bottom': { // 67.5 到 112.5 度 (正下)
            range: [67.5, 112.5],
            type: 'income',
            category: 'other-income',
            name: '收入',
            icon: '💵'
        },
        'bottom-left': { // 112.5 到 157.5 度 (左下)
            range: [112.5, 157.5],
            type: 'income',
            category: 'salary',
            name: '薪水',
            icon: '💰'
        },
        'left': { // 157.5 到 -157.5 度 (左)
            range: [157.5, 180],
            type: 'expense',
            category: 'housing',
            name: '居住',
            icon: '🏠'
        }
    };

    // 特殊處理左側（跨越 180/-180 度）
    if (angle > 157.5 || angle < -157.5) {
        return directions['left'];
    }

    // 找到匹配的方向
    for (const [key, dir] of Object.entries(directions)) {
        if (angle >= dir.range[0] && angle < dir.range[1]) {
            return dir;
        }
    }

    // 預設返回正下（收入）
    return directions['bottom'];
}

// 更新方向提示高亮
function updateDirectionHints(angle, distance) {
    const hints = document.querySelectorAll('.direction-hint');
    
    if (distance < 30) {
        // 距離太短，不顯示提示
        hints.forEach(hint => {
            hint.classList.remove('active', 'expense', 'income');
        });
        return;
    }

    const directionData = getDirectionFromAngle(angle);
    const directionName = getDirectionName(angle);

    hints.forEach(hint => {
        const hintDirection = hint.dataset.direction;
        
        if (hintDirection === directionName) {
            hint.classList.add('active', directionData.type);
        } else {
            hint.classList.remove('active', 'expense', 'income');
        }
    });
}

// 根據角度獲取方向名稱
function getDirectionName(angle) {
    if (angle >= -135 && angle < -90) return 'top-left';
    if (angle >= -112.5 && angle < -67.5) return 'top';
    if (angle >= -67.5 && angle < -22.5) return 'top-right';
    if (angle >= -22.5 && angle < 22.5) return 'right';
    if (angle >= 22.5 && angle < 67.5) return 'bottom-right';
    if (angle >= 67.5 && angle < 112.5) return 'bottom';
    if (angle >= 112.5 && angle < 157.5) return 'bottom-left';
    if (angle >= 157.5 || angle < -157.5) return 'left';
    return 'bottom';
}

function showAmountModal() {
    const modal = document.getElementById('amountModal');
    const input = document.getElementById('piggyAmount');
    modal.style.display = 'flex';
    setTimeout(() => input.focus(), 100);
}

function addPiggyRecord(type, amount) {
    const record = {
        id: Date.now(),
        date: new Date().toISOString().split('T')[0],
        type: type,
        category: type === 'income' ? 'other-income' : 'other-expense',
        currency: 'HKD',
        amount: amount,
        description: '錢罌記帳'
    };

    records.unshift(record);
    saveRecords();
    renderRecords();
    updateStatistics();

    // 播放音效
    if (type === 'income') {
        playCoinIncomeSound();
    } else {
        playCoinExpenseSound();
    }
    
    // 延遲播放成功音效
    setTimeout(() => {
        playSuccessSound();
    }, 300);

    // 顯示成功提示
    showSuccessToast(type, amount);
}

// 根據方向數據添加記錄（包含時間和貨幣）
function addPiggyRecordWithCategory(directionData, amount) {
    const now = new Date();
    const timeString = now.toLocaleTimeString('zh-TW', { 
        hour12: false, 
        hour: '2-digit', 
        minute: '2-digit' 
    });
    
    // 使用用戶選擇的貨幣
    const currency = piggyDragState.currency || 'HKD';
    
    const currencySymbols = {
        'HKD': 'HK$',
        'USD': 'US$',
        'JPY': '¥',
        'TWD': 'NT$'
    };
    
    const record = {
        id: Date.now(),
        date: now.toISOString().split('T')[0],
        type: directionData.type,
        category: directionData.category,
        currency: currency,
        amount: amount,
        description: `錢罌記帳 ${timeString} - ${currencySymbols[currency]} - ${directionData.icon} ${directionData.name}`
    };

    records.unshift(record);
    saveRecords();
    renderRecords();
    updateStatistics();

    // 播放音效
    if (directionData.type === 'income') {
        playCoinIncomeSound();
    } else {
        playCoinExpenseSound();
    }
    
    // 延遲播放成功音效
    setTimeout(() => {
        playSuccessSound();
    }, 300);

    // 顯示成功提示（傳遞貨幣和符號）
    showSuccessToastWithCategory(directionData, amount, timeString, currency, currencySymbols[currency]);
}

function showSuccessToast(type, amount) {
    const toast = document.createElement('div');
    toast.className = 'success-toast';
    toast.innerHTML = `
        ${type === 'income' ? '✅ 收入' : '✅ 支出'} HK$ ${amount.toLocaleString('zh-TW', { minimumFractionDigits: 2 })}
    `;
    toast.style.cssText = `
        position: fixed;
        top: 100px;
        left: 50%;
        transform: translateX(-50%);
        background: ${type === 'income' ? '#4caf50' : '#f44336'};
        color: white;
        padding: 20px 40px;
        border-radius: 15px;
        font-size: 1.3em;
        font-weight: bold;
        z-index: 2000;
        animation: toastSlide 0.5s;
        box-shadow: 0 10px 30px rgba(0,0,0,0.3);
    `;
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'toastSlideOut 0.5s';
        setTimeout(() => toast.remove(), 500);
    }, 2000);
}

function showSuccessToastWithCategory(directionData, amount, timeString, currency, currencySymbol) {
    const toast = document.createElement('div');
    toast.className = 'success-toast';
    
    // 根據貨幣決定小數位數（日元不顯示小數）
    const decimals = currency === 'JPY' ? 0 : 2;
    
    toast.innerHTML = `
        <div style="font-size: 2em; margin-bottom: 5px;">${directionData.icon}</div>
        <div style="font-size: 1.2em;">${directionData.name}</div>
        <div style="font-size: 1.5em; margin-top: 5px;">
            ${directionData.type === 'income' ? '+' : '-'} ${currencySymbol} ${amount.toLocaleString('zh-TW', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
        </div>
        <div style="font-size: 0.9em; opacity: 0.9; margin-top: 5px;">${timeString}</div>
    `;
    toast.style.cssText = `
        position: fixed;
        top: 100px;
        left: 50%;
        transform: translateX(-50%);
        background: ${directionData.type === 'income' ? '#4caf50' : '#f44336'};
        color: white;
        padding: 25px 45px;
        border-radius: 20px;
        font-weight: bold;
        z-index: 2000;
        animation: toastSlide 0.5s;
        box-shadow: 0 10px 40px rgba(0,0,0,0.4);
        text-align: center;
    `;
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'toastSlideOut 0.5s';
        setTimeout(() => toast.remove(), 500);
    }, 2500);
}

// 匯出為 CSV
function exportToCSV() {
    if (records.length === 0) {
        alert('暫無記錄可匯出');
        return;
    }

    const categoryNames = {
        'salary': '💰 薪水',
        'bonus': '🎁 獎金',
        'investment': '📈 投資',
        'other-income': '💵 其他收入',
        'food': '🍽️ 餐飲',
        'transport': '🚗 交通',
        'shopping': '🛍️ 購物',
        'entertainment': '🎬 娛樂',
        'housing': '🏠 居住',
        'health': '🏥 醫療',
        'other-expense': '💸 其他支出'
    };

    const currencySymbols = {
        'HKD': 'HK$',
        'USD': 'US$',
        'JPY': '¥',
        'TWD': 'NT$'
    };

    // 建立 CSV 標題
    const headers = ['日期', '類型', '類別', '貨幣', '金額', '備註'];
    const csvRows = [headers.join(',')];

    // 添加記錄
    records.forEach(record => {
        const row = [
            formatDate(record.date),
            record.type === 'income' ? '收入' : '支出',
            categoryNames[record.category] || record.category,
            currencySymbols[record.currency] || record.currency,
            record.amount,
            record.description || ''
        ];
        csvRows.push(row.join(','));
    });

    // 建立 CSV 內容
    const csvContent = csvRows.join('\n');

    // 添加 UTF-8 BOM 以確保 Excel 正確顯示中文
    const BOM = '\uFEFF';
    const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });

    // 創建下載連結
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    // 生成檔名（使用當前日期）
    const now = new Date();
    const filename = `記帳記錄_${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}.csv`;
    
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// 生成支出平衡表
function generateReport() {
    const period = document.getElementById('reportPeriod').value;
    const { startDate, endDate } = getDateRange(period);
    
    // 篩選期間內的記錄
    const periodRecords = records.filter(record => {
        const recordDate = new Date(record.date);
        return recordDate >= startDate && recordDate <= endDate;
    });

    if (periodRecords.length === 0) {
        document.getElementById('reportContainer').innerHTML = '<p class="report-hint">此期間無記錄</p>';
        return;
    }

    // 計算統計數據
    const stats = calculatePeriodStats(periodRecords);
    
    // 生成HTML報表
    const reportHTML = `
        <div class="report-content" id="reportContent">
            <div class="report-title">
                <h2>支出平衡表</h2>
                <p class="report-date">${formatDate(startDate.toISOString().split('T')[0])} ~ ${formatDate(endDate.toISOString().split('T')[0])}</p>
                <p class="report-time">生成時間：${new Date().toLocaleString('zh-TW')}</p>
            </div>
            
            <div class="report-summary">
                <div class="summary-item income-summary">
                    <div class="summary-label">總收入</div>
                    <div class="summary-amount">HK$ ${stats.totalIncome.toLocaleString('zh-TW', { minimumFractionDigits: 2 })}</div>
                </div>
                <div class="summary-item expense-summary">
                    <div class="summary-label">總支出</div>
                    <div class="summary-amount">HK$ ${stats.totalExpense.toLocaleString('zh-TW', { minimumFractionDigits: 2 })}</div>
                </div>
                <div class="summary-item balance-summary ${stats.balance >= 0 ? 'positive' : 'negative'}">
                    <div class="summary-label">收支平衡</div>
                    <div class="summary-amount">HK$ ${stats.balance.toLocaleString('zh-TW', { minimumFractionDigits: 2 })}</div>
                </div>
            </div>

            <div class="report-section">
                <h3>📈 收入明細</h3>
                <table class="report-table">
                    <thead>
                        <tr>
                            <th>類別</th>
                            <th>金額 (HKD)</th>
                            <th>佔比</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${generateCategoryRows(stats.incomeByCategory, stats.totalIncome)}
                    </tbody>
                </table>
            </div>

            <div class="report-section">
                <h3>💸 支出明細</h3>
                <table class="report-table">
                    <thead>
                        <tr>
                            <th>類別</th>
                            <th>金額 (HKD)</th>
                            <th>佔比</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${generateCategoryRows(stats.expenseByCategory, stats.totalExpense)}
                    </tbody>
                </table>
            </div>
        </div>
    `;
    
    document.getElementById('reportContainer').innerHTML = reportHTML;
}

function getDateRange(period) {
    const now = new Date();
    let startDate, endDate;
    
    if (period === 'week') {
        // 本週（週一到週日）
        const day = now.getDay();
        const diff = day === 0 ? 6 : day - 1; // 調整為週一
        startDate = new Date(now);
        startDate.setDate(now.getDate() - diff);
        startDate.setHours(0, 0, 0, 0);
        endDate = new Date(startDate);
        endDate.setDate(startDate.getDate() + 6);
        endDate.setHours(23, 59, 59, 999);
    } else if (period === 'month') {
        // 本月
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    }
    
    return { startDate, endDate };
}

function calculatePeriodStats(periodRecords) {
    let totalIncome = 0;
    let totalExpense = 0;
    const incomeByCategory = {};
    const expenseByCategory = {};
    
    periodRecords.forEach(record => {
        const amountHKD = convertToHKD(record.amount, record.currency || 'HKD');
        
        if (record.type === 'income') {
            totalIncome += amountHKD;
            incomeByCategory[record.category] = (incomeByCategory[record.category] || 0) + amountHKD;
        } else {
            totalExpense += amountHKD;
            expenseByCategory[record.category] = (expenseByCategory[record.category] || 0) + amountHKD;
        }
    });
    
    return {
        totalIncome,
        totalExpense,
        balance: totalIncome - totalExpense,
        incomeByCategory,
        expenseByCategory
    };
}

function generateCategoryRows(categoryData, total) {
    const categoryNames = {
        'salary': '💰 薪水',
        'bonus': '🎁 獎金',
        'investment': '📈 投資',
        'other-income': '💵 其他收入',
        'food': '🍽️ 餐飲',
        'transport': '🚗 交通',
        'shopping': '🛍️ 購物',
        'entertainment': '🎬 娛樂',
        'housing': '🏠 居住',
        'health': '🏥 醫療',
        'other-expense': '💸 其他支出'
    };
    
    if (Object.keys(categoryData).length === 0) {
        return '<tr><td colspan="3" style="text-align: center;">無記錄</td></tr>';
    }
    
    return Object.entries(categoryData)
        .sort((a, b) => b[1] - a[1])
        .map(([category, amount]) => {
            const percentage = total > 0 ? (amount / total * 100).toFixed(1) : 0;
            return `
                <tr>
                    <td>${categoryNames[category] || category}</td>
                    <td>HK$ ${amount.toLocaleString('zh-TW', { minimumFractionDigits: 2 })}</td>
                    <td>${percentage}%</td>
                </tr>
            `;
        }).join('');
}

// 列印報表為 PDF
function printReport() {
    const reportContent = document.getElementById('reportContent');
    if (!reportContent) {
        alert('請先生成報表');
        return;
    }
    
    window.print();
}

// 備份到 Google Drive（簡化版本 - 下載JSON）
function backupToGoogleDrive() {
    if (records.length === 0) {
        alert('暫無記錄可備份');
        return;
    }

    // 創建完整備份數據
    const backupData = {
        version: '1.0',
        exportDate: new Date().toISOString(),
        records: records,
        exchangeRates: exchangeRates
    };

    // 轉換為JSON
    const jsonContent = JSON.stringify(backupData, null, 2);
    const blob = new Blob([jsonContent], { type: 'application/json' });

    // 創建下載連結
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    // 生成檔名
    const now = new Date();
    const filename = `記帳備份_${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}.json`;
    
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    alert('✅ 備份成功！\n\n檔案已下載，請將 JSON 檔案上傳到您的 Google Drive 或其他雲端儲存。\n\n💡 提示：您也可以使用此檔案還原數據。');
}

// 還原備份
function restoreBackup() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    
    input.onchange = function(e) {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = function(event) {
            try {
                const backupData = JSON.parse(event.target.result);
                
                if (!backupData.records || !Array.isArray(backupData.records)) {
                    throw new Error('無效的備份檔案格式');
                }

                // 確認還原
                const confirm = window.confirm(
                    `找到 ${backupData.records.length} 筆記錄\n` +
                    `備份日期：${new Date(backupData.exportDate).toLocaleString('zh-TW')}\n\n` +
                    `是否要還原？這將覆蓋現有數據。`
                );

                if (confirm) {
                    records = backupData.records;
                    if (backupData.exchangeRates) {
                        exchangeRates = backupData.exchangeRates;
                        localStorage.setItem('exchangeRates', JSON.stringify(exchangeRates));
                    }
                    saveRecords();
                    renderRecords();
                    updateStatistics();
                    alert('✅ 還原成功！');
                }
            } catch (error) {
                alert('❌ 還原失敗：' + error.message);
            }
        };
        reader.readAsText(file);
    };
    
    input.click();
}

// ============================================
// 圖表功能 - Chart.js 整合
// ============================================

let statsChart = null; // 全局圖表實例
let currentChartType = 'doughnut'; // 當前圖表類型

// 初始化圖表
function initChart() {
    const ctx = document.getElementById('statsChart');
    if (!ctx) return;
    
    // 如果已存在圖表，先銷毀
    if (statsChart) {
        statsChart.destroy();
    }
    
    // 計算收支數據
    const { totalIncome, totalExpense } = calculateTotals();
    
    // 甜甜圈圖配置
    if (currentChartType === 'doughnut') {
        statsChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['收入', '支出'],
                datasets: [{
                    data: [totalIncome, totalExpense],
                    backgroundColor: [
                        'rgba(76, 175, 80, 0.8)',  // 綠色 - 收入
                        'rgba(244, 67, 54, 0.8)'   // 紅色 - 支出
                    ],
                    borderColor: [
                        'rgba(76, 175, 80, 1)',
                        'rgba(244, 67, 54, 1)'
                    ],
                    borderWidth: 2,
                    hoverOffset: 15
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        display: false // 使用自訂圖例
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const label = context.label || '';
                                const value = context.parsed || 0;
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                                return `${label}: HK$ ${value.toLocaleString('zh-TW', { minimumFractionDigits: 2 })} (${percentage}%)`;
                            }
                        },
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                        titleFont: { size: 14, weight: 'bold' },
                        bodyFont: { size: 13 },
                        padding: 12,
                        cornerRadius: 8
                    }
                },
                animation: {
                    animateRotate: true,
                    animateScale: true,
                    duration: 1000,
                    easing: 'easeOutQuart'
                },
                cutout: '60%' // 甜甜圈中空比例
            }
        });
    } 
    // 條形圖配置
    else if (currentChartType === 'bar') {
        statsChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: ['收入', '支出'],
                datasets: [{
                    label: '金額（港幣）',
                    data: [totalIncome, totalExpense],
                    backgroundColor: [
                        'rgba(76, 175, 80, 0.8)',  // 綠色 - 收入
                        'rgba(244, 67, 54, 0.8)'   // 紅色 - 支出
                    ],
                    borderColor: [
                        'rgba(76, 175, 80, 1)',
                        'rgba(244, 67, 54, 1)'
                    ],
                    borderWidth: 2,
                    borderRadius: 10,
                    barThickness: 80
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                indexAxis: 'y', // 橫向條形圖
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const value = context.parsed.x || 0;
                                return `金額: HK$ ${value.toLocaleString('zh-TW', { minimumFractionDigits: 2 })}`;
                            }
                        },
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                        titleFont: { size: 14, weight: 'bold' },
                        bodyFont: { size: 13 },
                        padding: 12,
                        cornerRadius: 8
                    }
                },
                scales: {
                    x: {
                        beginAtZero: true,
                        ticks: {
                            callback: function(value) {
                                return 'HK$ ' + value.toLocaleString('zh-TW');
                            },
                            font: {
                                size: 12
                            }
                        },
                        grid: {
                            color: 'rgba(0, 0, 0, 0.05)'
                        }
                    },
                    y: {
                        ticks: {
                            font: {
                                size: 14,
                                weight: 'bold'
                            }
                        },
                        grid: {
                            display: false
                        }
                    }
                },
                animation: {
                    duration: 1000,
                    easing: 'easeOutQuart'
                }
            }
        });
    }
    
    // 更新圖例
    updateChartLegend(totalIncome, totalExpense);
}

// 計算總收入和總支出（換算為港幣）
function calculateTotals() {
    let totalIncome = 0;
    let totalExpense = 0;
    
    records.forEach(record => {
        const amountInHKD = convertToHKD(record.amount, record.currency || 'HKD');
        
        if (record.type === 'income') {
            totalIncome += amountInHKD;
        } else {
            totalExpense += amountInHKD;
        }
    });
    
    return { totalIncome, totalExpense };
}

// 更新圖例顯示
function updateChartLegend(totalIncome, totalExpense) {
    const legendContainer = document.getElementById('chartLegend');
    if (!legendContainer) return;
    
    const total = totalIncome + totalExpense;
    const incomePercent = total > 0 ? ((totalIncome / total) * 100).toFixed(1) : 0;
    const expensePercent = total > 0 ? ((totalExpense / total) * 100).toFixed(1) : 0;
    
    legendContainer.innerHTML = `
        <div class="legend-item income">
            <div class="legend-color" style="background: rgba(76, 175, 80, 0.8);"></div>
            <span class="legend-label">收入:</span>
            <span class="legend-value">HK$ ${totalIncome.toLocaleString('zh-TW', { minimumFractionDigits: 2 })}</span>
            <span style="color: #666; margin-left: 5px;">(${incomePercent}%)</span>
        </div>
        <div class="legend-item expense">
            <div class="legend-color" style="background: rgba(244, 67, 54, 0.8);"></div>
            <span class="legend-label">支出:</span>
            <span class="legend-value">HK$ ${totalExpense.toLocaleString('zh-TW', { minimumFractionDigits: 2 })}</span>
            <span style="color: #666; margin-left: 5px;">(${expensePercent}%)</span>
        </div>
    `;
}

// 切換圖表類型
function switchChart(type) {
    currentChartType = type;
    
    // 更新按鈕狀態
    const doughnutBtn = document.getElementById('doughnutBtn');
    const barBtn = document.getElementById('barBtn');
    
    if (type === 'doughnut') {
        doughnutBtn.classList.add('active');
        barBtn.classList.remove('active');
    } else {
        barBtn.classList.add('active');
        doughnutBtn.classList.remove('active');
    }
    
    // 重新初始化圖表
    initChart();
    
    // 播放成功音效（如果啟用）
    if (soundEnabled) {
        playSuccessSound();
    }
}

// ============================================
// 底部導航與頁面切換功能
// ============================================

// 切換頁面
function switchPage(pageName) {
    // 如果在錢罌模式，先自動切換回表單模式
    const piggyMode = document.getElementById('piggyMode');
    if (piggyMode && piggyMode.style.display === 'flex') {
        switchMode('form');
    }
    
    // 隱藏所有頁面
    const pages = document.querySelectorAll('.page');
    pages.forEach(page => page.classList.remove('active'));
    
    // 顯示目標頁面
    const targetPage = document.getElementById(`page-${pageName}`);
    if (targetPage) {
        targetPage.classList.add('active');
    }
    
    // 更新底部導航按鈕狀態
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        if (item.dataset.page === pageName) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });
    
    // 如果切換到統計頁面，刷新圖表
    if (pageName === 'stats') {
        setTimeout(() => {
            initChart();
        }, 100);
    }
    
    // 播放音效
    if (soundEnabled) {
        playSuccessSound();
    }
}

// ============================================
// 快捷金額輸入功能
// ============================================

// 設置快捷金額
function setQuickAmount(amount) {
    const amountInput = document.getElementById('amount');
    if (amountInput) {
        amountInput.value = amount;
        amountInput.focus();
        
        // 添加視覺反饋
        amountInput.style.background = '#e8f5e9';
        setTimeout(() => {
            amountInput.style.background = '';
        }, 300);
        
        // 播放音效
        if (soundEnabled) {
            playSuccessSound();
        }
    }
}

// ============================================
// 卡片式記錄渲染（重寫 renderRecords）
// ============================================

// 取得分類的 emoji 圖標
function getCategoryEmoji(category) {
    const emojiMap = {
        '餐飲': '🍽️',
        '交通': '🚗',
        '購物': '🛍️',
        '娛樂': '🎬',
        '居住': '🏠',
        '醫療': '🏥',
        '其他支出': '💸',
        '薪水': '💰',
        '獎金': '🎁',
        '投資': '📈',
        '其他收入': '💵'
    };
    return emojiMap[category] || '💰';
}

// 格式化貨幣顯示
function formatCurrency(amount, currency) {
    const symbols = {
        'HKD': 'HK$',
        'USD': 'US$',
        'JPY': '¥',
        'TWD': 'NT$'
    };
    const symbol = symbols[currency] || currency;
    const decimals = currency === 'JPY' ? 0 : 2;
    return `${symbol} ${amount.toLocaleString('zh-TW', { 
        minimumFractionDigits: decimals, 
        maximumFractionDigits: decimals 
    })}`;
}

// ============================================
// 左滑刪除功能
// ============================================

let swipeState = {
    startX: 0,
    startY: 0,
    currentX: 0,
    currentY: 0,
    isSwiping: false,
    swipedItem: null
};

function initSwipeDelete() {
    const containers = document.querySelectorAll('.swipe-container');
    
    containers.forEach(container => {
        const swipeItem = container.querySelector('.swipe-item');
        
        // 觸控開始
        swipeItem.addEventListener('touchstart', handleSwipeStart, { passive: true });
        swipeItem.addEventListener('mousedown', handleSwipeStart);
        
        // 觸控移動
        document.addEventListener('touchmove', handleSwipeMove, { passive: false });
        document.addEventListener('mousemove', handleSwipeMove);
        
        // 觸控結束
        document.addEventListener('touchend', handleSwipeEnd);
        document.addEventListener('mouseup', handleSwipeEnd);
    });
}

function handleSwipeStart(e) {
    const touch = e.touches ? e.touches[0] : e;
    swipeState.startX = touch.clientX;
    swipeState.startY = touch.clientY;
    swipeState.isSwiping = false;
    swipeState.swipedItem = e.currentTarget;
}

function handleSwipeMove(e) {
    if (!swipeState.swipedItem) return;
    
    const touch = e.touches ? e.touches[0] : e;
    swipeState.currentX = touch.clientX;
    swipeState.currentY = touch.clientY;
    
    const deltaX = swipeState.currentX - swipeState.startX;
    const deltaY = Math.abs(swipeState.currentY - swipeState.startY);
    
    // 判斷是否為橫向滑動
    if (Math.abs(deltaX) > 10 && deltaY < 30) {
        swipeState.isSwiping = true;
        e.preventDefault();
        
        // 只允許左滑
        if (deltaX < 0) {
            const translateX = Math.max(deltaX, -100);
            swipeState.swipedItem.style.transform = `translateX(${translateX}px)`;
        }
    }
}

function handleSwipeEnd(e) {
    if (!swipeState.swipedItem || !swipeState.isSwiping) {
        swipeState.swipedItem = null;
        return;
    }
    
    const deltaX = swipeState.currentX - swipeState.startX;
    
    // 如果滑動超過 50px，顯示刪除按鈕
    if (deltaX < -50) {
        swipeState.swipedItem.style.transform = 'translateX(-80px)';
        swipeState.swipedItem.classList.add('swiped');
        
        // 播放震動反饋（如果支援）
        if ('vibrate' in navigator) {
            navigator.vibrate(50);
        }
    } else {
        // 回彈
        swipeState.swipedItem.style.transform = '';
        swipeState.swipedItem.classList.remove('swiped');
    }
    
    swipeState.swipedItem = null;
    swipeState.isSwiping = false;
}

// 點擊其他地方關閉已打開的滑動項
document.addEventListener('click', (e) => {
    if (!e.target.closest('.swipe-container')) {
        const swipedItems = document.querySelectorAll('.swipe-item.swiped');
        swipedItems.forEach(item => {
            item.style.transform = '';
            item.classList.remove('swiped');
        });
    }
});

// ============================================
// 字體大小設定功能
// ============================================

// 載入儲存的字體大小
let currentFontSize = localStorage.getItem('pageFontSize') || 'md';

// 切換字體大小（應用到整個頁面）
function changeFontSize(size) {
    currentFontSize = size;
    
    // 儲存設定
    localStorage.setItem('pageFontSize', size);
    
    // 移除所有字體大小類別
    document.body.classList.remove('font-sm', 'font-md', 'font-lg');
    document.body.classList.add(`font-${size}`);
    
    // 更新按鈕狀態
    document.querySelectorAll('.font-size-btn').forEach(btn => {
        if (btn.dataset.size === size) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
    
    // 播放音效反饋
    if (soundEnabled) {
        playSuccessSound();
    }
    
    // 顯示提示
    showFontSizeToast(size);
}

// 顯示字體大小更改提示
function showFontSizeToast(size) {
    const sizeNames = {
        'sm': '小',
        'md': '中',
        'lg': '大'
    };
    
    const toast = document.createElement('div');
    toast.className = 'font-size-toast';
    toast.textContent = `✓ 字體大小已設定為：${sizeNames[size]}`;
    toast.style.cssText = `
        position: fixed;
        top: 100px;
        left: 50%;
        transform: translateX(-50%);
        background: #667eea;
        color: white;
        padding: 15px 30px;
        border-radius: 25px;
        font-weight: bold;
        z-index: 2000;
        animation: toastSlide 0.5s;
        box-shadow: 0 5px 20px rgba(102, 126, 234, 0.4);
    `;
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'toastSlideOut 0.5s';
        setTimeout(() => toast.remove(), 500);
    }, 2000);
}

// 初始化字體大小
function initFontSize() {
    // 應用到整個頁面
    document.body.classList.add(`font-${currentFontSize}`);
    
    // 更新按鈕狀態
    document.querySelectorAll('.font-size-btn').forEach(btn => {
        if (btn.dataset.size === currentFontSize) {
            btn.classList.add('active');
        }
    });
}

// 顯示匯率資訊
function displayExchangeRates() {
    // 更新時間
    const updateTimeElem = document.getElementById('ratesUpdateTime');
    if (updateTimeElem && exchangeRates.lastUpdate) {
        const updateDate = new Date(exchangeRates.lastUpdate);
        updateTimeElem.textContent = updateDate.toLocaleString('zh-TW', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    }
    
    // 更新匯率
    const currencies = ['USD', 'JPY', 'TWD'];
    currencies.forEach(currency => {
        const elem = document.getElementById(`rate-${currency}`);
        if (elem && exchangeRates.rates[currency]) {
            const rate = exchangeRates.rates[currency];
            elem.textContent = rate.toFixed(4);
        }
    });
}

// 手動刷新匯率
async function refreshExchangeRates() {
    const btn = event.target;
    const originalText = btn.textContent;
    
    try {
        btn.textContent = '🔄 更新中...';
        btn.disabled = true;
        
        // 強制重新載入匯率
        localStorage.removeItem('exchangeRates');
        await loadExchangeRates();
        displayExchangeRates();
        
        // 顯示成功提示
        const toast = document.createElement('div');
        toast.className = 'success-toast';
        toast.textContent = '✓ 匯率已更新';
        toast.style.cssText = `
            position: fixed;
            top: 100px;
            left: 50%;
            transform: translateX(-50%);
            background: #4caf50;
            color: white;
            padding: 15px 30px;
            border-radius: 25px;
            font-weight: bold;
            z-index: 2000;
            animation: toastSlide 0.5s;
            box-shadow: 0 5px 20px rgba(76, 175, 80, 0.4);
        `;
        
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.style.animation = 'toastSlideOut 0.5s';
            setTimeout(() => toast.remove(), 500);
        }, 2000);
        
        if (soundEnabled) {
            playSuccessSound();
        }
    } catch (error) {
        alert('更新匯率失敗，請稍後再試');
        console.error('更新匯率錯誤:', error);
    } finally {
        btn.textContent = originalText;
        btn.disabled = false;
    }
}

