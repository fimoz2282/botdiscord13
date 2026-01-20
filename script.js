// LarenBot Dashboard JavaScript
class LarenBotDashboard {
    constructor() {
        // Автоматически определяем правильный порт
        const currentPort = window.location.port;
        this.apiBase = `${window.location.protocol}//${window.location.hostname}:${currentPort}`;
        this.currentTab = 'dashboard';
        this.botStats = {};
        this.musicQueue = [];
        this.currentTrack = null;
        this.isPlaying = false;
        this.currentUser = null;

        this.init();
    }

    async init() {
        console.log('🚀 Инициализация LarenBot Dashboard...');
        console.log('🌐 API Base:', this.apiBase);

        // Проверяем доступность API
        await this.testAPIConnection();

        this.checkAuth();
        this.bindEvents();
        this.initTheme();
        this.setupRealTimeUpdates();
        this.startBotStatusCheck();
        this.loadChannels();
    }

    // Тест подключения к API
    async testAPIConnection() {
        try {
            console.log('🧪 Тестируем подключение к API...');
            const response = await fetch(`${this.apiBase}/test`);
            const data = await response.json();
            console.log('✅ API доступен:', data.message);
        } catch (error) {
            console.error('❌ API недоступен:', error);
            this.showNotification('Сервер недоступен. Проверьте подключение.', 'error');
        }
    }

    // Проверка аутентификации
    async checkAuth() {
        try {
            console.log('🔍 Проверяем аутентификацию...');
            const response = await fetch(`${this.apiBase}/auth/profile`, {
                credentials: 'include'
            });

            console.log('📥 Ответ аутентификации:', response.status);

            if (response.ok) {
                const data = await response.json();
                this.currentUser = data.user;
                console.log('✅ Пользователь аутентифицирован:', this.currentUser.email);
                this.showDashboard();
                this.loadDashboard();
            } else {
                console.log('❌ Пользователь не аутентифицирован');
                this.showAuthScreen();
            }
        } catch (error) {
            console.error('❌ Ошибка проверки аутентификации:', error);
            this.showAuthScreen();
        }
    }

    showAuthScreen() {
        document.getElementById('auth-screen').style.display = 'flex';
        document.getElementById('dashboard').style.display = 'none';
        this.showLoginForm();
    }

    showDashboard() {
        document.getElementById('auth-screen').style.display = 'none';
        document.getElementById('dashboard').style.display = 'block';

        if (this.currentUser) {
            document.getElementById('user-email').textContent = this.currentUser.email;
            this.loadUserProfile();
            this.startOnlineTimer();
        }
    }

    showLoginForm() {
        this.switchAuthForm('login-form');
    }

    showRegisterForm() {
        this.switchAuthForm('register-form');
    }

    showVerifyForm() {
        this.switchAuthForm('verify-form');
    }

