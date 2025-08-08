/**
 * 小红书数据监控助手 - 后台脚本
 * Background Service Worker for Xiaohongshu Data Monitor Extension
 */

class XiaohongshuBackground {
    constructor() {
        this.init();
    }

    /**
     * 初始化后台脚本
     */
    init() {
        console.log('🚀 小红书数据监控助手后台脚本开始初始化');
        console.log('Chrome版本信息:', navigator.userAgent);
        console.log('可用API检查:', {
            sidePanel: !!chrome.sidePanel,
            sidePanelOpen: !!(chrome.sidePanel && chrome.sidePanel.open),
            sidePanelSetOptions: !!(chrome.sidePanel && chrome.sidePanel.setOptions),
            windows: !!chrome.windows,
            tabs: !!chrome.tabs
        });

        // 监听插件安装和更新
        chrome.runtime.onInstalled.addListener((details) => {
            console.log('📦 插件安装/更新事件:', details);
            this.handleInstallation(details);
        });

        // 监听侧边栏动作按钮点击
        chrome.action.onClicked.addListener((tab) => {
            console.log('🔘 动作按钮被点击');
            this.handleActionClick(tab);
        });

        // 监听标签页更新
        chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
            this.handleTabUpdate(tabId, changeInfo, tab);
        });

        // 监听标签页激活
        chrome.tabs.onActivated.addListener((activeInfo) => {
            this.handleTabActivation(activeInfo);
        });

        // 监听来自其他脚本的消息
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sender, sendResponse);
            return true; // 保持消息通道开放
        });

        // 监听侧边栏状态变化
        if (chrome.sidePanel && chrome.sidePanel.onVisibilityChanged) {
            chrome.sidePanel.onVisibilityChanged.addListener((details) => {
                this.handleSidePanelVisibilityChange(details);
            });
        }

        console.log('小红书数据监控助手后台脚本已启动');
    }

    /**
     * 处理插件安装和更新
     */
    async handleInstallation(details) {
        console.log('插件安装/更新:', details.reason);

        switch (details.reason) {
            case 'install':
                await this.handleFirstInstall();
                break;
            case 'update':
                await this.handleUpdate(details.previousVersion);
                break;
            case 'chrome_update':
                console.log('Chrome浏览器更新');
                break;
        }
    }

    /**
     * 处理首次安装
     */
    async handleFirstInstall() {
        console.log('首次安装插件');

        try {
            // 设置默认配置
            await chrome.storage.sync.set({
                settings: {
                    autoExtract: false,
                    soundNotification: true,
                    theme: 'light'
                }
            });

            // 初始化历史记录
            await chrome.storage.local.set({
                history: [],
                statistics: {
                    totalExtractions: 0,
                    successfulExtractions: 0,
                    firstInstallDate: new Date().toISOString()
                }
            });

            // 显示欢迎页面（可选）
            // chrome.tabs.create({
            //     url: chrome.runtime.getURL('welcome.html')
            // });

            console.log('插件初始化完成');
        } catch (error) {
            console.error('插件初始化失败:', error);
        }
    }

    /**
     * 处理插件更新
     */
    async handleUpdate(previousVersion) {
        console.log(`插件从版本 ${previousVersion} 更新到当前版本`);

        try {
            // 获取现有设置
            const result = await chrome.storage.sync.get(['settings']);
            const currentSettings = result.settings || {};

            // 合并新的默认设置
            const defaultSettings = {
                autoExtract: false,
                soundNotification: true,
                theme: 'light'
            };

            const mergedSettings = { ...defaultSettings, ...currentSettings };
            await chrome.storage.sync.set({ settings: mergedSettings });

            // 更新统计信息
            const statsResult = await chrome.storage.local.get(['statistics']);
            const stats = statsResult.statistics || {};
            stats.lastUpdateDate = new Date().toISOString();
            stats.previousVersion = previousVersion;
            
            await chrome.storage.local.set({ statistics: stats });

            console.log('插件更新完成');
        } catch (error) {
            console.error('插件更新处理失败:', error);
        }
    }

    /**
     * 处理工具栏按钮点击
     */
    async handleActionClick(tab) {
        console.log('🔘 工具栏按钮被点击');
        console.log('📋 标签页信息:', {
            id: tab.id,
            url: tab.url,
            windowId: tab.windowId,
            active: tab.active
        });
        
        try {
            // 获取当前窗口信息
            const currentWindow = await chrome.windows.getCurrent();
            console.log('🪟 当前窗口:', currentWindow);
            
            // 方法1: Chrome 138正确的Side Panel打开方式
            if (chrome.sidePanel && chrome.sidePanel.open) {
                console.log('🔧 尝试方法1: sidePanel.open()');
                try {
                    // Chrome 138需要使用windowId而不是tabId
                    await chrome.sidePanel.open({ 
                        windowId: tab.windowId || currentWindow.id 
                    });
                    console.log('✅ 侧边栏已通过sidePanel.open()打开 (windowId)');
                    return;
                } catch (sidePanelError) {
                    console.warn('⚠️ sidePanel.open(windowId)失败:', sidePanelError.message);
                    
                    // 尝试使用tabId
                    try {
                        await chrome.sidePanel.open({ tabId: tab.id });
                        console.log('✅ 侧边栏已通过sidePanel.open()打开 (tabId)');
                        return;
                    } catch (tabError) {
                        console.warn('⚠️ sidePanel.open(tabId)也失败:', tabError.message);
                    }
                }
            } else {
                console.log('❌ chrome.sidePanel.open 不可用');
            }

            // 方法2: 尝试setOptions + setPanelBehavior
            if (chrome.sidePanel && chrome.sidePanel.setOptions) {
                console.log('🔧 尝试方法2: setOptions + setPanelBehavior');
                try {
                    // 先设置选项
                    await chrome.sidePanel.setOptions({
                        tabId: tab.id,
                        path: 'sidepanel.html',
                        enabled: true
                    });
                    console.log('✓ setOptions完成');
                    
                    // 尝试设置面板行为（如果API存在）
                    if (chrome.sidePanel.setPanelBehavior) {
                        await chrome.sidePanel.setPanelBehavior({ 
                            openPanelOnActionClick: true 
                        });
                        console.log('✓ setPanelBehavior完成');
                    }
                    
                    // 再次尝试打开
                    if (chrome.sidePanel.open) {
                        await chrome.sidePanel.open({ windowId: tab.windowId });
                        console.log('✅ 侧边栏已通过setOptions+open打开');
                        return;
                    }
                    
                    console.log('✅ 侧边栏已通过setOptions启用（可能需要用户点击）');
                    return;
                    
                } catch (setOptionsError) {
                    console.warn('⚠️ setOptions方法失败:', setOptionsError.message);
                }
            } else {
                console.log('❌ chrome.sidePanel.setOptions 不可用');
            }

            // 方法3: 检查是否已经有侧边栏配置
            console.log('🔧 尝试方法3: 检查现有配置');
            if (chrome.sidePanel && chrome.sidePanel.getOptions) {
                try {
                    const options = await chrome.sidePanel.getOptions({ tabId: tab.id });
                    console.log('📋 当前侧边栏配置:', options);
                } catch (getError) {
                    console.log('⚠️ 无法获取侧边栏配置:', getError.message);
                }
            }

            // 方法4: 备选方案 - 打开popup窗口
            console.log('🔄 所有Side Panel方法都失败，使用popup窗口作为备选方案');
            
            // 计算popup位置（右侧对齐）
            const screenWidth = currentWindow.width || 1920;
            const popupWidth = 380;
            const leftPosition = Math.max(screenWidth - popupWidth - 20, 0);
            
            const popupWindow = await chrome.windows.create({
                url: chrome.runtime.getURL('sidepanel.html'),
                type: 'popup',
                width: popupWidth,
                height: 700,
                left: leftPosition,
                top: 100,
                focused: true
            });
            
            console.log('✅ Popup窗口已打开:', popupWindow.id);
            
        } catch (error) {
            console.error('❌ 所有方法都失败了:', error);
            
            // 最后的备选方案：打开新标签页
            try {
                const newTab = await chrome.tabs.create({
                    url: chrome.runtime.getURL('sidepanel.html'),
                    active: true
                });
                console.log('✅ 已在新标签页中打开:', newTab.id);
            } catch (tabError) {
                console.error('❌ 连新标签页都无法打开:', tabError);
                
                // 显示通知（如果可能）
                if (chrome.notifications) {
                    chrome.notifications.create({
                        type: 'basic',
                        iconUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
                        title: '小红书数据监控助手',
                        message: '无法打开插件界面，请重试或检查浏览器版本'
                    });
                }
            }
        }
    }

    /**
     * 处理标签页更新
     */
    handleTabUpdate(tabId, changeInfo, tab) {
        // 只处理状态为完成的更新
        if (changeInfo.status !== 'complete') return;
        
        // 检查是否为小红书页面
        if (this.isXiaohongshuUrl(tab.url)) {
            console.log('检测到小红书页面:', tab.url);
            
            // 可以在这里设置特定的行为，比如显示特殊图标
            this.updateActionIcon(tabId, true);
            
            // 通知侧边栏页面变化
            this.notifySidePanel('pageUpdate', { url: tab.url, tabId });
        } else {
            this.updateActionIcon(tabId, false);
        }
    }

    /**
     * 处理标签页激活
     */
    async handleTabActivation(activeInfo) {
        try {
            const tab = await chrome.tabs.get(activeInfo.tabId);
            
            if (this.isXiaohongshuUrl(tab.url)) {
                this.updateActionIcon(activeInfo.tabId, true);
                this.notifySidePanel('tabActivated', { url: tab.url, tabId: activeInfo.tabId });
            } else {
                this.updateActionIcon(activeInfo.tabId, false);
            }
        } catch (error) {
            console.error('处理标签页激活失败:', error);
        }
    }

    /**
     * 处理消息
     */
    async handleMessage(message, sender, sendResponse) {
        try {
            switch (message.action) {
                case 'openTab':
                    await this.openTab(message.url);
                    sendResponse({ success: true });
                    break;

                case 'updateStatistics':
                    await this.updateStatistics(message.data);
                    sendResponse({ success: true });
                    break;

                case 'getTabInfo':
                    const tabInfo = await this.getActiveTabInfo();
                    sendResponse({ success: true, data: tabInfo });
                    break;

                case 'closeTab':
                    if (message.tabId) {
                        await chrome.tabs.remove(message.tabId);
                        sendResponse({ success: true });
                    }
                    break;

                default:
                    console.log('收到未知消息:', message);
                    sendResponse({ success: false, error: '未知消息类型' });
            }
        } catch (error) {
            console.error('处理消息失败:', error);
            sendResponse({ success: false, error: error.message });
        }
    }

    /**
     * 处理侧边栏可见性变化
     */
    handleSidePanelVisibilityChange(details) {
        console.log('侧边栏可见性变化:', details);
        
        if (details.isVisible) {
            console.log('侧边栏已打开');
        } else {
            console.log('侧边栏已关闭');
        }
    }

    /**
     * 检查是否为小红书URL
     */
    isXiaohongshuUrl(url) {
        if (!url) return false;
        const xiaohongshuPattern = /^https?:\/\/(www\.)?xiaohongshu\.com/i;
        return xiaohongshuPattern.test(url);
    }

    /**
     * 更新动作图标
     */
    async updateActionIcon(tabId, isXiaohongshuPage) {
        try {
            if (isXiaohongshuPage) {
                // 在小红书页面时显示活跃图标
                await chrome.action.setIcon({
                    tabId: tabId,
                    path: {
                        "16": "icons/icon16.png",
                        "32": "icons/icon32.png",
                        "48": "icons/icon48.png",
                        "128": "icons/icon128.png"
                    }
                });
                await chrome.action.setTitle({
                    tabId: tabId,
                    title: "小红书数据监控 - 点击提取数据"
                });
            } else {
                // 在其他页面时显示默认图标
                await chrome.action.setTitle({
                    tabId: tabId,
                    title: "小红书数据监控 - 在小红书商品页面可用"
                });
            }
        } catch (error) {
            console.error('更新图标失败:', error);
        }
    }

    /**
     * 通知侧边栏
     */
    async notifySidePanel(action, data) {
        try {
            // 尝试发送消息给侧边栏
            await chrome.runtime.sendMessage({
                action: action,
                data: data,
                sender: 'background'
            });
        } catch (error) {
            // 侧边栏可能未打开，忽略错误
            console.debug('发送给侧边栏的消息失败:', error.message);
        }
    }

    /**
     * 打开新标签页
     */
    async openTab(url) {
        return chrome.tabs.create({ 
            url: url,
            active: false  // 在后台打开
        });
    }

    /**
     * 获取当前活跃标签页信息
     */
    async getActiveTabInfo() {
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            return {
                id: tab.id,
                url: tab.url,
                title: tab.title,
                isXiaohongshu: this.isXiaohongshuUrl(tab.url)
            };
        } catch (error) {
            console.error('获取标签页信息失败:', error);
            return null;
        }
    }

    /**
     * 更新统计信息
     */
    async updateStatistics(data) {
        try {
            const result = await chrome.storage.local.get(['statistics']);
            const stats = result.statistics || {
                totalExtractions: 0,
                successfulExtractions: 0,
                firstInstallDate: new Date().toISOString()
            };

            if (data.type === 'extraction_attempt') {
                stats.totalExtractions++;
            } else if (data.type === 'extraction_success') {
                stats.successfulExtractions++;
            }

            stats.lastExtractionDate = new Date().toISOString();
            
            await chrome.storage.local.set({ statistics: stats });
            console.log('统计信息已更新:', stats);
        } catch (error) {
            console.error('更新统计信息失败:', error);
        }
    }

    /**
     * 清理存储数据
     */
    async cleanupStorage() {
        try {
            // 清理过期的历史记录（保留最近30天）
            const result = await chrome.storage.local.get(['history']);
            const history = result.history || [];
            
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
            
            const filteredHistory = history.filter(item => {
                const itemDate = new Date(item.timestamp);
                return itemDate > thirtyDaysAgo;
            });
            
            if (filteredHistory.length !== history.length) {
                await chrome.storage.local.set({ history: filteredHistory });
                console.log(`清理了 ${history.length - filteredHistory.length} 条过期历史记录`);
            }
        } catch (error) {
            console.error('清理存储失败:', error);
        }
    }
}

// 创建后台脚本实例
const background = new XiaohongshuBackground();

// 定期清理存储（每天运行一次）
if (chrome.alarms) {
    try {
        chrome.alarms.create('cleanup', { periodInMinutes: 24 * 60 });
        chrome.alarms.onAlarm.addListener((alarm) => {
            if (alarm.name === 'cleanup') {
                background.cleanupStorage();
            }
        });
        console.log('✅ 定期清理任务已设置');
    } catch (error) {
        console.warn('⚠️ 定期清理任务设置失败:', error.message);
    }
} else {
    console.warn('⚠️ chrome.alarms API不可用，跳过定期清理任务');
}