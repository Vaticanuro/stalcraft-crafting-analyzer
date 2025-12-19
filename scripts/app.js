// scripts/app.js - ПОЛНОСТЬЮ ПЕРЕПИСАННЫЙ
// Соответствует реальной структуре данных Stalcraft Database

import './config.js';

class CraftingAnalyzer {
  constructor() {
    this.data = {
      items: new Map(),           // Кэш загруженных предметов: itemId -> данные
      listing: [],                // Данные из listing.json
      recipes: {
        hideout: [],              // Рецепты крафта в убежище
        barter: []                // Рецепты бартера
      }
    };
    
    this.currentItem = null;      // Текущий выбранный предмет
    this.initialized = false;     // Флаг инициализации
    this.searchResults = [];      // Результаты поиска
    
    this.init();
  }
  
  async init() {
    APP_CONFIG.log('🚀 Инициализация Stalcraft Crafting Analyzer...');
    
    try {
      // 1. Проверяем подключение
      APP_CONFIG.log('📡 Проверка подключения к GitHub...');
      const testResult = await APP_CONFIG.testConnection();
      APP_CONFIG.log('Результат подключения:', testResult);
      
      if (!testResult.success) {
        throw new Error(`Не удалось подключиться: ${testResult.error || `HTTP ${testResult.status}`}`);
      }
      
      // 2. Загружаем listing.json
      await this.loadListing();
      
      // 3. Загружаем рецепты
      await this.loadRecipes();
      
      // 4. Инициализируем UI
      this.initUI();
      
      // 5. Показываем стартовый экран
      this.showWelcomeScreen();
      
      APP_CONFIG.log('✅ Приложение успешно инициализировано!');
      this.initialized = true;
      
      // Обновляем статус в UI
      this.updateStatus(`✅ Загружено: ${this.data.listing.length} предметов, ${this.getTotalRecipes()} рецептов`);
      
    } catch (error) {
      APP_CONFIG.error('❌ Ошибка инициализации:', error);
      this.showError(`Не удалось загрузить данные: ${error.message}`);
    }
  }
  