    showVerificationCode(code, instructions) {
        // Показываем модальное окно с кодом
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content code-modal">
                <div class="modal-header">
                    <h3>🎉 Регистрация успешна!</h3>
                </div>
                <div class="modal-body">
                    <p>${instructions || 'Скопируйте код подтверждения:'}</p>
                    <div class="verification-code-display">
                        <span id="verification-code-display">${code}</span>
                        <button id="copy-code-btn" class="btn-secondary" title="Копировать код">
                            <i class="fas fa-copy"></i>
                        </button>
                    </div>
                    <p class="code-instructions">
                        Введите этот код на следующей странице для подтверждения аккаунта.
                    </p>
                </div>
                <div class="modal-footer">
                    <button id="continue-to-verify" class="btn-primary">Продолжить</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // Обработчики событий
        document.getElementById('copy-code-btn').addEventListener('click', () => {
            this.copyVerificationCode(code);
        });

        document.getElementById('continue-to-verify').addEventListener('click', () => {
            document.body.removeChild(modal);
            // Заполняем email в форме верификации
            const email = document.getElementById('register-email').value;
            document.getElementById('verify-email').value = email;
            this.showVerifyForm();
        });

        // Закрытие по клику вне модального окна
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                document.body.removeChild(modal);
                const email = document.getElementById('register-email').value;
                document.getElementById('verify-email').value = email;
                this.showVerifyForm();
            }
        });
    }

    copyVerificationCode(code) {
        const codeToCopy = code || document.getElementById('verification-code-display').textContent;
        navigator.clipboard.writeText(codeToCopy).then(() => {
            this.showNotification('Код скопирован в буфер обмена!', 'success');
        }).catch(() => {
            // Fallback для браузеров без clipboard API
            const textArea = document.createElement('textarea');
            textArea.value = codeToCopy;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            this.showNotification('Код скопирован в буфер обмена!', 'success');
        });
    }

    showForgotForm() {
        this.switchAuthForm('forgot-form');
    }

    switchAuthForm(formId) {
        document.querySelectorAll('.auth-form').forEach(form => {
            form.classList.remove('active');
        });
        document.getElementById(formId).classList.add('active');
    }

    bindEvents() {
        // Аутентификация
        this.bindAuthEvents();

        // Навигация по табам
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
        });

        // Музыкальные контролы
        document.getElementById('play-pause-btn')?.addEventListener('click', () => this.togglePlayPause());
        document.getElementById('stop-btn')?.addEventListener('click', () => this.stopMusic());
        document.getElementById('next-btn')?.addEventListener('click', () => this.nextTrack());
        document.getElementById('prev-btn')?.addEventListener('click', () => this.previousTrack());
        document.getElementById('random-btn')?.addEventListener('click', () => this.playRandom());
        document.getElementById('search-btn')?.addEventListener('click', () => this.searchMusic());

        // Громкость
        document.getElementById('volume-slider')?.addEventListener('input', (e) => this.setVolume(e.target.value));

        // Модерация
        document.getElementById('ban-btn')?.addEventListener('click', () => this.banUser());
        document.getElementById('mute-btn')?.addEventListener('click', () => this.muteUser());
        document.getElementById('warn-btn')?.addEventListener('click', () => this.warnUser());
        document.getElementById('clear-btn')?.addEventListener('click', () => this.clearChat());

        // Настройки
        document.getElementById('theme-select')?.addEventListener('change', (e) => this.changeTheme(e.target.value));

        // Модальное окно
        document.querySelector('.modal-close')?.addEventListener('click', () => this.closeModal());
        document.getElementById('modal-cancel')?.addEventListener('click', () => this.closeModal());

        // Enter в поиске музыки
        document.getElementById('music-search')?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.searchMusic();
        });
    }

    bindAuthEvents() {
        // Переключение форм
        document.getElementById('show-register')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.showRegisterForm();
        });

        document.getElementById('show-login')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.showLoginForm();
        });

        document.getElementById('show-forgot')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.showForgotForm();
        });

        document.getElementById('back-to-login')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.showLoginForm();
        });

        document.getElementById('back-to-login-forgot')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.showLoginForm();
        });

        document.getElementById('resend-code')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.resendVerificationCode();
        });

        // Формы
        document.getElementById('login-form-element')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.login();
        });

        document.getElementById('register-form-element')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.register();
        });

        document.getElementById('verify-form-element')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.verifyEmail();
        });

        document.getElementById('forgot-form-element')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.forgotPassword();
        });

        // Выход
        document.getElementById('logout-btn')?.addEventListener('click', () => this.logout());

        // Таймер онлайн времени
        this.onlineTimer = null;

        // Кнопка копирования кода
        document.getElementById('copy-code-btn')?.addEventListener('click', () => this.copyVerificationCode());
    }

    switchTab(tabName) {
        // Скрываем все табы
        document.querySelectorAll('.tab-content').forEach(tab => {
            tab.classList.remove('active');
        });
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.remove('active');
        });

        // Показываем выбранный таб
        document.getElementById(`${tabName}-tab`).classList.add('active');
        document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

        this.currentTab = tabName;

        // Загружаем данные для таба
        switch(tabName) {
            case 'dashboard':
                this.loadDashboard();
                break;
            case 'music':
                this.loadMusicData();
                break;
            case 'moderation':
                this.loadModerationData();
                break;
        }
    }

    async loadDashboard() {
        try {
            console.log('📊 Загружаем статистику...');
            const response = await fetch(`${this.apiBase}/stats`, {
                credentials: 'include'
            });

            console.log('📥 Ответ статистики:', response.status);

            if (response.ok) {
                const stats = await response.json();
                this.botStats = stats;
                this.updateStats(stats);
                this.updateCharts(stats);
                this.updateBotStatus(true);
            } else {
                console.error('❌ Ошибка доступа к статистике');
                this.updateBotStatus(false);
            }
        } catch (error) {
            console.error('❌ Ошибка загрузки статистики:', error);
            this.updateBotStatus(false);
        }
    }

    updateStats(stats) {
        document.getElementById('servers-count').textContent = stats.servers || 0;
        document.getElementById('users-count').textContent = stats.users || 0;
        document.getElementById('songs-played').textContent = stats.songsPlayed || 0;
        document.getElementById('uptime').textContent = this.formatUptime(stats.uptime || 0);
        document.getElementById('commands-processed').textContent = stats.commandsProcessed || 0;
    }

    updateCharts(stats) {
        // График команд
        const commandsCtx = document.getElementById('commandsChart').getContext('2d');
        new Chart(commandsCtx, {
            type: 'bar',
            data: {
                labels: ['Музыка', 'Модерация', 'Инфо', 'Другое'],
                datasets: [{
                    label: 'Команды',
                    data: [
                        stats.musicCommands || 0,
                        stats.moderationCommands || 0,
                        stats.infoCommands || 0,
                        stats.otherCommands || 0
                    ],
                    backgroundColor: [
                        '#5865f2',
                        '#ff4444',
                        '#00ff88',
                        '#ffa500'
                    ]
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        labels: {
                            color: '#ffffff'
                        }
                    }
                },
                scales: {
                    y: {
                        ticks: {
                            color: '#cccccc'
                        }
                    },
                    x: {
                        ticks: {
                            color: '#cccccc'
                        }
                    }
                }
            }
        });

        // График музыки
        const musicCtx = document.getElementById('musicChart').getContext('2d');
        new Chart(musicCtx, {
            type: 'pie',
            data: {
                labels: ['YouTube', 'Yandex Music', 'VK Music', 'Другое'],
                datasets: [{
                    data: [
                        stats.youtubePlays || 0,
                        stats.yandexPlays || 0,
                        stats.vkPlays || 0,
                        stats.otherPlays || 0
                    ],
                    backgroundColor: [
                        '#ff0000',
                        '#ffdb4d',
                        '#4c75a3',
                        '#666666'
                    ]
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        labels: {
                            color: '#ffffff'
                        }
                    }
                }
            }
        });
    }

    updateBotStatus(isOnline) {
        const statusEl = document.getElementById('bot-status');
        if (isOnline) {
            statusEl.className = 'status-indicator online';
            statusEl.innerHTML = '<i class="fas fa-circle"></i> Online';
        } else {
            statusEl.className = 'status-indicator offline';
            statusEl.innerHTML = '<i class="fas fa-circle"></i> Offline';
        }
    }

    formatUptime(ms) {
        const seconds = Math.floor(ms / 1000);
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;

        return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }

    async loadMusicData() {
        try {
            // Загружаем текущий трек и очередь
            const response = await fetch(`${this.apiBase}/music/status`);
            const musicData = await response.json();

            this.updateMusicStatus(musicData);
        } catch (error) {
            console.error('Ошибка загрузки данных музыки:', error);
        }
    }

    updateMusicStatus(data) {
        if (data.currentTrack) {
            document.getElementById('current-track').textContent = data.currentTrack.title;
            document.getElementById('current-artist').textContent = data.currentTrack.author || 'Неизвестен';
            document.getElementById('current-album-art').src = data.currentTrack.thumbnail || 'https://via.placeholder.com/300x300/4A90E2/FFFFFF?text=Music';
            document.getElementById('total-time').textContent = data.currentTrack.duration || '00:00';
            document.getElementById('current-time').textContent = data.currentTime || '00:00';

            const progressPercent = data.progress || 0;
            document.getElementById('progress-fill').style.width = `${progressPercent}%`;

            this.isPlaying = data.isPlaying;
            this.updatePlayPauseButton();
        } else {
            this.resetMusicDisplay();
        }

        this.updateQueue(data.queue || []);
    }

    resetMusicDisplay() {
        document.getElementById('current-track').textContent = 'Ничего не играет';
        document.getElementById('current-artist').textContent = 'Нет информации';
        document.getElementById('current-album-art').src = 'https://via.placeholder.com/300x300/4A90E2/FFFFFF?text=No+Music';
        document.getElementById('progress-fill').style.width = '0%';
        document.getElementById('current-time').textContent = '00:00';
        document.getElementById('total-time').textContent = '00:00';
        this.isPlaying = false;
        this.updatePlayPauseButton();
    }

    updatePlayPauseButton() {
        const btn = document.getElementById('play-pause-btn');
        if (this.isPlaying) {
            btn.innerHTML = '<i class="fas fa-pause"></i>';
            btn.className = 'btn-warning';
        } else {
            btn.innerHTML = '<i class="fas fa-play"></i>';
            btn.className = 'btn-primary';
        }
    }

    updateQueue(queue) {
        const queueList = document.getElementById('queue-list');
        this.musicQueue = queue;

        if (queue.length === 0) {
            queueList.innerHTML = `
                <div class="empty-queue">
                    <i class="fas fa-music"></i>
                    <p>Очередь пуста</p>
                </div>
            `;
            return;
        }

        queueList.innerHTML = queue.map((track, index) => `
            <div class="queue-item" data-index="${index}">
                <div class="queue-number">${index + 1}</div>
                <img src="${track.thumbnail || 'https://via.placeholder.com/50x50/4A90E2/FFFFFF?text=Music'}" alt="Album Art">
                <div class="queue-info">
                    <div class="queue-title">${track.title}</div>
                    <div class="queue-artist">${track.author || 'Неизвестен'}</div>
                </div>
                <div class="queue-duration">${track.duration || '00:00'}</div>
                <button class="remove-btn" onclick="dashboard.removeFromQueue(${index})">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `).join('');
    }

    async togglePlayPause() {
        try {
            const command = this.isPlaying ? 'pause' : 'resume';
            await this.sendCommand(command);
            this.isPlaying = !this.isPlaying;
            this.updatePlayPauseButton();
        } catch (error) {
            this.showNotification('Ошибка управления воспроизведением', 'error');
        }
    }

    async stopMusic() {
        try {
            await this.sendCommand('stop');
            this.resetMusicDisplay();
        } catch (error) {
            this.showNotification('Ошибка остановки музыки', 'error');
        }
    }

    async nextTrack() {
        try {
            await this.sendCommand('skip');
            this.showNotification('Следующий трек', 'success');
        } catch (error) {
            this.showNotification('Ошибка переключения трека', 'error');
        }
    }

    async previousTrack() {
        try {
            await this.sendCommand('previous');
            this.showNotification('Предыдущий трек', 'success');
        } catch (error) {
            this.showNotification('Ошибка переключения трека', 'error');
        }
    }

    async playRandom() {
        try {
            await this.sendCommand('random');
            this.showNotification('Случайная песня скоро начнется!', 'success');
        } catch (error) {
            this.showNotification('Ошибка воспроизведения случайной песни', 'error');
        }
    }

    async searchMusic() {
        const query = document.getElementById('music-search').value.trim();
        if (!query) {
            this.showNotification('Введите название песни', 'warning');
            return;
        }

        try {
            await this.sendCommand(`play ${query}`);
            this.showNotification('Поиск музыки...', 'info');
            document.getElementById('music-search').value = '';
        } catch (error) {
            this.showNotification('Ошибка поиска музыки', 'error');
        }
    }

    async setVolume(volume) {
        try {
            await this.sendCommand(`volume ${volume}`);
            document.getElementById('volume-value').textContent = `${volume}%`;
            this.showNotification(`Громкость установлена на ${volume}%`, 'success');
        } catch (error) {
            this.showNotification('Ошибка изменения громкости', 'error');
        }
    }

    async sendCommand(command, channelId = null) {
        console.log('📤 Отправляем команду:', command, channelId ? `(канал: ${channelId})` : '');

        const response = await fetch(`${this.apiBase}/execute`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include', // Важно для сессий
            body: JSON.stringify({
                command: command,
                channelId: channelId
            })
        });

        console.log('📥 Ответ команды:', response.status);

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({ error: 'Неизвестная ошибка' }));
            throw new Error(errorData.error || 'Ошибка выполнения команды');
        }

        return await response.json();
    }

    async banUser() {
        const userId = document.getElementById('ban-user').value;
        const reason = document.getElementById('ban-reason').value;

        if (!userId) {
            this.showNotification('Введите ID пользователя', 'warning');
            return;
        }

        try {
            const command = reason ? `ban ${userId} ${reason}` : `ban ${userId}`;
            await this.sendCommand(command);
            this.showNotification('Пользователь забанен', 'success');
            document.getElementById('ban-user').value = '';
            document.getElementById('ban-reason').value = '';
        } catch (error) {
            this.showNotification('Ошибка бана пользователя', 'error');
        }
    }

    async muteUser() {
        const user = document.getElementById('mute-user').value;
        const duration = document.getElementById('mute-duration').value;

        if (!user) {
            this.showNotification('Упомяните пользователя', 'warning');
            return;
        }

        try {
            const command = duration ? `mute ${user} ${duration}` : `mute ${user}`;
            await this.sendCommand(command);
            this.showNotification('Пользователь замучен', 'success');
            document.getElementById('mute-user').value = '';
            document.getElementById('mute-duration').value = '';
        } catch (error) {
            this.showNotification('Ошибка мута пользователя', 'error');
        }
    }

    async warnUser() {
        const user = document.getElementById('warn-user').value;
        const reason = document.getElementById('warn-reason').value;

        if (!user) {
            this.showNotification('Упомяните пользователя', 'warning');
            return;
        }

        try {
            const command = reason ? `warn ${user} ${reason}` : `warn ${user}`;
            await this.sendCommand(command);
            this.showNotification('Предупреждение выдано', 'success');
            document.getElementById('warn-user').value = '';
            document.getElementById('warn-reason').value = '';
        } catch (error) {
            this.showNotification('Ошибка выдачи предупреждения', 'error');
        }
    }

    async loadChannels() {
        try {
            const response = await fetch(`${this.apiBase}/channels`);
            if (response.ok) {
                const channels = await response.json();
                this.updateChannelSelector(channels);
            }
        } catch (error) {
            console.error('Ошибка загрузки каналов:', error);
        }
    }

    updateChannelSelector(channels) {
        const selector = document.getElementById('clear-channel');
        if (!selector) return;

        // Очистить существующие опции кроме первой
        while (selector.options.length > 1) {
            selector.remove(1);
        }

        // Добавить каналы
        channels.forEach(channel => {
            const option = document.createElement('option');
            option.value = channel.id;
            option.textContent = `#${channel.name} (${channel.guild})`;
            selector.appendChild(option);
        });
    }

    async clearChat() {
        const channelId = document.getElementById('clear-channel').value;
        const amount = document.getElementById('clear-amount').value;

        if (!channelId) {
            this.showNotification('Выберите канал для очистки', 'warning');
            return;
        }

        if (!amount || amount < 1 || amount > 100) {
            this.showNotification('Введите количество от 1 до 100', 'warning');
            return;
        }

        // Подтверждение действия
        const channelName = document.getElementById('clear-channel').selectedOptions[0].textContent;
        const confirmed = await this.showConfirmDialog(
            `Удалить ${amount} сообщений из ${channelName}?`,
            'Это действие нельзя отменить.'
        );

        if (!confirmed) return;

        try {
            await this.sendCommand(`clear ${amount}`, channelId);
            this.showNotification(`Удалено ${amount} сообщений из ${channelName}`, 'success');
            document.getElementById('clear-amount').value = '';
        } catch (error) {
            this.showNotification('Ошибка очистки чата', 'error');
        }
    }

    initTheme() {
        // Загрузка сохраненной темы или установка по умолчанию
        const savedTheme = localStorage.getItem('theme') || 'dark';
        this.changeTheme(savedTheme, false); // false - без уведомления

        // Обновление селектора темы
        const themeSelect = document.getElementById('theme-select');
        if (themeSelect) {
            themeSelect.value = savedTheme;
        }
    }

    changeTheme(theme, showNotification = true) {
        // Сохранение темы в localStorage
        localStorage.setItem('theme', theme);

        // Применение темы
        document.documentElement.setAttribute('data-theme', theme);

        if (showNotification) {
            const themeNames = {
                'dark': 'темную',
                'light': 'светлую',
                'blue': 'синюю'
            };
            this.showNotification(`Тема изменена на ${themeNames[theme] || theme}`, 'success');
        }
    }

    startBotStatusCheck() {
        // Проверка статуса бота каждые 30 секунд
        this.checkBotStatus();
        setInterval(() => this.checkBotStatus(), 30000);
    }

    async checkBotStatus() {
        try {
            const response = await fetch(`${this.apiBase}/health`);
            if (response.ok) {
                const health = await response.json();
                const isOnline = health.bot.ready;
                this.updateBotStatus(isOnline);

                // Обновляем uptime если бот онлайн
                if (isOnline && health.bot.uptime) {
                    this.updateBotUptime(health.bot.uptime * 1000); // uptime в миллисекундах
                }
            } else {
                this.updateBotStatus(false);
            }
        } catch (error) {
            console.error('Ошибка проверки статуса бота:', error);
            this.updateBotStatus(false);
        }
    }

    updateBotUptime(uptimeMs) {
        const uptimeEl = document.getElementById('uptime');
        if (uptimeEl) {
            uptimeEl.textContent = this.formatUptime(uptimeMs);
        }
    }

    showNotification(message, type = 'info') {
        // Создаем уведомление
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'times-circle' : type === 'warning' ? 'exclamation-triangle' : 'info-circle'}"></i>
            <span>${message}</span>
        `;

        // Добавляем в контейнер уведомлений
        let container = document.querySelector('.notifications');
        if (!container) {
            container = document.createElement('div');
            container.className = 'notifications';
            document.body.appendChild(container);
        }

        container.appendChild(notification);

        // Анимация появления
        setTimeout(() => {
            notification.classList.add('show');
        }, 100);

        // Автоматическое исчезновение
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => {
                notification.remove();
            }, 300);
        }, 3000);
    }

    closeModal() {
        document.getElementById('modal').style.display = 'none';
    }

    setupRealTimeUpdates() {
        // Обновление статистики каждые 30 секунд
        setInterval(() => {
            if (this.currentTab === 'dashboard') {
                this.loadDashboard();
            }
        }, 30000);

        // Обновление статуса музыки каждые 5 секунд
        setInterval(() => {
            if (this.currentTab === 'music') {
                this.loadMusicData();
            }
        }, 5000);
    }

    // Удаление трека из очереди
    async removeFromQueue(index) {
        try {
            await this.sendCommand(`remove ${index + 1}`);
            this.showNotification('Трек удален из очереди', 'success');
            this.loadMusicData(); // Обновляем очередь
        } catch (error) {
            this.showNotification('Ошибка удаления трека', 'error');
        }
    }

    // === АУТЕНТИФИКАЦИЯ ===

    async register() {
        const email = document.getElementById('register-email').value;
        const username = document.getElementById('register-username').value;
        const password = document.getElementById('register-password').value;
        const confirmPassword = document.getElementById('register-confirm').value;

        console.log('🔄 Начинаем регистрацию для:', email);

        if (password !== confirmPassword) {
            this.showNotification('Пароли не совпадают', 'error');
            return;
        }

        try {
            console.log('📤 Отправляем запрос на регистрацию...');
            const response = await fetch(`${this.apiBase}/auth/register`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email, password, confirmPassword, username })
            });

            console.log('📥 Получен ответ:', response.status, response.statusText);

            const data = await response.json();
            console.log('📄 Данные ответа:', data);

            if (response.ok) {
                if (data.verificationCode) {
                    // Показываем код подтверждения
                    this.showVerificationCode(data.verificationCode, data.instructions);
                } else {
                    // Старый способ - отправка по email
                    this.showNotification(data.message, 'success');
                    document.getElementById('verify-email').value = email;
                    this.showVerifyForm();
                }
            } else {
                this.showNotification(data.error, 'error');
            }
        } catch (error) {
            console.error('❌ Ошибка при регистрации:', error);
            this.showNotification('Ошибка сети. Проверьте подключение к серверу.', 'error');
        }
    }

    async login() {
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;

        try {
            const response = await fetch(`${this.apiBase}/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify({ email, password })
            });

            const data = await response.json();

            if (response.ok) {
                this.currentUser = data.user;
                this.showNotification(data.message, 'success');
                this.showDashboard();
            } else {
                this.showNotification(data.error, 'error');
            }
        } catch (error) {
            this.showNotification('Ошибка входа', 'error');
        }
    }

    async verifyEmail() {
        const email = document.getElementById('verify-email').value;
        const code = document.getElementById('verify-code').value;

        try {
            const response = await fetch(`${this.apiBase}/auth/verify`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email, code })
            });

            const data = await response.json();

            if (response.ok) {
                this.showNotification(data.message, 'success');
                this.showLoginForm();
            } else {
                this.showNotification(data.error, 'error');
            }
        } catch (error) {
            this.showNotification('Ошибка подтверждения', 'error');
        }
    }

    async resendVerificationCode() {
        const email = document.getElementById('verify-email').value || document.getElementById('register-email').value;

        if (!email) {
            this.showNotification('Введите email', 'warning');
            return;
        }

        try {
            const response = await fetch(`${this.apiBase}/auth/resend-code`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email })
            });

            const data = await response.json();

            if (response.ok) {
                this.showNotification(data.message, 'success');
            } else {
                this.showNotification(data.error, 'error');
            }
        } catch (error) {
            this.showNotification('Ошибка отправки кода', 'error');
        }
    }

    async forgotPassword() {
        const email = document.getElementById('forgot-email').value;

        try {
            const response = await fetch(`${this.apiBase}/auth/forgot-password`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email })
            });

            const data = await response.json();

            if (response.ok) {
                this.showNotification(data.message, 'success');
                this.showLoginForm();
            } else {
                this.showNotification(data.error, 'error');
            }
        } catch (error) {
            this.showNotification('Ошибка восстановления пароля', 'error');
        }
    }

    async logout() {
        try {
            await fetch(`${this.apiBase}/auth/logout`, {
                method: 'POST',
                credentials: 'include'
            });

            // Останавливаем таймер
            this.stopOnlineTimer();

            this.currentUser = null;
            this.showNotification('Выход выполнен', 'success');
            this.showAuthScreen();
        } catch (error) {
            this.showNotification('Ошибка выхода', 'error');
        }
    }

    async loadUserProfile() {
        try {
            const response = await fetch(`${this.apiBase}/auth/profile`, {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            if (response.ok) {
                const data = await response.json();
                const user = data.user;

                // Обновляем информацию о пользователе
                document.getElementById('user-username').textContent = user.username || 'Без имени';
                document.getElementById('user-email').textContent = user.email;
                document.getElementById('user-registered-time').textContent = user.registeredTime;

                // Сохраняем время начала сессии для таймера
                this.sessionStartTime = new Date();
                this.updateOnlineTime();

                console.log('✅ Профиль пользователя загружен:', user);
            } else {
                console.error('❌ Ошибка загрузки профиля');
            }
        } catch (error) {
            console.error('❌ Ошибка загрузки профиля:', error);
        }
    }

    startOnlineTimer() {
        // Останавливаем предыдущий таймер если есть
        if (this.onlineTimer) {
            clearInterval(this.onlineTimer);
        }

        // Обновляем время каждую секунду
        this.onlineTimer = setInterval(() => {
            this.updateOnlineTime();
        }, 1000);
    }

    updateOnlineTime() {
        if (!this.sessionStartTime) return;

        const now = new Date();
        const diff = now - this.sessionStartTime;

        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);

        const timeString = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

        const onlineTimeElement = document.getElementById('user-online-time');
        if (onlineTimeElement) {
            onlineTimeElement.textContent = timeString;
        }
    }

    stopOnlineTimer() {
        if (this.onlineTimer) {
            clearInterval(this.onlineTimer);
            this.onlineTimer = null;
        }
    }

    showConfirmDialog(message, description = '') {
        return new Promise((resolve) => {
            const modal = document.createElement('div');
            modal.className = 'modal-overlay';
            modal.innerHTML = `
                <div class="modal-content confirm-modal">
                    <div class="modal-header">
                        <h3>Подтверждение действия</h3>
                    </div>
                    <div class="modal-body">
                        <p class="confirm-message">${message}</p>
                        ${description ? `<p class="confirm-description">${description}</p>` : ''}
                    </div>
                    <div class="modal-footer">
                        <button id="confirm-cancel" class="btn-secondary">Отмена</button>
                        <button id="confirm-ok" class="btn-danger">Подтвердить</button>
                    </div>
                </div>
            `;

            document.body.appendChild(modal);

            document.getElementById('confirm-cancel').addEventListener('click', () => {
                document.body.removeChild(modal);
                resolve(false);
            });

            document.getElementById('confirm-ok').addEventListener('click', () => {
                document.body.removeChild(modal);
                resolve(true);
            });

            // Закрытие по Escape
            document.addEventListener('keydown', function handler(e) {
                if (e.key === 'Escape') {
                    document.body.removeChild(modal);
                    resolve(false);
                    document.removeEventListener('keydown', handler);
                }
            });
        });
    }
}

// Инициализация дашборда
let dashboard;
document.addEventListener('DOMContentLoaded', () => {
    dashboard = new LarenBotDashboard();
});

// Экспорт для использования в HTML
window.dashboard = dashboard;