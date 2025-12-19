// scripts/config.js - ИСПРАВЛЕННЫЙ
// =================== КОНФИГУРАЦИЯ ПРИЛОЖЕНИЯ ===================

// Режимы работы
const APP_MODES = {
  LOCAL: 'local',      // Локальные файлы (data/ папка)
  DIRECT: 'direct',    // Прямые запросы к GitHub (ограничение 60/час)
  PROXY: 'proxy'       // Через Cloudflare Worker (будущее)
};

// ТЕКУЩИЙ РЕЖИМ
const CURRENT_MODE = APP_MODES.DIRECT;

// Базовые URL
const GITHUB_BASE = 'https://raw.githubusercontent.com/EXBO-Studio/stalcraft-database/main';
const LOCAL_BASE = './data';

// Конфигурация URL для каждого режима
const URL_CONFIG = {
  [APP_MODES.LOCAL]: {
    base: LOCAL_BASE,
    icon: LOCAL_BASE
  },
  [APP_MODES.DIRECT]: {
    base: GITHUB_BASE,
    icon: GITHUB_BASE
  },
  [APP_MODES.PROXY]: {
    base: 'https://stalcraft-proxy.YOUR-NAME.workers.dev',
    icon: 'https://stalcraft-proxy.YOUR-NAME.workers.dev'
  }
};

// Глобальный объект конфигурации
window.APP_CONFIG = {
  // Текущий режим
  mode: CURRENT_MODE,
  
  // URL для текущего режима
  urls: URL_CONFIG[CURRENT_MODE],
  
  // Настройки разработки
  dev: {
    maxItems: 50,           // Ограничение предметов для тестов (0 = без ограничений)
    mockIcons: false,       // Использовать заглушки для иконок
    cacheInLocalStorage: true, // Кэшировать в localStorage
    delayBetweenRequests: 100, // Задержка между запросами (мс)
    
    // Предметы для тестирования (ID из базы)
    testItems: [
      '022k',  // Сверло
      'okp24', // Патроны 9мм
      '9mmq'   // Мякоть солевика
    ]
  },
  
  // =================== ИСПРАВЛЕННЫЕ МЕТОДЫ ===================
  
  // Основной метод получения URL файла
  getFileUrl(path) {
    // Убеждаемся, что путь начинается со слеша
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${this.urls.base}${cleanPath}`;
  },
  
  // Специализированные методы
  getListingUrl() {
    return this.getFileUrl('/ru/listing.json');
  },
  
  getItemUrlFromDataPath(dataPath) {
    // dataPath имеет формат "/items/medicine/9mmq.json"
    return this.getFileUrl(dataPath);
  },
  
  getIconUrl(iconPath) {
    if (!iconPath) return null;
    
    // Убеждаемся, что путь правильный
    const cleanPath = iconPath.startsWith('/') ? iconPath : `/${iconPath}`;
    
    if (this.dev.mockIcons) {
      // Заглушка для иконок (используем первую букву имени файла)
      const fileName = iconPath.split('/').pop() || 'icon';
      const initial = fileName.charAt(0).toUpperCase();
      return `https://placehold.co/64x64/3498db/ffffff?text=${initial}`;
    }
    
    return `${this.urls.icon}${cleanPath}`;
  },
  
  getRecipesUrl(type = 'hideout') {
    if (type === 'hideout') {
      return this.getFileUrl('/ru/hideout_recipes.json');
    } else if (type === 'barter') {
      return this.getFileUrl('/ru/barter_recipes.json');
    }
    return this.getFileUrl('/ru/');
  },
  
  // Вспомогательные методы
  extractItemIdFromDataPath(dataPath) {
    // Извлекает ID предмета из пути типа "/items/medicine/9mmq.json"
    const match = dataPath?.match(/\/([^\/]+)\.json$/);
    return match ? match[1] : null;
  },
  
  // Логгирование
  log(...args) {
    console.log(`[Stalcraft]`, ...args);
  },
  
  warn(...args) {
    console.warn(`[Stalcraft]`, ...args);
  },
  
  error(...args) {
    console.error(`[Stalcraft]`, ...args);
  },
  
  // Метод для проверки подключения
  async testConnection() {
    try {
      const response = await fetch(this.getListingUrl());
      return {
        success: response.ok,
        status: response.status,
        statusText: response.statusText,
        url: this.getListingUrl()
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        url: this.getListingUrl()
      };
    }
  }
};