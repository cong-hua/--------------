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
                        productSales: 0,  // 默认值改为0而不是null
                        storeSales: 0,    // 默认值改为0而不是null
                        url: window.location.href,
                        timestamp: new Date().toISOString(),
                        extractedData: {}
                    };

                    // 方法1: 尝试多种选择器提取商品销量
                    const extractedProductSales = await this.extractProductSales();
                    if (extractedProductSales !== null && extractedProductSales !== undefined) {
                        result.productSales = extractedProductSales;
                    }
                    
                    // 方法2: 提取店铺销量
                    const extractedStoreSales = await this.extractStoreSales();
                    if (extractedStoreSales !== null && extractedStoreSales !== undefined) {
                        result.storeSales = extractedStoreSales;
                    }
                    
                    // 方法3: 从页面源码中正则提取（只在前面方法都没找到时）
                    if (result.productSales === 0 && result.storeSales === 0) {
                        const regexResults = await this.extractByRegex();
                        if (regexResults.productSales !== null && regexResults.productSales !== undefined) {
                            result.productSales = regexResults.productSales;
                        }
                        if (regexResults.storeSales !== null && regexResults.storeSales !== undefined) {
                            result.storeSales = regexResults.storeSales;
                        }
                    }

                    // 方法4: 从JSON数据中提取（只在前面方法都没找到时）
                    if (result.productSales === 0 && result.storeSales === 0) {
                        const jsonResults = await this.extractFromJson();
                        if (jsonResults.productSales !== null && jsonResults.productSales !== undefined) {
                            result.productSales = jsonResults.productSales;
                        }
                        if (jsonResults.storeSales !== null && jsonResults.storeSales !== undefined) {
                            result.storeSales = jsonResults.storeSales;
                        }
                    }

                    // 验证结果（现在接受0作为有效值）
                    if (result.productSales >= 0 || result.storeSales >= 0) {
                        // 添加详细的提取日志
                        console.log(`✅ 数据提取完成: 商品销量=${result.productSales}, 店铺销量=${result.storeSales}`);
                        resolve(result);
                    } else {
                        this.retryCount++;
                        if (this.retryCount < this.maxRetries) {
                            console.log(`第 ${this.retryCount} 次提取未找到有效数据，${1000}ms 后重试`);
                            setTimeout(attemptExtraction, 1000);
                        } else {
                            // 即使没找到数据，也返回0而不是报错
                            console.log('⚠️ 未找到销量数据，使用默认值0');
                            result.productSales = 0;
                            result.storeSales = 0;
                            resolve(result);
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
            '[class*="spu"]:not([class*="sub-title"]):not([class*="shop"]):not([class*="store"])',
            
            // 常见的销量选择器（排除店铺相关）
            '[class*="sales"]:not([class*="sub-title"]):not([class*="shop"]):not([class*="store"])',
            '[class*="sold"]:not([class*="sub-title"]):not([class*="shop"]):not([class*="store"])',
            '[class*="sell"]:not([class*="sub-title"]):not([class*="shop"]):not([class*="store"])',
            
            // 通用文本选择器（严格限制在商品信息区域，排除店铺信息）
            '.product-info span:contains("已售"):not([class*="shop"]):not([class*="store"])',
            '.goods-info span:contains("已售"):not([class*="shop"]):not([class*="store"])',
            '[class*="product"] span:contains("已售"):not(.sub-title):not([class*="shop"]):not([class*="store"])',
            '[class*="goods"] span:contains("已售"):not(.sub-title):not([class*="shop"]):not([class*="store"])',
            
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

        // 商品销量匹配模式（优先级从高到低）
        const productPatterns = [
            // 高优先级：JSON字段（最精确）
            /"saleCount"[\s:：]*(\d+)/gi,
            /"soldCount"[\s:：]*(\d+)/gi,
            /"productSales"[\s:：]*(\d+)/gi,
            /"sales"[\s:：]*"(\d+(?:\.\d+)?[万千百十]?)"/gi,
            
            // 中优先级：带商品上下文的匹配（避免匹配到店铺信息）
            /商品.*已售[\s:：]*(\d+(?:\.\d+)?[万千百十]?)/gi,
            /(?<!店铺|商家|月|店主)销量[\s:：]*(\d+(?:\.\d+)?[万千百十]?)/gi,
            /(?<!店铺|商家|月|店主)售出[\s:：]*(\d+(?:\.\d+)?[万千百十]?)/gi,
            
            // 低优先级：通用模式（最后使用，容易误匹配）
            /已售[\s:：]*(\d+(?:\.\d+)?[万千百十]?)(?!.*月销|.*店铺|.*商家)/gi
        ];

        // 店铺销量匹配模式（优先级从高到低）
        const storePatterns = [
            // 高优先级：JSON字段（最精确）
            /"monthlySales"[\s:：]*(\d+)/gi,
            /"shopSales"[\s:：]*(\d+)/gi,
            /"storeSales"[\s:：]*"(\d+(?:\.\d+)?[万千百十]?)"/gi,
            
            // 中优先级：明确的月销模式
            /月销[\s:：]*(\d+(?:\.\d+)?[万千百十]?)/gi,
            /月售[\s:：]*(\d+(?:\.\d+)?[万千百十]?)/gi,
            
            // 低优先级：店铺相关的已售信息
            /店铺.*已售[\s:：]*(\d+(?:\.\d+)?[万千百十]?)/gi,
            /商家.*已售[\s:：]*(\d+(?:\.\d+)?[万千百十]?)/gi
        ];

        // 提取商品销量
        for (const pattern of productPatterns) {
            const matches = [...pageSource.matchAll(pattern)];
            console.log(`🔍 商品销量正则模式 "${pattern.source}" 匹配到 ${matches.length} 个结果`);
            if (matches.length > 0) {
                for (let i = 0; i < Math.min(matches.length, 3); i++) { // 最多检查前3个匹配
                    const fullMatch = matches[i][0];
                    const salesText = matches[i][1];
                    console.log(`  - 第${i+1}个匹配: "${fullMatch}" -> "${salesText}"`);
                    
                    // 添加上下文验证：检查是否可能是店铺信息
                    if (this.isLikelyProductSales(fullMatch)) {
                        result.productSales = this.formatSalesNumber(salesText);
                        console.log(`✅ 正则提取到商品销量: ${result.productSales} (来源: "${fullMatch}")`);
                        break;
                    } else {
                        console.log(`⚠️ 跳过可能的店铺销量信息: "${fullMatch}"`);
                    }
                }
                if (result.productSales) break; // 如果已找到，跳出外层循环
            }
        }

        // 提取店铺销量
        for (const pattern of storePatterns) {
            const matches = [...pageSource.matchAll(pattern)];
            console.log(`🔍 店铺销量正则模式 "${pattern.source}" 匹配到 ${matches.length} 个结果`);
            if (matches.length > 0) {
                for (let i = 0; i < Math.min(matches.length, 3); i++) { // 最多检查前3个匹配
                    const fullMatch = matches[i][0];
                    const salesText = matches[i][1];
                    console.log(`  - 第${i+1}个匹配: "${fullMatch}" -> "${salesText}"`);
                    
                    // 添加上下文验证：检查是否真的是店铺信息
                    if (this.isLikelyStoreSales(fullMatch)) {
                        result.storeSales = this.formatSalesNumber(salesText);
                        console.log(`✅ 正则提取到店铺销量: ${result.storeSales} (来源: "${fullMatch}")`);
                        break;
                    } else {
                        console.log(`⚠️ 跳过可能的商品销量信息: "${fullMatch}"`);
                    }
                }
                if (result.storeSales) break; // 如果已找到，跳出外层循环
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
     * 判断匹配文本是否可能是商品销量
     */
    isLikelyProductSales(matchText) {
        if (!matchText || typeof matchText !== 'string') return false;
        
        const lowerText = matchText.toLowerCase();
        
        // 排除包含店铺相关关键词的匹配
        const storeKeywords = ['店铺', '商家', '店主', '月销', '月售', '店', 'shop', 'store'];
        if (storeKeywords.some(keyword => lowerText.includes(keyword))) {
            return false;
        }
        
        // 商品销量的正向指标
        const productKeywords = ['商品', '产品', 'product', 'goods', 'salecount', 'soldcount'];
        const hasProductKeywords = productKeywords.some(keyword => lowerText.includes(keyword));
        
        // JSON字段匹配（高置信度）
        if (lowerText.includes('salecount') || lowerText.includes('soldcount') || lowerText.includes('productsales')) {
            return true;
        }
        
        // 包含商品相关关键词
        if (hasProductKeywords) {
            return true;
        }
        
        // 简单的"已售"匹配，需要额外验证
        if (lowerText.includes('已售') || lowerText.includes('售出') || lowerText.includes('销量')) {
            // 如果没有明确的店铺标识，认为是商品销量
            return true;
        }
        
        return false;
    }

    /**
     * 判断匹配文本是否可能是店铺销量
     */
    isLikelyStoreSales(matchText) {
        if (!matchText || typeof matchText !== 'string') return false;
        
        const lowerText = matchText.toLowerCase();
        
        // 店铺销量的强指标
        const storeKeywords = ['月销', '月售', '店铺', '商家', '店主', 'monthlysales', 'shopsales', 'storesales'];
        if (storeKeywords.some(keyword => lowerText.includes(keyword))) {
            return true;
        }
        
        // JSON字段匹配（高置信度）
        if (lowerText.includes('monthlysales') || lowerText.includes('shopsales') || lowerText.includes('storesales')) {
            return true;
        }
        
        // 排除明确的商品销量指标
        const productKeywords = ['商品', '产品', 'product', 'goods', 'salecount', 'soldcount'];
        if (productKeywords.some(keyword => lowerText.includes(keyword))) {
            return false;
        }
        
        return false;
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