  async loadListing() {
    APP_CONFIG.log('📥 Загрузка listing.json...');
    
    const url = APP_CONFIG.getListingUrl();
    APP_CONFIG.log('URL:', url);
    
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`Ошибка загрузки listing.json: ${response.status} ${response.statusText}`);
    }
    
    this.data.listing = await response.json();
    APP_CONFIG.log(`✅ Загружено элементов: ${this.data.listing.length}`);
    
    // Ограничиваем количество для разработки
    if (APP_CONFIG.dev.maxItems && APP_CONFIG.dev.maxItems > 0) {
      this.data.listing = this.data.listing.slice(0, APP_CONFIG.dev.maxItems);
      APP_CONFIG.log(`🔧 Режим разработки: ограничено ${APP_CONFIG.dev.maxItems} предметами`);
    }
    
    // Добавляем ID к каждому элементу для удобства
    this.data.listing.forEach(item => {
      item.id = APP_CONFIG.extractItemIdFromDataPath(item.data);
    });
    
    // Показываем примеры для отладки
    if (this.data.listing.length > 0) {
      const examples = this.data.listing.slice(0, 3).map(item => ({
        id: item.id,
        name: item.name?.lines?.ru || 'Без названия'
      }));
      APP_CONFIG.log('Примеры предметов:', examples);
    }
  }
  
  async loadRecipes() {
    APP_CONFIG.log('📋 Загрузка рецептов...');
    
    try {
      // Загружаем hideout_recipes.json
      const hideoutUrl = APP_CONFIG.getRecipesUrl('hideout');
      const hideoutResponse = await fetch(hideoutUrl);
      
      if (hideoutResponse.ok) {
        const hideoutData = await hideoutResponse.json();
        this.data.recipes.hideout = hideoutData.recipes || [];
        APP_CONFIG.log(`✅ Рецептов крафта: ${this.data.recipes.hideout.length}`);
      } else {
        APP_CONFIG.warn(`⚠️ Не удалось загрузить hideout_recipes.json: ${hideoutResponse.status}`);
      }
      
      // Загружаем barter_recipes.json
      const barterUrl = APP_CONFIG.getRecipesUrl('barter');
      const barterResponse = await fetch(barterUrl);
      
      if (barterResponse.ok) {
        this.data.recipes.barter = await barterResponse.json();
        APP_CONFIG.log(`✅ Рецептов бартера: ${this.data.recipes.barter.length}`);
      } else {
        APP_CONFIG.warn(`⚠️ Не удалось загрузить barter_recipes.json: ${barterResponse.status}`);
      }
      
    } catch (error) {
      APP_CONFIG.warn('⚠️ Ошибка загрузки рецептов:', error);
      // Продолжаем без рецептов - это не критично для старта
    }
  }
  
  getTotalRecipes() {
    return this.data.recipes.hideout.length + this.data.recipes.barter.length;
  }
  
  initUI() {
    APP_CONFIG.log('🎨 Инициализация UI элементов...');
    
    // Поиск
    const searchInput = document.getElementById('itemSearch');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => this.handleSearch(e.target.value));
      searchInput.addEventListener('focus', () => {
        if (this.searchResults.length > 0) {
          this.showSearchResults(this.searchResults);
        }
      });
      
      // Скрываем результаты при клике вне области поиска
      document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-container')) {
          this.hideSearchResults();
        }
      });
      
      APP_CONFIG.log('✅ Поиск инициализирован');
    }
    
    // Кнопки
    const analyzeBtn = document.getElementById('analyzeBtn');
    if (analyzeBtn) {
      analyzeBtn.addEventListener('click', () => this.analyzeCurrentItem());
      analyzeBtn.disabled = true;
    }
    
    const clearBtn = document.getElementById('clearBtn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => this.clearAnalysis());
    }
    
    // Обновляем счетчики
    this.updateCounters();
  }
  
  updateCounters() {
    // Обновляем счетчики предметов и рецептов в шапке
    const itemCountEl = document.querySelector('.item-count');
    const recipeCountEl = document.querySelector('.recipe-count');
    
    if (itemCountEl) {
      itemCountEl.textContent = `Предметов: ${this.data.listing.length}`;
    }
    
    if (recipeCountEl) {
      recipeCountEl.textContent = `Рецептов: ${this.getTotalRecipes()}`;
    }
  }
  
  updateStatus(message) {
    const statusEl = document.querySelector('.status-loaded');
    if (statusEl) {
      statusEl.textContent = message;
      statusEl.style.display = 'block';
    }
  }
  
  handleSearch(query) {
    if (!query || query.trim().length < 2) {
      this.hideSearchResults();
      this.searchResults = [];
      return;
    }
    
    const results = this.searchItems(query.trim());
    this.searchResults = results;
    this.showSearchResults(results);
  }
  
  // ✅ ИСПРАВЛЕННЫЙ ПОИСК: работает с реальной структурой данных
  searchItems(query) {
    const lowerQuery = query.toLowerCase();
    
    return this.data.listing.filter(item => {
      // Ищем по русскому названию
      const ruName = item.name?.lines?.ru || '';
      const nameMatch = ruName.toLowerCase().includes(lowerQuery);
      
      // Ищем по ID (который мы добавили в loadListing)
      const idMatch = item.id && item.id.toLowerCase().includes(lowerQuery);
      
      // Ищем по английскому названию (опционально)
      const enName = item.name?.lines?.en || '';
      const enMatch = enName.toLowerCase().includes(lowerQuery);
      
      return nameMatch || idMatch || enMatch;
    }).slice(0, 15); // Ограничиваем 15 результатами
  }
  
  showSearchResults(results) {
    const container = document.getElementById('searchResults');
    if (!container) return;
    
    if (results.length === 0) {
      container.innerHTML = '<div class="no-results">Ничего не найдено</div>';
      container.style.display = 'block';
      return;
    }
    
    container.innerHTML = results.map(item => {
      const ruName = item.name?.lines?.ru || 'Без названия';
      const itemId = item.id || '???';
      const iconUrl = APP_CONFIG.getIconUrl(item.icon);
      const rankColor = this.getColorForRank(item.color);
      
      return `
        <div class="search-result-item" data-id="${itemId}">
          <div class="item-preview">
            <div class="item-color-indicator" style="background-color: ${rankColor}"></div>
            ${iconUrl ? `<img src="${iconUrl}" class="item-icon-small" alt="${ruName}" style="width: 24px; height: 24px; border-radius: 4px;">` : '<div class="item-icon"></div>'}
            <div class="item-info">
              <div class="item-name">${this.escapeHtml(ruName)}</div>
              <div class="item-id">ID: ${itemId} • ${this.getRankName(item.color)}</div>
            </div>
          </div>
        </div>
      `;
    }).join('');
    
    container.style.display = 'block';
    
    // Добавляем обработчики кликов
    container.querySelectorAll('.search-result-item').forEach(el => {
      el.addEventListener('click', (e) => {
        const itemId = e.currentTarget.dataset.id;
        // Находим полный объект предмета
        const item = results.find(r => r.id === itemId);
        if (item) {
          this.selectItem(item);
        }
        container.style.display = 'none';
        
        // Очищаем поле поиска
        const searchInput = document.getElementById('itemSearch');
        if (searchInput) searchInput.value = '';
      });
    });
  }
  
  hideSearchResults() {
    const container = document.getElementById('searchResults');
    if (container) {
      container.style.display = 'none';
    }
  }
  
  // ✅ ИСПРАВЛЕННЫЙ: принимает полный объект из listing
  async selectItem(listingItem) {
    if (!listingItem || !listingItem.id) {
      this.showError('Ошибка: неверный объект предмета');
      return;
    }
    
    APP_CONFIG.log(`🔍 Выбран предмет: ${listingItem.id} - ${listingItem.name?.lines?.ru || 'Без названия'}`);
    
    try {
      // Показываем индикатор загрузки
      this.showLoading(true, `Загрузка "${listingItem.name?.lines?.ru || listingItem.id}"...`);
      
      // Загружаем полные данные предмета
      const itemData = await this.loadItemData(listingItem);
      
      if (!itemData) {
        throw new Error('Данные предмета не найдены или повреждены');
      }
      
      this.currentItem = itemData;
      
      // Обновляем UI с информацией о предмете
      this.updateSelectedItemUI();
      
      // Активируем кнопку анализа
      const analyzeBtn = document.getElementById('analyzeBtn');
      if (analyzeBtn) {
        analyzeBtn.disabled = false;
        const itemName = itemData.name?.lines?.ru || itemData.id;
        analyzeBtn.innerHTML = `<span>Анализировать:</span> <strong>${this.escapeHtml(itemName)}</strong>`;
      }
      
      // Добавляем в историю (упрощенно)
      this.addToHistory(itemData);
      
      APP_CONFIG.log(`✅ Предмет "${itemData.name?.lines?.ru}" успешно загружен и выбран`);
      
    } catch (error) {
      APP_CONFIG.error(`❌ Ошибка загрузки предмета ${listingItem.id}:`, error);
      this.showError(`Не удалось загрузить предмет "${listingItem.name?.lines?.ru || listingItem.id}": ${error.message}`);
    } finally {
      this.showLoading(false);
    }
  }
  
  // ✅ ИСПРАВЛЕННЫЙ: загружает данные по полному пути из listingItem.data
  async loadItemData(listingItem) {
    if (!listingItem || !listingItem.data) {
      APP_CONFIG.warn(`⚠️ У предмета нет поля data:`, listingItem);
      return null;
    }
    
    // Проверяем кэш
    const itemId = listingItem.id;
    if (this.data.items.has(itemId)) {
      APP_CONFIG.log(`📦 Загружаем из кэша: ${itemId}`);
      return this.data.items.get(itemId);
    }
    
    // Загружаем с сервера
    const url = APP_CONFIG.getItemUrlFromDataPath(listingItem.data);
    APP_CONFIG.log(`🌐 Загрузка предмета ${itemId}: ${url}`);
    
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const itemData = await response.json();
    
    // Добавляем ID и иконку из listing (в файле предмета их может не быть)
    itemData.id = itemId;
    itemData.icon = listingItem.icon;
    itemData.color = listingItem.color;
    
    // Сохраняем в кэш
    this.data.items.set(itemId, itemData);
    
    return itemData;
  }
  
  updateSelectedItemUI() {
    if (!this.currentItem) return;
    
    const container = document.getElementById('selectedItemInfo');
    if (!container) return;
    
    const item = this.currentItem;
    const ruName = item.name?.lines?.ru || 'Без названия';
    const iconUrl = APP_CONFIG.getIconUrl(item.icon);
    
    // Извлекаем информацию из infoBlocks
    let weight = 'Не указан';
    let price = 'Не указана';
    let category = 'Не указана';
    
    if (item.infoBlocks) {
      // Ищем вес
      const weightBlock = item.infoBlocks.find(block => 
        block.elements?.some(e => e.key?.key === 'core.tooltip.info.weight')
      );
      if (weightBlock) {
        const weightElement = weightBlock.elements.find(e => e.key?.key === 'core.tooltip.info.weight');
        weight = weightElement?.formatted?.value?.ru || weightElement?.value || 'Не указан';
      }
      
      // Ищем цену
      const priceBlock = item.infoBlocks.find(block => 
        block.elements?.some(e => e.key?.key === 'core.tooltip.info.base_price')
      );
      if (priceBlock) {
        const priceElement = priceBlock.elements.find(e => e.key?.key === 'core.tooltip.info.base_price');
        price = priceElement?.value?.lines?.ru || 'Не указана';
      }
      
      // Ищем класс/категорию
      const categoryBlock = item.infoBlocks.find(block => 
        block.elements?.some(e => e.key?.key === 'core.tooltip.info.category')
      );
      if (categoryBlock) {
        const categoryElement = categoryBlock.elements.find(e => e.key?.key === 'core.tooltip.info.category');
        category = categoryElement?.value?.lines?.ru || 'Не указана';
      }
    }
    
    container.innerHTML = `
      <div class="selected-item-header">
        <h3>${this.escapeHtml(ruName)}</h3>
        <span class="item-rank" style="background-color: ${this.getColorForRank(item.color)}">
          ${this.getRankName(item.color)}
        </span>
      </div>
      <div class="selected-item-details">
        ${iconUrl ? `<img src="${iconUrl}" alt="${ruName}" style="float: left; margin-right: 15px; margin-bottom: 10px; width: 64px; height: 64px; border-radius: 8px;">` : ''}
        <p><strong>ID:</strong> ${item.id}</p>
        <p><strong>Категория:</strong> ${category}</p>
        <p><strong>Вес:</strong> ${weight}</p>
        <p><strong>Цена:</strong> ${price}</p>
        <div style="clear: both;"></div>
      </div>
    `;
  }
  
  analyzeCurrentItem() {
    if (!this.currentItem) {
      this.showError('Сначала выберите предмет для анализа');
      return;
    }
    
    APP_CONFIG.log(`🔧 Анализ предмета: ${this.currentItem.id}`);
    
    // Временная заглушка - показываем информацию о рецептах с этим предметом
    const hideoutRecipes = this.findRecipesWithItem(this.currentItem.id);
    const barterRecipes = this.findBarterRecipesWithItem(this.currentItem.id);
    
    let message = `<strong>${this.currentItem.name?.lines?.ru || this.currentItem.id}</strong><br><br>`;
    
    if (hideoutRecipes.length > 0) {
      message += `<strong>Рецепты крафта (${hideoutRecipes.length}):</strong><br>`;
      hideoutRecipes.slice(0, 3).forEach(recipe => {
        const resultName = this.getItemNameById(recipe.result[0]?.item) || recipe.result[0]?.item;
        message += `→ ${resultName} (крафт)<br>`;
      });
      if (hideoutRecipes.length > 3) message += `... и ещё ${hideoutRecipes.length - 3}<br>`;
    } else {
      message += 'Не используется в крафте убежища<br>';
    }
    
    if (barterRecipes.length > 0) {
      message += `<br><strong>Рецепты бартера (${barterRecipes.length}):</strong><br>`;
      barterRecipes.slice(0, 3).forEach(recipe => {
        const resultName = this.getItemNameById(recipe.result[0]?.item) || recipe.result[0]?.item;
        message += `→ ${resultName} (бартер)<br>`;
      });
      if (barterRecipes.length > 3) message += `... и ещё ${barterRecipes.length - 3}<br>`;
    } else {
      message += 'Не используется в бартере<br>';
    }
    
    message += '<br><em>Полный анализ цепочек будет реализован в следующем обновлении</em>';
    
    this.showMessage('Анализ предмета', message);
  }
  
  findRecipesWithItem(itemId) {
    return this.data.recipes.hideout.filter(recipe => 
      recipe.ingredients?.some(ing => ing.item === itemId) ||
      recipe.result?.some(res => res.item === itemId)
    );
  }
  
  findBarterRecipesWithItem(itemId) {
    return this.data.recipes.barter.filter(recipe => 
      recipe.ingredients?.some(ing => ing.item === itemId) ||
      recipe.result?.some(res => res.item === itemId)
    );
  }
  
  getItemNameById(itemId) {
    const listingItem = this.data.listing.find(item => item.id === itemId);
    return listingItem?.name?.lines?.ru || itemId;
  }
  
  clearAnalysis() {
    this.currentItem = null;
    
    // Сбрасываем UI
    const container = document.getElementById('selectedItemInfo');
    if (container) {
      container.innerHTML = '<p style="text-align: center; color: var(--text-muted); padding: 20px;">Выберите предмет для анализа</p>';
    }
    
    const analyzeBtn = document.getElementById('analyzeBtn');
    if (analyzeBtn) {
      analyzeBtn.disabled = true;
      analyzeBtn.textContent = 'Анализировать цепочку';
    }
    
    const searchInput = document.getElementById('itemSearch');
    if (searchInput) {
      searchInput.value = '';
    }
    
    this.hideSearchResults();
    APP_CONFIG.log('🧹 Анализ очищен');
  }
  
  showWelcomeScreen() {
    const grid = document.getElementById('itemsGrid');
    if (!grid) return;
    
    grid.innerHTML = `
      <div class="welcome-screen">
        <h2>Stalcraft Crafting Analyzer</h2>
        <p class="subtitle">Анализатор цепочек крафта</p>
        
        <div class="welcome-stats">
          <div class="stat">
            <span class="stat-number">${this.data.listing.length}</span>
            <span class="stat-label">предметов</span>
          </div>
          <div class="stat">
            <span class="stat-number">${this.getTotalRecipes()}</span>
            <span class="stat-label">рецептов</span>
          </div>
          <div class="stat">
            <span class="stat-number">${APP_CONFIG.mode.toUpperCase()}</span>
            <span class="stat-label">режим</span>
          </div>
        </div>
        
        <div class="welcome-instructions">
          <h3>Как начать:</h3>
          <ol>
            <li>Введите название или ID предмета в поле поиска слева</li>
            <li>Выберите предмет из выпадающего списка</li>
            <li>Нажмите "Анализировать цепочку" для просмотра рецептов</li>
            <li>Используйте тестовые предметы ниже для быстрого старта</li>
          </ol>
        </div>
        
        <div class="test-items">
          <h3>Тестовые предметы:</h3>
          <div class="test-items-list">
            ${APP_CONFIG.dev.testItems.map(id => {
              const item = this.data.listing.find(i => i.id === id);
              if (!item) return '';
              const name = item.name?.lines?.ru || id;
              return `<button class="test-item-btn" data-id="${id}">${this.escapeHtml(name)} (${id})</button>`;
            }).join('')}
          </div>
        </div>
        
        <div style="margin-top: 30px; padding: 15px; background: var(--bg-tertiary); border-radius: var(--border-radius);">
          <h4>📊 Статистика загрузки</h4>
          <p>• Предметов в базе: ${this.data.listing.length}</p>
          <p>• Рецептов крафта: ${this.data.recipes.hideout.length}</p>
          <p>• Рецептов бартера: ${this.data.recipes.barter.length}</p>
          <p>• Источник данных: GitHub (EXBO-Studio/stalcraft-database)</p>
        </div>
      </div>
    `;
    
    // Добавляем обработчики для тестовых предметов
    grid.querySelectorAll('.test-item-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const itemId = e.target.dataset.id;
        const item = this.data.listing.find(i => i.id === itemId);
        if (item) {
          this.selectItem(item);
        } else {
          this.showError(`Предмет ${itemId} не найден в загруженных данных`);
        }
      });
    });
  }
  
  addToHistory(item) {
    // Упрощенная реализация истории
    const historyList = document.querySelector('.history-list');
    if (!historyList) return;
    
    // Ограничиваем историю 10 элементами
    const existingItems = historyList.querySelectorAll('.history-item');
    if (existingItems.length >= 10) {
      historyList.removeChild(existingItems[existingItems.length - 1]);
    }
    
    const historyItem = document.createElement('div');
    historyItem.className = 'history-item';
    historyItem.innerHTML = `
      <strong>${this.escapeHtml(item.name?.lines?.ru || item.id)}</strong><br>
      <small>${item.id} • ${new Date().toLocaleTimeString()}</small>
    `;
    
    historyItem.addEventListener('click', () => {
      const listingItem = this.data.listing.find(i => i.id === item.id);
      if (listingItem) {
        this.selectItem(listingItem);
      }
    });
    
    historyList.insertBefore(historyItem, historyList.firstChild);
  }
  
  // ========== ВСПОМОГАТЕЛЬНЫЕ МЕТОДЫ ==========
  
  getColorForRank(rankColor) {
    const colors = {
      'DEFAULT': '#95a5a6',
      'RANK_NEWBIE': '#2ecc71',
      'RANK_STALKER': '#3498db',
      'RANK_VETERAN': '#9b59b6',
      'RANK_MASTER': '#e74c3c',
      'RANK_LEGEND': '#f39c12'
    };
    return colors[rankColor] || '#95a5a6';
  }
  
  getRankName(rankColor) {
    const names = {
      'DEFAULT': 'Обычный',
      'RANK_NEWBIE': 'Новичок',
      'RANK_STALKER': 'Сталкер',
      'RANK_VETERAN': 'Ветеран',
      'RANK_MASTER': 'Мастер',
      'RANK_LEGEND': 'Легенда'
    };
    return names[rankColor] || 'Неизвестно';
  }
  
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
  
  showLoading(show, message = 'Загрузка...') {
    let loadingEl = document.getElementById('loadingIndicator');
    
    if (!loadingEl && show) {
      loadingEl = document.createElement('div');
      loadingEl.id = 'loadingIndicator';
      loadingEl.className = 'loading-indicator';
      loadingEl.innerHTML = `<div class="loading-spinner"></div><div class="loading-text">${message}</div>`;
      document.body.appendChild(loadingEl);
    } else if (loadingEl) {
      loadingEl.style.display = show ? 'flex' : 'none';
      if (show && message) {
        loadingEl.querySelector('.loading-text').textContent = message;
      }
    }
  }
  
  showError(message) {
    // Удаляем старые ошибки
    document.querySelectorAll('.error-message').forEach(el => el.remove());
    
    const errorEl = document.createElement('div');
    errorEl.className = 'error-message';
    errorEl.innerHTML = `
      <div class="error-content">
        <span class="error-icon">⚠️</span>
        <span class="error-text">${this.escapeHtml(message)}</span>
        <button class="error-close">×</button>
      </div>
    `;
    
    document.body.appendChild(errorEl);
    
    // Удаляем через 5 секунд
    setTimeout(() => {
      if (errorEl.parentNode) {
        errorEl.remove();
      }
    }, 5000);
    
    // Кнопка закрытия
    errorEl.querySelector('.error-close').addEventListener('click', () => {
      errorEl.remove();
    });
  }
  
  showMessage(title, content) {
    // Удаляем старые сообщения
    document.querySelectorAll('.info-message').forEach(el => el.remove());
    
    const messageEl = document.createElement('div');
    messageEl.className = 'info-message';
    messageEl.innerHTML = `
      <div class="info-content">
        <h4>${this.escapeHtml(title)}</h4>
        <p>${content}</p>
        <button class="info-close">OK</button>
      </div>
    `;
    
    document.body.appendChild(messageEl);
    
    messageEl.querySelector('.info-close').addEventListener('click', () => {
      messageEl.remove();
    });
  }
}

// Запуск приложения
document.addEventListener('DOMContentLoaded', () => {
  APP_CONFIG.log('📄 DOMContentLoaded - запуск приложения');
  
  // Небольшая задержка для отображения загрузки
  setTimeout(() => {
    window.app = new CraftingAnalyzer();
  }, 100);
});