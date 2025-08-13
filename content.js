/**
 * 小红书数据监控助手 - 内容脚本
 * Content Script for Xiaohongshu Data Extraction
 */

class XiaohongshuExtractor {
    constructor() {
        this.isExtracting = false;
        this.retryCount = 0;
        this.maxRetries = 3;
        this.extractionTimeout = 10000; // 10秒超时
        
        this.init();
    }

    /**
     * 初始化内容脚本
     */
    init() {
        // 监听来自侧边栏的消息
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sender, sendResponse);
            return true; // 保持消息通道开放
        });

        // 监听页面变化
        this.observePageChanges();
        
        console.log('小红书数据提取器已初始化');
    }

    /**
     * 处理消息
     */
    async handleMessage(message, sender, sendResponse) {
        switch (message.action) {
            case 'extractData':
                try {
                    const data = await this.extractSalesData();
                    sendResponse({
                        success: true,
                        data: data
                    });
                } catch (error) {
                    console.error('数据提取失败:', error);
                    sendResponse({
                        success: false,
                        error: error.message
                    });
                }
                break;
            default:
                sendResponse({ success: false, error: '未知消息类型' });
        }
    }

    /**
     * 提取销量数据
     */
    async extractSalesData() {
        if (this.isExtracting) {
            throw new Error('正在提取中，请等待...');
        }

        this.isExtracting = true;
        this.retryCount = 0;

        try {
            // 等待页面完全加载
            await this.waitForPageLoad();
            
            // 开始提取数据
            const data = await this.performExtraction();
            
            this.isExtracting = false;
            return data;
            
        } catch (error) {
            this.isExtracting = false;
            throw error;
        }
    }

    /**
     * 执行数据提取
     */
    async performExtraction() {
        return new Promise((resolve, reject) => {
            const startTime = Date.now();
            
            const attemptExtraction = async () => {
                try {
                    // 检查是否超时
                    if (Date.now() - startTime > this.extractionTimeout) {
                        reject(new Error('提取超时'));
                        return;
                    }

                    console.log(`开始第 ${this.retryCount + 1} 次提取尝试`);
                    
                    const result = {
                        productSales: null,
                        storeSales: null,
                        url: window.location.href,
                        timestamp: new Date().toISOString(),
                        extractedData: {}
                    };

                    // 方法1: 尝试多种选择器提取商品销量
                    result.productSales = await this.extractProductSales();
                    
                    // 方法2: 提取店铺销量
                    result.storeSales = await this.extractStoreSales();
                    
                    // 方法3: 从页面源码中正则提取
                    if (!result.productSales && !result.storeSales) {
                        const regexResults = await this.extractByRegex();
                        result.productSales = result.productSales || regexResults.productSales;
                        result.storeSales = result.storeSales || regexResults.storeSales;
                    }

                    // 方法4: 从JSON数据中提取
                    if (!result.productSales && !result.storeSales) {
                        const jsonResults = await this.extractFromJson();
                        result.productSales = result.productSales || jsonResults.productSales;
                        result.storeSales = result.storeSales || jsonResults.storeSales;
                    }

                    // 验证结果
                    if (result.productSales || result.storeSales) {
                        console.log('数据提取成功:', result);
                        resolve(result);
                    } else {
                        this.retryCount++;
                        if (this.retryCount < this.maxRetries) {
                            console.log(`第 ${this.retryCount} 次提取未找到数据，${1000}ms 后重试`);
                            setTimeout(attemptExtraction, 1000);
                        } else {
                            reject(new Error('未找到销量数据，请确认页面是否为商品详情页'));
                        }
                    }
                    
                } catch (error) {
                    console.error('提取过程出错:', error);
                    this.retryCount++;
                    if (this.retryCount < this.maxRetries) {
                        setTimeout(attemptExtraction, 1000);
                    } else {
                        reject(error);
                    }
                }
            };

            attemptExtraction();
        });
    }

    /**
     * 提取商品销量
     */
    async extractProductSales() {
        const selectors = [
            // 小红书商品销量特定选择器（最高优先级，必须精确匹配）
            'span.spu-text[data-v-8686a314]',
            'span[data-v-8686a314].spu-text',
            
            // 备选精确选择器
            'span.spu-text',
            '.spu-text',
            
            // 避免与店铺销量混淆的更具体选择器
            '[class*="spu"]:not([class*="sub-title"])',
            
            // 常见的销量选择器
            '[class*="sales"]:not([class*="sub-title"])',
            '[class*="sold"]:not([class*="sub-title"])',
            '[class*="sell"]:not([class*="sub-title"])',
            
            // 通用文本选择器（限制在商品信息区域）
            '.product-info span:contains("已售")',
            '.goods-info span:contains("已售")',
            'span:contains("已售"):not(.sub-title)',
            
            // 特定类名
            '.goods-sales',
            '.product-sales', 
            '.sales-count',
            '.sold-count',
            '.sale-num'
        ];

        for (const selector of selectors) {
            try {
                const elements = document.querySelectorAll(selector);
                console.log(`商品销量选择器 "${selector}" 匹配到 ${elements.length} 个元素`);
                
                for (const element of elements) {
                    const text = element.textContent.trim();
                    console.log(`  - 元素文本: "${text}"`);
                    const salesNumber = this.extractSalesNumber(text);
                    
                    if (salesNumber) {
                        console.log(`✅ 通过选择器 "${selector}" 找到商品销量: "${text}" -> ${salesNumber}`);
                        return salesNumber;
                    }
                }
            } catch (error) {
                console.error(`选择器 "${selector}" 执行失败:`, error);
            }
        }

        return null;
    }

    /**
     * 提取店铺销量
     */
    async extractStoreSales() {
        const selectors = [
            // 小红书店铺销量特定选择器（最高优先级，精确匹配）
            'span.sub-title[data-v-6393ea0d]',
            'span[data-v-6393ea0d].sub-title',
            
            // 备选精确选择器
            'span.sub-title',
            '.sub-title',
            
            // 更具体的店铺销量选择器
            '[class*="sub-title"]',
            'span[class*="sub-title"]',
            
            // 避免与商品销量混淆
            '[class*="sales"]:not([class*="spu"])',
            '[class*="sold"]:not([class*="spu"])',
            
            // 店铺相关选择器
            '[class*="shop"] [class*="sales"]',
            '[class*="store"] [class*="sales"]',
            '[class*="merchant"] [class*="sales"]',
            
            // 月销相关
            'span:contains("月销")',
            'div:contains("月销")',
            'span:contains("月售")',
            
            // 店铺信息区域
            '.shop-info span:contains("已售")',
            '.store-info span:contains("已售")',
            '.seller-info span:contains("已售")',
            
            // 通用店铺销量
            '[class*="shop-sales"]',
            '[class*="store-sales"]',
            '[class*="monthly-sales"]'
        ];

        for (const selector of selectors) {
            try {
                const elements = document.querySelectorAll(selector);
                console.log(`店铺销量选择器 "${selector}" 匹配到 ${elements.length} 个元素`);
                
                for (const element of elements) {
                    const text = element.textContent.trim();
                    console.log(`  - 元素文本: "${text}"`);
                    const salesNumber = this.extractSalesNumber(text);
                    
                    if (salesNumber) {
                        console.log(`✅ 通过选择器 "${selector}" 找到店铺销量: "${text}" -> ${salesNumber}`);
                        return salesNumber;
                    }
                }
            } catch (error) {
                console.error(`选择器 "${selector}" 执行失败:`, error);
            }
        }

        return null;
    }

    /**
     * 通过正则表达式从页面源码提取
     */
    async extractByRegex() {
        const pageSource = document.documentElement.outerHTML;
        const result = {
            productSales: null,
            storeSales: null
        };

        // 商品销量匹配模式
        const productPatterns = [
            /已售[\s:：]*(\d+(?:\.\d+)?[万千百十]?)/gi,
            /销量[\s:：]*(\d+(?:\.\d+)?[万千百十]?)/gi,
            /售出[\s:：]*(\d+(?:\.\d+)?[万千百十]?)/gi,
            /"saleCount"[\s:：]*(\d+)/gi,
            /"soldCount"[\s:：]*(\d+)/gi,
            /"sales"[\s:：]*"(\d+(?:\.\d+)?[万千百十]?)"/gi
        ];

        // 店铺销量匹配模式
        const storePatterns = [
            /月销[\s:：]*(\d+(?:\.\d+)?[万千百十]?)/gi,
            /月售[\s:：]*(\d+(?:\.\d+)?[万千百十]?)/gi,
            /"monthlySales"[\s:：]*(\d+)/gi,
            /"shopSales"[\s:：]*(\d+)/gi,
            /"storeSales"[\s:：]*"(\d+(?:\.\d+)?[万千百十]?)"/gi
        ];

        // 提取商品销量
        for (const pattern of productPatterns) {
            const matches = [...pageSource.matchAll(pattern)];
            if (matches.length > 0) {
                const salesText = matches[0][1];
                result.productSales = this.formatSalesNumber(salesText);
                console.log(`正则提取到商品销量: ${result.productSales}`);
                break;
            }
        }

        // 提取店铺销量
        for (const pattern of storePatterns) {
            const matches = [...pageSource.matchAll(pattern)];
            if (matches.length > 0) {
                const salesText = matches[0][1];
                result.storeSales = this.formatSalesNumber(salesText);
                console.log(`正则提取到店铺销量: ${result.storeSales}`);
                break;
            }
        }

        return result;
    }

    /**
     * 从JSON数据中提取
     */
    async extractFromJson() {
        const result = {
            productSales: null,
            storeSales: null
        };

        try {
            // 查找页面中的JSON数据
            const scriptTags = document.querySelectorAll('script[type="application/json"], script:not([src])');
            
            for (const script of scriptTags) {
                try {
                    const jsonText = script.textContent.trim();
                    if (!jsonText || !jsonText.startsWith('{')) continue;
                    
                    const data = JSON.parse(jsonText);
                    
                    // 递归查找销量相关字段
                    const salesData = this.findSalesInObject(data);
                    if (salesData.productSales) result.productSales = salesData.productSales;
                    if (salesData.storeSales) result.storeSales = salesData.storeSales;
                    
                    if (result.productSales || result.storeSales) {
                        console.log('从JSON数据中提取到销量:', result);
                        break;
                    }
                    
                } catch (error) {
                    // JSON解析失败，跳过
                    continue;
                }
            }
        } catch (error) {
            console.error('从JSON提取数据失败:', error);
        }

        return result;
    }

    /**
     * 在对象中递归查找销量数据
     */
    findSalesInObject(obj, depth = 0) {
        if (depth > 10 || !obj || typeof obj !== 'object') return { productSales: null, storeSales: null };
        
        const result = { productSales: null, storeSales: null };
        
        const productKeys = ['saleCount', 'soldCount', 'sales', 'sellCount', 'productSales'];
        const storeKeys = ['monthlySales', 'shopSales', 'storeSales', 'monthlyCount'];
        
        for (const key in obj) {
            if (obj.hasOwnProperty(key)) {
                const value = obj[key];
                
                // 检查产品销量字段
                if (productKeys.some(k => key.toLowerCase().includes(k.toLowerCase()))) {
                    if (typeof value === 'number' || typeof value === 'string') {
                        result.productSales = this.formatSalesNumber(value.toString());
                    }
                }
                
                // 检查店铺销量字段
                if (storeKeys.some(k => key.toLowerCase().includes(k.toLowerCase()))) {
                    if (typeof value === 'number' || typeof value === 'string') {
                        result.storeSales = this.formatSalesNumber(value.toString());
                    }
                }
                
                // 递归查找
                if (typeof value === 'object' && !result.productSales && !result.storeSales) {
                    const subResult = this.findSalesInObject(value, depth + 1);
                    if (subResult.productSales) result.productSales = subResult.productSales;
                    if (subResult.storeSales) result.storeSales = subResult.storeSales;
                }
            }
        }
        
        return result;
    }

    /**
     * 从文本中提取销量数字
     */
    extractSalesNumber(text) {
        if (!text || typeof text !== 'string') return null;
        
        // 清理文本
        text = text.replace(/\s+/g, ' ').trim();
        
        // 销量相关的正则模式
        const patterns = [
            /已售[\s:：]*(\d+(?:\.\d+)?[万千百十]?)/i,
            /销量[\s:：]*(\d+(?:\.\d+)?[万千百十]?)/i,
            /售出[\s:：]*(\d+(?:\.\d+)?[万千百十]?)/i,
            /月销[\s:：]*(\d+(?:\.\d+)?[万千百十]?)/i,
            /(\d+(?:\.\d+)?[万千百十]?)[\s]*已售/i,
            /(\d+(?:\.\d+)?[万千百十]?)[\s]*销量/i,
            /(\d+(?:\.\d+)?[万千百十]?)[\s]*售出/i,
            /(\d+(?:\.\d+)?[万千百十]?)[\s]*月销/i
        ];

        for (const pattern of patterns) {
            const match = text.match(pattern);
            if (match && match[1]) {
                return this.formatSalesNumber(match[1]);
            }
        }

        // 如果文本只包含数字和单位，直接提取
        const pureNumberMatch = text.match(/^(\d+(?:\.\d+)?[万千百十]?)$/);
        if (pureNumberMatch) {
            return this.formatSalesNumber(pureNumberMatch[1]);
        }

        return null;
    }

    /**
     * 格式化销量数字 - 转换为整数
     */
    formatSalesNumber(numberStr) {
        if (!numberStr) return null;
        
        // 清理字符串
        numberStr = numberStr.toString().trim();
        console.log(`🔄 格式化销量数字: "${numberStr}"`);
        
        // 转换中文数字单位为整数
        if (numberStr.includes('万')) {
            const baseNumber = parseFloat(numberStr.replace('万', ''));
            const result = Math.round(baseNumber * 10000);
            console.log(`  万单位转换: ${baseNumber}万 -> ${result}`);
            return result; // 1.2万 -> 12000
        } else if (numberStr.includes('千')) {
            const baseNumber = parseFloat(numberStr.replace('千', ''));
            const result = Math.round(baseNumber * 1000);
            console.log(`  千单位转换: ${baseNumber}千 -> ${result}`);
            return result; // 1.1千 -> 1100
        } else if (numberStr.includes('百')) {
            const baseNumber = parseFloat(numberStr.replace('百', ''));
            const result = Math.round(baseNumber * 100);
            console.log(`  百单位转换: ${baseNumber}百 -> ${result}`);
            return result; // 1.5百 -> 150
        } else if (numberStr.includes('十')) {
            const baseNumber = parseFloat(numberStr.replace('十', ''));
            const result = Math.round(baseNumber * 10);
            console.log(`  十单位转换: ${baseNumber}十 -> ${result}`);
            return result; // 1.2十 -> 12
        } else {
            // 纯数字，直接返回整数
            const number = parseInt(numberStr);
            const result = isNaN(number) ? null : number;
            console.log(`  纯数字转换: "${numberStr}" -> ${result}`);
            return result;
        }
    }

    /**
     * 等待页面加载完成
     */
    async waitForPageLoad() {
        return new Promise((resolve) => {
            if (document.readyState === 'complete') {
                // 额外等待一段时间让动态内容加载
                setTimeout(resolve, 2000);
            } else {
                const checkReady = () => {
                    if (document.readyState === 'complete') {
                        setTimeout(resolve, 2000);
                    } else {
                        setTimeout(checkReady, 100);
                    }
                };
                checkReady();
            }
        });
    }

    /**
     * 观察页面变化
     */
    observePageChanges() {
        let lastUrl = window.location.href;
        
        // 监听URL变化 (SPA应用)
        const observer = new MutationObserver(() => {
            if (window.location.href !== lastUrl) {
                lastUrl = window.location.href;
                console.log('页面URL变化:', lastUrl);
                
                // 通知侧边栏页面已变化
                chrome.runtime.sendMessage({
                    action: 'pageChanged',
                    url: lastUrl
                }).catch(error => {
                    // 忽略错误，可能是侧边栏未打开
                });
            }
        });
        
        observer.observe(document.body, {
            childList: true,
            subtree: true
        });

        // 监听浏览器前进/后退
        window.addEventListener('popstate', () => {
            console.log('页面popstate事件');
            chrome.runtime.sendMessage({
                action: 'pageChanged',
                url: window.location.href
            }).catch(error => {
                // 忽略错误
            });
        });
    }

    /**
     * 检查是否为商品页面
     */
    isProductPage() {
        const url = window.location.href;
        
        // 小红书商品页面URL模式
        const productUrlPatterns = [
            /xiaohongshu\.com\/goods-detail\//,
            /xiaohongshu\.com\/.*\/[a-f0-9]{24}/,
            /xiaohongshu\.com\/explore\//
        ];
        
        return productUrlPatterns.some(pattern => pattern.test(url));
    }

    /**
     * 获取页面调试信息
     */
    getDebugInfo() {
        return {
            url: window.location.href,
            title: document.title,
            isProductPage: this.isProductPage(),
            readyState: document.readyState,
            timestamp: new Date().toISOString()
        };
    }
}

// 创建提取器实例
const extractor = new XiaohongshuExtractor();

// 导出到全局作用域供调试使用
window.xiaohongshuExtractor = extractor;