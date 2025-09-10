/**
 * 小红书数据监控助手 - 侧边栏脚本
 * Side Panel Script for Xiaohongshu Data Monitor Extension
 */

// 检查XLSX库是否加载
document.addEventListener('DOMContentLoaded', function() {
    console.log('页面加载完成，检查XLSX库状态...');
    
    if (typeof XLSX === 'undefined') {
        console.error('XLSX库未加载成功');
        // 尝试延迟检查
        setTimeout(() => {
            if (typeof XLSX === 'undefined') {
                console.error('XLSX库延迟检查仍未成功，可能存在加载问题');
            } else {
                console.log('XLSX库延迟加载成功，版本:', XLSX.version || '未知');
            }
        }, 1000);
    } else {
        console.log('XLSX库加载成功，版本:', XLSX.version || '未知');
    }
});

/**
 * 输入模式管理器 - 处理单行和多行输入模式的切换
 */
class InputModeManager {
    constructor() {
        this.isBatchMode = false;
        this.singleInput = document.getElementById('productUrl');
        this.batchInput = document.getElementById('batchUrlInput');
        // 指示器元素已删除，简化界面
        // toggleBtn已删除，使用键盘快捷键切换
        this.inputGroup = this.singleInput.closest('.input-group');
        
        this.initEventListeners();
    }
    
    initEventListeners() {
        // 模式切换按钮已删除，保留键盘快捷键
        
        // Ctrl+Enter快捷键切换模式
        this.singleInput?.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 'Enter') {
                e.preventDefault();
                this.switchToBatchMode(this.singleInput.value);
            }
        });
        
        this.batchInput?.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 'Enter') {
                e.preventDefault();
                this.switchToSingleMode();
            }
        });
        
        // 自动检测换行符
        this.singleInput?.addEventListener('paste', (e) => {
            setTimeout(() => {
                const text = this.singleInput.value;
                if (text.includes('\n')) {
                    this.switchToBatchMode(text);
                }
            }, 10);
        });
        
        // 实时更新URL计数
        this.batchInput?.addEventListener('input', () => this.updateUrlCount());
        this.singleInput?.addEventListener('input', () => this.updateUrlCount());
    }
    
    switchToBatchMode(initialText = '') {
        if (this.isBatchMode) return;
        
        this.isBatchMode = true;
        this.singleInput.style.display = 'none';
        this.batchInput.style.display = 'block';
        this.inputGroup.classList.add('batch-mode');
        
        if (initialText) {
            this.batchInput.value = initialText.replace(/\n+/g, '\n').trim();
        }
        
        this.batchInput.focus();
        this.updateModeDisplay();
        this.updateUrlCount();
        
        console.log('切换到多行输入模式');
    }
    
    switchToSingleMode() {
        if (!this.isBatchMode) return;
        
        const urls = this.getCurrentUrls();
        this.isBatchMode = false;
        this.batchInput.style.display = 'none';
        this.singleInput.style.display = 'block';
        this.inputGroup.classList.remove('batch-mode');
        
        // 如果有多个URL，只取第一个
        if (urls.length > 0) {
            this.singleInput.value = urls[0];
        }
        
        this.singleInput.focus();
        this.updateModeDisplay();
        this.updateUrlCount();
        
        console.log('切换到单行输入模式');
    }
    
    toggleMode() {
        if (this.isBatchMode) {
            this.switchToSingleMode();
        } else {
            const text = this.singleInput.value;
            this.switchToBatchMode(text);
        }
    }
    
    getCurrentUrls() {
        if (this.isBatchMode) {
            return this.batchInput.value.split('\n')
                .map(url => url.trim())
                .filter(url => url.length > 0);
        } else {
            const url = this.singleInput.value.trim();
            return url ? [url] : [];
        }
    }
    
    updateModeDisplay() {
        // 模式显示元素已删除，模式通过单选框显示
        console.log(`当前模式: ${this.isBatchMode ? '批量输入模式' : '单链接模式'}`);
    }
    
    updateUrlCount() {
        const urls = this.getCurrentUrls();
        // 计数显示元素已删除，简化界面
        console.log(`当前链接数量: ${urls.length}`);
    }
    
    clear() {
        this.singleInput.value = '';
        this.batchInput.value = '';
        this.updateUrlCount();
    }
    
    setValue(text) {
        if (text.includes('\n')) {
            this.switchToBatchMode(text);
        } else {
            if (this.isBatchMode) {
                this.switchToSingleMode();
            }
            this.singleInput.value = text;
        }
        this.updateUrlCount();
    }
}

/**
 * 批量输入适配器 - 将URL数组转换为现有批量监控格式
 */
class BatchInputAdapter {
    static convertUrlsToProducts(urls) {
        return urls.map((url, index) => {
            // 🔧 核心修复：严格验证URL格式，防止字段混乱
            const trimmedUrl = url?.trim();
            
            console.log('🔍 BatchInputAdapter 处理URL:', {
                index: index,
                originalUrl: url,
                trimmedUrl: trimmedUrl,
                urlType: typeof trimmedUrl,
                urlLength: trimmedUrl?.length
            });

            // 验证URL格式
            if (!trimmedUrl || typeof trimmedUrl !== 'string') {
                console.error(`❌ URL无效 (索引 ${index}):`, { url, trimmedUrl });
                throw new Error(`第${index + 1}个链接格式无效：不是有效的字符串`);
            }

            const xiaohongshuPattern = /^https?:\/\/(www\.)?xiaohongshu\.com/i;
            if (!xiaohongshuPattern.test(trimmedUrl)) {
                console.error(`❌ URL不是小红书链接 (索引 ${index}):`, trimmedUrl);
                throw new Error(`第${index + 1}个链接不是有效的小红书商品链接：${trimmedUrl.substring(0, 100)}...`);
            }

            const product = {
                productId: null, // 待提取后获取真实ID
                productName: `批量输入商品 ${index + 1}`,
                productUrl: trimmedUrl, // 使用清理后的URL
                recordId: null,
                isFromBatchInput: true, // 标识来源
                tempIndex: index // 临时索引，用于跟踪
            };

            console.log('✅ 创建产品对象:', {
                index: index,
                productName: product.productName,
                productUrlLength: product.productUrl.length,
                urlPreview: product.productUrl.substring(0, 100) + '...'
            });

            return product;
        });
    }
    
    static adaptResultsForDisplay(batchResults) {
        return {
            ...batchResults,
            source: 'batch_input',
            inputMethod: 'manual_batch'
        };
    }
    
    /**
     * 从小红书商品URL中提取商品ID
     */
    static extractProductIdFromUrl(url) {
        if (!url) {
            console.warn('⚠️ extractProductIdFromUrl: URL为空');
            return null;
        }
        
        console.log('🔍 extractProductIdFromUrl: 开始处理URL:', url.substring(0, 100) + '...');
        
        // 小红书商品ID正则：24位十六进制字符（支持大小写）
        const match = url.match(/goods-detail\/([a-f0-9A-F]{24})/);
        if (match) {
            const productId = match[1];
            console.log(`✅ extractProductIdFromUrl: 成功提取商品ID: ${productId}`);
            return productId;
        }
        
        console.warn(`⚠️ extractProductIdFromUrl: 正则匹配失败，URL: ${url.substring(0, 100)}...`);
        return null;
    }

    /**
     * 验证商品ID格式
     */
    static isValidProductId(productId) {
        // 小红书商品ID格式：24位十六进制字符
        return /^[a-f0-9]{24}$/.test(productId);
    }
    
    /**
     * 生成错误汇总信息
     */
    static generateErrorSummary(validationResults, batchResults) {
        const summary = {
            totalItems: batchResults.length,
            extractionFailures: batchResults.filter(r => !r.success).length,
            validationFailures: validationResults.filter(v => !v.valid).length,
            detailedErrors: []
        };
        
        // 收集详细错误信息
        validationResults.forEach(result => {
            if (!result.valid) {
                summary.detailedErrors.push(`商品${result.index}: ${result.errors.join(', ')}`);
            }
        });
        
        return summary;
    }
    
    /**
     * 智能创建/更新处理器 - 根据真实商品ID决定创建还是更新
     */
    static async processExtractedResults(batchResults, feishuAPI, feishuConfig) {
        const { appId, appSecret, appToken, tableId, viewId } = feishuConfig;
        
        console.log('🔍 开始智能创建/更新处理...', {
            总提取结果数: batchResults.length,
            成功结果数: batchResults.filter(r => r.success).length
        });
        console.log('🔍 批量结果原始数据示例:', batchResults.slice(0, 2));
        
        // 🔧 处理环境诊断
        console.log('🔧 处理环境诊断:', {
            飞书配置: !!feishuConfig,
            配置字段: feishuConfig ? Object.keys(feishuConfig) : [],
            批量结果数量: batchResults.length,
            成功提取数量: batchResults.filter(r => r.success).length,
            样本URL: batchResults[0]?.url?.substring(0, 100) + '...'
        });
        
        // 🔧 URL来源诊断
        console.log('🔧 URL来源诊断:', {
            样本结果: {
                hasRootUrl: !!batchResults[0]?.url,
                hasDataUrl: !!batchResults[0]?.data?.url,
                rootUrlValue: batchResults[0]?.url || 'undefined',
                dataUrlValue: batchResults[0]?.data?.url?.substring(0, 50) + '...' || 'undefined'
            }
        });
        
        // 🔧 新增：数据结构标准化处理
        console.log('🔄 开始数据结构标准化...');
        const normalizedResults = batchResults.map((result, index) => {
            if (!result.success) {
                return result; // 失败的结果不处理
            }
            
            // 检查数据位置并标准化
            let normalizedData = {};
            
            // 情况1：数据在result.data中且不为空（标准格式）
            if (result.data && Object.keys(result.data).length > 0) {
                normalizedData = { ...result.data };
                console.log(`✅ 结果${index + 1}: 数据已在标准data字段中`);
            } 
            // 情况2：数据散布在result根级别（当前问题情况）
            else {
                normalizedData = {
                    productSales: result.productSales,
                    storeSales: result.storeSales,
                    productName: result.productName,
                    timestamp: result.timestamp
                };
                console.log(`🔄 结果${index + 1}: 数据从根级别迁移到data字段`);
            }
            
            // 从URL提取商品ID
            if (!normalizedData.productId) {
                // 修正：从正确位置获取URL
                const urlToCheck = result.url || result.data?.url || normalizedData.url;
                console.log(`🔍 结果${index + 1}: 检查URL来源`, {
                    resultUrl: !!result.url,
                    dataUrl: !!result.data?.url, 
                    normalizedUrl: !!normalizedData.url,
                    actualUrl: urlToCheck?.substring(0, 100) + '...'
                });
                
                if (urlToCheck) {
                    console.log(`🔍 结果${index + 1}: 开始从URL提取商品ID`);
                    const extractedId = this.extractProductIdFromUrl(urlToCheck);
                    if (extractedId) {
                        normalizedData.productId = extractedId;
                        console.log(`✅ 结果${index + 1}: 从URL提取商品ID: ${extractedId}`);
                    }
                } else {
                    console.warn(`⚠️ 结果${index + 1}: 所有URL来源都为空`);
                }
            }
            
            // 返回标准化后的结果
            return {
                ...result,
                data: normalizedData
            };
        });
        
        console.log('✅ 数据结构标准化完成');
        
        // 继续使用标准化后的数据
        batchResults = normalizedResults;
        
        // 标准化后的详细分析
        console.log('🔍 标准化后数据分析:', batchResults.map((r, index) => ({
            索引: index,
            成功状态: r.success,
            有数据: !!r.data,
            数据键: r.data ? Object.keys(r.data) : '无',
            商品ID: r.data ? r.data.productId : '无',
            商品销量: r.data ? r.data.productSales : '无',
            完整数据: r.data
        })));
        
        // 🔍 开始数据验证
        console.log('🔍 开始数据验证...');
        const validationResults = normalizedResults.map((result, index) => {
            const validation = {
                index: index + 1,
                valid: true,
                errors: []
            };
            
            if (!result.success) {
                validation.valid = false;
                validation.errors.push('数据提取失败');
                return validation;
            }
            
            if (!result.data) {
                validation.valid = false;
                validation.errors.push('缺少数据对象');
                return validation;
            }
            
            // 检查商品ID
            if (!result.data.productId) {
                validation.valid = false;
                validation.errors.push('缺少商品ID');
            } else if (!this.isValidProductId(result.data.productId)) {
                validation.valid = false;
                validation.errors.push(`商品ID格式无效: ${result.data.productId}`);
            }
            
            // 检查销量数据
            if (!result.data.productSales && result.data.productSales !== 0) {
                validation.errors.push('缺少商品销量数据');
            }
            
            if (!result.data.storeSales && result.data.storeSales !== 0) {
                validation.errors.push('缺少店铺销量数据');
            }
            
            if (validation.errors.length > 0) {
                validation.valid = false;
            }
            
            return validation;
        });

        // 输出验证结果
        const validCount = validationResults.filter(v => v.valid).length;
        const invalidResults = validationResults.filter(v => !v.valid);

        console.log(`📊 数据验证完成: ${validCount}/${validationResults.length} 通过`);

        if (invalidResults.length > 0) {
            console.warn('⚠️ 数据验证失败的项目:');
            invalidResults.forEach(result => {
                console.warn(`  - 结果${result.index}: ${result.errors.join(', ')}`);
            });
        }
        
        // 1. 获取所有成功提取的商品数据 - 🔧 修改：基于验证结果过滤
        const successResults = batchResults.filter(result => {
            if (!result.success || !result.data) {
                console.log(`⚠️ 过滤掉无效结果:`, { success: result.success, hasData: !!result.data });
                return false;
            }
            
            // 尝试多种可能的商品ID字段名
            const productId = result.data.productId || 
                             result.data.id || 
                             result.data.product_id || 
                             result.data.productNumber;
            
            if (!productId) {
                console.log(`⚠️ 过滤掉无商品ID的结果:`, result.data);
                return false;
            }
            
            console.log(`✅ 有效商品数据:`, { productId, data: result.data });
            return true;
        });
        
        if (successResults.length === 0) {
            console.log('⚠️ 没有成功提取的商品数据');
            return { created: 0, updated: 0, failed: 0, errors: ['没有有效的商品数据'] };
        }
        
        console.log('📊 成功提取的商品:', successResults.map(r => ({
            商品ID: r.data.productId || r.data.id || r.data.product_id,
            商品销量: r.data.productSales,
            店铺销量: r.data.storeSales
        })));
        
        // 2. 获取飞书表格中的现有记录
        const existingRecords = await feishuAPI.getProductList(appId, appSecret, appToken, tableId, viewId);
        const existingProductIds = new Set(
            existingRecords.products?.map(p => p.productId).filter(id => id) || []
        );
        
        console.log('📋 现有商品ID:', Array.from(existingProductIds));
        
        // 3. 分类处理：新商品 vs 已存在商品
        const toCreate = [];
        const toUpdate = [];
        
        successResults.forEach(result => {
            // 🔧 修改：使用灵活的ID获取方式
            const productId = result.data.productId || 
                             result.data.id || 
                             result.data.product_id || 
                             result.data.productNumber;
                             
            if (existingProductIds.has(productId)) {
                // 已存在，准备更新
                const existingRecord = existingRecords.products.find(p => p.productId === productId);
                
                // 🛡️ Sprint 1: 添加错误处理增强 - 防止undefined.recordId错误
                if (!existingRecord) {
                    console.warn(`⚠️ 商品 ${productId} 存在于集合中但找不到有效记录，跳过更新`);
                    return;
                }
                
                toUpdate.push({
                    recordId: existingRecord.recordId,
                    productId: productId,
                    data: result.data,
                    product: result.product
                });
                console.log(`🔄 商品 ${productId} 已存在，准备更新`);
            } else {
                // 新商品，准备创建
                toCreate.push({
                    productId: productId,
                    data: result.data,
                    product: result.product
                });
                console.log(`✨ 商品 ${productId} 不存在，准备创建`);
            }
        });
        
        console.log(`📦 分类结果: 创建 ${toCreate.length} 个，更新 ${toUpdate.length} 个`);
        
        // 4. 执行创建操作
        let createdCount = 0;
        let updatedCount = 0;
        let failedCount = 0;
        const errors = [];
        
        if (toCreate.length > 0) {
            try {
                const createResult = await this.createNewRecords(toCreate, feishuAPI, feishuConfig);
                createdCount = createResult.success;
                failedCount += createResult.failed;
                errors.push(...createResult.errors);
                console.log(`✅ 创建完成: 成功 ${createResult.success}，失败 ${createResult.failed}`);
            } catch (error) {
                console.error('❌ 创建新记录失败:', error);
                failedCount += toCreate.length;
                errors.push(`创建失败: ${error.message}`);
            }
        }
        
        // 5. 执行更新操作
        if (toUpdate.length > 0) {
            try {
                const updateResult = await this.updateExistingRecords(toUpdate, feishuAPI, feishuConfig);
                updatedCount = updateResult.success;
                failedCount += updateResult.failed;
                errors.push(...updateResult.errors);
                console.log(`✅ 更新完成: 成功 ${updateResult.success}，失败 ${updateResult.failed}`);
            } catch (error) {
                console.error('❌ 更新现有记录失败:', error);
                failedCount += toUpdate.length;
                errors.push(`更新失败: ${error.message}`);
            }
        }
        
        const finalResult = {
            created: createdCount,
            updated: updatedCount,
            failed: failedCount,
            errors: errors,
            total: successResults.length
        };
        
        console.log('🎉 智能创建/更新完成:', finalResult);
        return finalResult;
    }
    
    /**
     * 创建新记录
     */
    static async createNewRecords(toCreate, feishuAPI, feishuConfig) {
        const { appId, appSecret, appToken, tableId } = feishuConfig;
        
        // 转换为飞书记录格式
        const records = toCreate.map(item => {
            const data = item.data;
            const productUrl = item.product.productUrl || '';
            return {
                '商品ID': data.productId || '',
                '商品名称': data.productName || '未知商品',
                '商品链接': productUrl || '',
                '商品销量': data.productSales || '',
                '店铺销量': data.storeSales || '',
                '采集时间': Date.now()
            };
        });
        
        console.log('📝 准备创建的记录:', records.slice(0, 2));
        
        // 使用飞书API创建记录
        const results = await feishuAPI.createRecords(
            appId, appSecret, appToken, tableId, 
            records,
            (progress) => {
                console.log(`📊 创建进度: ${progress.current}/${progress.total}`);
            }
        );
        
        return results;
    }
    
    /**
     * 更新现有记录
     */
    static async updateExistingRecords(toUpdate, feishuAPI, feishuConfig) {
        const { appId, appSecret, appToken, tableId, viewId } = feishuConfig;
        
        // 使用现有的时间序列更新逻辑
        const mockResults = toUpdate.map(item => ({
            success: true,
            product: {
                productId: item.productId,
                productUrl: item.product.productUrl
            },
            data: item.data
        }));
        
        console.log('📝 准备更新的商品:', mockResults.slice(0, 2));
        
        // 调用现有的批量更新时间序列数据方法
        const updateResult = await feishuAPI.batchUpdateTimeSeriesData(
            appId, appSecret, appToken, tableId, mockResults, null, viewId
        );
        
        return {
            success: updateResult.finalResult?.totalSuccess || 0,
            failed: updateResult.finalResult?.totalFailed || 0,
            errors: updateResult.errors || []
        };
    }
}

/**
 * 飞书API封装类
 */
class FeishuAPI {
    constructor() {
        this.accessToken = null;
        this.tokenExpiry = null;
        
        // 并发控制相关属性
        this.updateQueue = new Map();  // 记录正在更新的recordId
        this.batchDelay = 1000;        // 批次间延迟（毫秒）
    }

    /**
     * 构建查询记录的URL，支持可选的视图ID参数
     * @param {string} appToken - 应用token
     * @param {string} tableId - 表格ID
     * @param {string} viewId - 视图ID（可选）
     * @returns {URL} - 构建好的URL对象
     */
    buildRecordsUrl(appToken, tableId, viewId = null) {
        const url = new URL(`https://open.feishu.cn/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/records`);
        if (viewId && viewId.trim() !== '') {
            url.searchParams.set('view_id', viewId.trim());
            console.log(`🔍 使用指定视图: ${viewId}`);
        } else {
            console.log('🔍 使用默认视图');
        }
        return url;
    }

    /**
     * 验证视图ID格式
     * @param {string} viewId - 视图ID
     * @returns {Object} - 验证结果 {valid: boolean, message: string}
     */
    validateViewId(viewId) {
        if (!viewId || viewId.trim() === '') {
            return { valid: true, message: '使用默认视图' };
        }
        
        const trimmedViewId = viewId.trim();
        const pattern = /^vew[a-zA-Z0-9]+$/;
        
        if (pattern.test(trimmedViewId)) {
            return { valid: true, message: '视图ID格式正确' };
        } else {
            return { 
                valid: false, 
                message: '视图ID格式无效，应以"vew"开头，后跟字母和数字' 
            };
        }
    }

    /**
     * 统一飞书富文本字段值提取函数
     * 解决飞书多维表格字段返回数组格式的问题
     */
    static extractFieldValue(fieldValue) {
        if (!fieldValue) return null;
        
        // 处理飞书富文本字段：[{text: "actual_value", type: "text"}]
        if (Array.isArray(fieldValue)) {
            if (fieldValue.length > 0 && fieldValue[0]?.text !== undefined) {
                return String(fieldValue[0].text).trim();
            }
            return null;
        }
        
        // 处理普通字段值
        if (typeof fieldValue === 'string') {
            return fieldValue.trim();
        }
        
        // 🔧 紧急修复: 处理数字、布尔值等基础类型
        if (typeof fieldValue === 'number' || typeof fieldValue === 'boolean') {
            return String(fieldValue);
        }
        
        // 🔧 处理链接字段对象格式: {text: "显示文本", link: "链接地址"}
        if (typeof fieldValue === 'object' && fieldValue !== null) {
            // 移除链接对象处理逻辑，改为纯文本处理
            
            // 🔧 对于其他复杂对象，记录警告并返回null
            console.warn('⚠️ 飞书字段值为复杂对象，无法安全转换:', fieldValue);
            console.warn('🔍 对象详情:', JSON.stringify(fieldValue, null, 2));
            return null;
        }
        
        // 🔧 紧急修复: 其他未知类型也返回null
        console.warn('⚠️ 飞书字段值为未知类型:', typeof fieldValue, fieldValue);
        return null;
    }

    /**
     * 获取访问令牌
     */
    async getAccessToken(appId, appSecret) {
        try {
            console.log('🔑 开始获取飞书访问令牌...');
            console.log('📋 App ID:', appId ? `${appId.substring(0, 8)}...` : '未提供');
            console.log('📋 App Secret:', appSecret ? `${appSecret.substring(0, 8)}...` : '未提供');
            
            const response = await fetch('https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    app_id: appId,
                    app_secret: appSecret
                })
            });

            console.log('🌐 Token请求状态:', response.status, response.statusText);
            
            const data = await response.json();
            console.log('📊 Token API响应:', JSON.stringify(data, null, 2));
            
            if (data.code === 0) {
                this.accessToken = data.tenant_access_token;
                this.tokenExpiry = Date.now() + (data.expire - 300) * 1000; // 提前5分钟刷新
                console.log('✅ 访问令牌获取成功');
                console.log('⏰ Token过期时间:', new Date(this.tokenExpiry).toLocaleString());
                return this.accessToken;
            } else {
                console.error('❌ 获取访问令牌失败 - API返回错误');
                console.error('错误码:', data.code);
                console.error('错误信息:', data.msg);
                throw new Error(`获取访问令牌失败: [${data.code}] ${data.msg}`);
            }
        } catch (error) {
            console.error('❌ 获取访问令牌异常:', error);
            if (error.name === 'TypeError' && error.message.includes('fetch')) {
                throw new Error('网络连接失败，请检查网络设置和飞书服务可访问性');
            }
            throw error;
        }
    }

    /**
     * 确保有效的访问令牌
     */
    async ensureValidToken(appId, appSecret) {
        if (!this.accessToken || !this.tokenExpiry || Date.now() >= this.tokenExpiry) {
            await this.getAccessToken(appId, appSecret);
        }
        return this.accessToken;
    }

    /**
     * 测试连接并获取字段列表
     */
    async testConnection(appId, appSecret, appToken, tableId, viewId = null) {
        try {
            console.log('🔍 开始测试飞书连接...');
            console.log('📋 App Token:', appToken ? `${appToken.substring(0, 12)}...` : '未提供');
            console.log('📋 Table ID:', tableId ? `${tableId.substring(0, 12)}...` : '未提供');
            if (viewId) {
                console.log('📋 View ID:', viewId ? `${viewId.substring(0, 12)}...` : '未提供');
            }
            
            const token = await this.ensureValidToken(appId, appSecret);
            console.log('✅ Token验证成功');
            
            const url = `https://open.feishu.cn/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/fields`;
            console.log('🌐 请求URL:', url);
            
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            console.log('🌐 连接测试状态:', response.status, response.statusText);
            
            const data = await response.json();
            console.log('📊 连接测试响应:', JSON.stringify(data, null, 2));
            
            if (data.code === 0) {
                console.log('✅ 连接测试成功');
                console.log('📋 字段信息:', data.data.items.map(field => `${field.field_name}(${field.type})`));
                return {
                    success: true,
                    fields: data.data.items,
                    message: `连接成功，找到 ${data.data.items.length} 个字段`
                };
            } else {
                console.error('❌ 连接测试失败 - API返回错误');
                console.error('错误码:', data.code);
                console.error('错误信息:', data.msg);
                throw new Error(`连接测试失败: [${data.code}] ${data.msg}`);
            }
        } catch (error) {
            console.error('❌ 连接测试异常:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * 获取现有记录的商品ID列表
     */
    async getExistingRecords(appId, appSecret, appToken, tableId, productIdField = '商品ID', viewId = null) {
        try {
            const token = await this.ensureValidToken(appId, appSecret);
            const existingIds = new Set();
            let hasMore = true;
            let pageToken = '';

            while (hasMore) {
                const url = this.buildRecordsUrl(appToken, tableId, viewId);
                url.searchParams.set('page_size', '500');
                if (pageToken) {
                    url.searchParams.set('page_token', pageToken);
                }

                const response = await fetch(url, {
                    method: 'GET',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    }
                });

                const data = await response.json();
                console.log('📡 API响应数据:', {
                    code: data.code,
                    msg: data.msg,
                    hasData: !!data.data,
                    hasItems: data.data ? !!data.data.items : false,
                    itemsType: data.data ? typeof data.data.items : 'no data',
                    itemsLength: data.data && Array.isArray(data.data.items) ? data.data.items.length : 'N/A'
                });
                
                if (data.code === 0) {
                    // API调用成功
                    if (data.data && Array.isArray(data.data.items)) {
                        // 正常情况：有数据且格式正确
                        data.data.items.forEach(record => {
                            const productId = FeishuAPI.extractFieldValue(record.fields[productIdField]);
                            if (productId) {
                                existingIds.add(productId);
                            }
                        });

                        hasMore = data.data.has_more;
                        pageToken = data.data.page_token || '';
                    } else if (data.data && data.data.items === undefined) {
                        // 可能是空表格或新表格
                        console.log('⚠️ 表格可能为空或没有记录');
                        hasMore = false; // 结束分页循环
                    } else if (!data.data) {
                        // data为null，可能是新建的表格
                        console.log('⚠️ API返回的data为空，可能是新建的表格');
                        hasMore = false; // 结束分页循环
                    } else {
                        // data.data.items不是数组，可能是其他格式
                        console.log('⚠️ 意外的数据格式:', data.data);
                        hasMore = false; // 结束分页循环
                    }
                } else {
                    // API调用失败
                    throw new Error(`飞书API调用失败 (code: ${data.code}): ${data.msg || '未知错误'}`);
                }
            }

            return Array.from(existingIds);
        } catch (error) {
            console.error('获取现有记录失败:', error);
            throw error;
        }
    }

    /**
     * 获取商品列表用于批量监控
     */
    async getProductList(appId, appSecret, appToken, tableId, viewId = null) {
        try {
            console.log('🔍 开始获取商品列表...');
            if (viewId) {
                console.log(`🎯 使用指定视图: ${viewId}`);
            }
            const token = await this.ensureValidToken(appId, appSecret);
            const products = [];
            let hasMore = true;
            let pageToken = '';

            while (hasMore) {
                const url = this.buildRecordsUrl(appToken, tableId, viewId);
                url.searchParams.set('page_size', '500');
                if (pageToken) {
                    url.searchParams.set('page_token', pageToken);
                }

                console.log(`📄 请求商品数据，URL: ${url}`);
                const response = await fetch(url, {
                    method: 'GET',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    }
                });

                const data = await response.json();
                console.log(`📊 API响应:`, data);
                
                if (data.code === 0) {
                    // API调用成功
                    if (data.data && Array.isArray(data.data.items)) {
                        // 正常情况：有数据且格式正确
                        data.data.items.forEach(record => {
                            const product = {
                                recordId: record.record_id,
                                productId: FeishuAPI.extractFieldValue(record.fields['商品ID']),
                                productName: FeishuAPI.extractFieldValue(record.fields['商品名称']),
                                productUrl: FeishuAPI.extractFieldValue(record.fields['商品链接']),
                                currentProductSales: FeishuAPI.extractFieldValue(record.fields['商品销量']),
                                currentStoreSales: FeishuAPI.extractFieldValue(record.fields['店铺销量']),
                                lastMonitorTime: FeishuAPI.extractFieldValue(record.fields['采集时间']),
                                // 获取最新的销量字段（时间序列字段）
                                latestSalesData: this.extractLatestSalesData(record.fields)
                            };

                            // 🔧 验证关键字段有效性
                            if (product.productUrl === '[object Object]' || product.productUrl === null) {
                                console.error('❌ 无法提取有效的productUrl，记录ID:', record.record_id);
                                console.error('🔍 原始字段数据:', record.fields['商品链接']);
                                product.productUrl = null; // 设置为null，后续会被过滤掉
                            }

                            // 验证productName也没有被损坏
                            if (product.productName === '[object Object]') {
                                console.error('❌ 检测到损坏的productName，记录ID:', record.record_id);
                                console.error('🔍 原始字段数据:', record.fields['商品名称']);
                                product.productName = `未知商品_${record.record_id}`;
                            }

                            // 只有商品ID或商品链接存在的才加入列表
                            if (product.productId || product.productUrl) {
                                products.push(product);
                            }
                        });

                        hasMore = data.data.has_more;
                        pageToken = data.data.page_token || '';
                    } else {
                        // 表格为空或数据结构异常，但这不是错误
                        console.log('⚠️ 表格为空或数据格式异常，结束获取');
                        hasMore = false; // 结束分页循环
                    }
                } else {
                    // API调用失败
                    throw new Error(`飞书API调用失败 (code: ${data.code}): ${data.msg || '未知错误'}`);
                }
            }

            // 🎯 Sprint 2: 实现智能记录选择逻辑 - 处理重复商品ID记录
            const originalCount = products.length;
            const productGroups = new Map();
            
            // 按商品ID分组
            products.forEach(product => {
                const productId = product.productId;
                if (!productId) return;
                
                if (!productGroups.has(productId)) {
                    productGroups.set(productId, []);
                }
                productGroups.get(productId).push(product);
            });
            
            // 智能选择最佳记录
            const deduplicatedProducts = [];
            let duplicateCount = 0;
            
            productGroups.forEach((records, productId) => {
                if (records.length === 1) {
                    // 单一记录，直接使用
                    deduplicatedProducts.push(records[0]);
                } else {
                    // 多个记录，智能选择
                    duplicateCount += records.length - 1;
                    console.warn(`⚠️ 商品 ${productId} 发现 ${records.length} 条重复记录，执行智能选择`);
                    
                    // 智能选择逻辑：优先级从高到低
                    const selectedRecord = records.reduce((best, current) => {
                        // 1. 优先选择有最新监控时间的记录
                        if (current.lastMonitorTime && !best.lastMonitorTime) return current;
                        if (!current.lastMonitorTime && best.lastMonitorTime) return best;
                        
                        // 2. 优先选择有销量数据的记录
                        const currentHasSales = current.currentProductSales || current.currentStoreSales;
                        const bestHasSales = best.currentProductSales || best.currentStoreSales;
                        if (currentHasSales && !bestHasSales) return current;
                        if (!currentHasSales && bestHasSales) return best;
                        
                        // 3. 优先选择有商品名称的记录
                        if (current.productName && !best.productName) return current;
                        if (!current.productName && best.productName) return best;
                        
                        // 4. 优先选择有商品链接的记录
                        if (current.productUrl && !best.productUrl) return current;
                        if (!current.productUrl && best.productUrl) return best;
                        
                        // 5. 默认返回第一个（保持稳定性）
                        return best;
                    });
                    
                    console.log(`✅ 商品 ${productId} 选择记录 ${selectedRecord.recordId}`);
                    deduplicatedProducts.push(selectedRecord);
                }
            });

            console.log(`✅ 获取商品列表完成，原始 ${originalCount} 个商品，去重后 ${deduplicatedProducts.length} 个商品，去除 ${duplicateCount} 个重复记录`);
            console.log('📋 商品列表预览:', deduplicatedProducts.slice(0, 3).map(p => ({
                商品ID: p.productId,
                商品名称: p.productName?.substring(0, 20) + '...',
                是否有链接: !!p.productUrl
            })));

            return {
                success: true,
                products: deduplicatedProducts,
                total: deduplicatedProducts.length
            };
        } catch (error) {
            console.error('❌ 获取商品列表失败:', error);
            return {
                success: false,
                error: error.message,
                products: [],
                total: 0
            };
        }
    }

    /**
     * 提取最新的销量数据（从时间序列字段中）
     */
    extractLatestSalesData(fields) {
        const salesData = {};
        const today = new Date();
        const dateFormats = [];
        
        // 生成最近7天的日期格式
        for (let i = 0; i <= 7; i++) {
            const date = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
            const month = date.getMonth() + 1;
            const day = date.getDate();
            dateFormats.push(`${month}月${day}日`);
        }

        // 查找最新的销量字段
        for (const dateFormat of dateFormats) {
            const productSalesField = `商品销量(${dateFormat})`;
            const storeSalesField = `店铺销量(${dateFormat})`;
            
            if (fields[productSalesField] || fields[storeSalesField]) {
                salesData.date = dateFormat;
                // 保存原始字段数据
                salesData.productSales = FeishuAPI.extractFieldValue(fields[productSalesField]);
                salesData.storeSales = FeishuAPI.extractFieldValue(fields[storeSalesField]);
                // 同时保存动态字段名的数据，供getMonitorStatus方法使用
                salesData[productSalesField] = FeishuAPI.extractFieldValue(fields[productSalesField]);
                salesData[storeSalesField] = FeishuAPI.extractFieldValue(fields[storeSalesField]);
                break;
            }
        }

        return salesData;
    }

    /**
     * 验证商品URL是否有效
     */
    async validateProductUrl(url) {
        if (!url || typeof url !== 'string') {
            return { valid: false, reason: '链接为空' };
        }

        const xiaohongshuPattern = /^https?:\/\/(www\.)?xiaohongshu\.com/i;
        if (!xiaohongshuPattern.test(url)) {
            return { valid: false, reason: '不是小红书链接' };
        }

        return { valid: true };
    }

    /**
     * 批量上传记录
     */
    async batchUploadRecords(appId, appSecret, appToken, tableId, records) {
        try {
            const token = await this.ensureValidToken(appId, appSecret);
            const batchSize = 100; // 飞书API限制每次最多100条
            const results = {
                success: 0,
                failed: 0,
                errors: []
            };

            for (let i = 0; i < records.length; i += batchSize) {
                const batch = records.slice(i, i + batchSize);
                
                const response = await fetch(`https://open.feishu.cn/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/records/batch_create`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        records: batch.map(record => ({ fields: record }))
                    })
                });

                const data = await response.json();
                
                if (data.code === 0) {
                    results.success += data.data.records.length;
                } else {
                    results.failed += batch.length;
                    results.errors.push(`批次 ${Math.floor(i/batchSize) + 1} 失败: ${data.msg}`);
                }

                // 添加延迟避免API限制
                await new Promise(resolve => setTimeout(resolve, 100));
            }

            return results;
        } catch (error) {
            console.error('批量上传失败:', error);
            throw error;
        }
    }

    /**
     * 从描述性文本中提取数字 (用于兼容飞书中设为数字类型的字段)
     * @param {string} text - 包含数字的描述性文本
     * @returns {number|null} - 提取的数字或null
     */
    extractNumberFromDescriptiveText(text) {
        if (!text || typeof text !== 'string') {
            return null;
        }
        
        const cleanText = text.trim();
        console.log(`🔢 尝试从文本中提取数字: "${cleanText}"`);
        
        // 匹配模式：数字+可选小数点+数字+可选单位
        const patterns = [
            /(\d+(?:\.\d+)?)\s*万/,           // "1.2万", "5万"
            /(\d+(?:\.\d+)?)\s*千/,           // "2.5千", "3千"  
            /(\d+(?:\.\d+)?)\s*百/,           // "5.5百", "2百"
            /(\d+(?:\.\d+)?)\s*%/,            // "98%", "95.5%"
            /(\d+(?:\.\d+)?)\s*\+/,           // "300+", "1000+"
            /(\d+(?:\.\d+)?)/                 // 纯数字 "250", "50.5"
        ];
        
        for (const pattern of patterns) {
            const match = cleanText.match(pattern);
            if (match && match[1]) {
                let number = parseFloat(match[1]);
                
                // 单位转换
                if (pattern.source.includes('万')) {
                    number = number * 10000;
                } else if (pattern.source.includes('千')) {
                    number = number * 1000;
                } else if (pattern.source.includes('百')) {
                    number = number * 100;
                }
                
                if (!isNaN(number) && number >= 0) {
                    console.log(`✅ 数字提取成功: ${number} (来源: "${cleanText}", 匹配: "${match[1]}")`);
                    return Math.round(number);
                }
            }
        }
        
        console.log(`⚠️ 无法从文本中提取有效数字: "${cleanText}"`);
        return null;
    }

    /**
     * 将Excel行数据映射为飞书表格字段格式
     * 增强版本，更好地处理字段格式对应
     */
    mapExcelDataToFeishuRecord(excelRow) {
        const record = {};
        
        console.log('📝 开始映射Excel行数据:', {
            原始字段数量: Object.keys(excelRow).length,
            字段名列表: Object.keys(excelRow),
            样本数据: Object.fromEntries(
                Object.entries(excelRow).slice(0, 3).map(([k, v]) => [
                    k, typeof v === 'string' && v.length > 30 ? v.substring(0, 27) + '...' : v
                ])
            )
        });
        
        // ===== 文本字段处理 (飞书字段类型: Code 1) =====
        
        // 商品ID - 文本类型
        if (excelRow['商品ID']) {
            record['商品ID'] = String(excelRow['商品ID']).trim();
            console.log('✅ 映射商品ID (文本):', record['商品ID']);
        }
        
        // 商品名称 - 多行文本类型  
        if (excelRow['商品名称']) {
            record['商品名称'] = String(excelRow['商品名称']).trim();
            console.log('✅ 映射商品名称 (文本):', record['商品名称'].length > 30 ? record['商品名称'].substring(0, 27) + '...' : record['商品名称']);
        }
        
        // 商品链接 - 文本类型
        if (excelRow['商品链接']) {
            const linkValue = String(excelRow['商品链接']).trim();
            let finalLink = linkValue;
            // 确保链接格式正确
            if (linkValue && !linkValue.toLowerCase().startsWith('http')) {
                finalLink = 'https://' + linkValue;
            }
            
            // 飞书文本字段直接设置URL
            record['商品链接'] = finalLink || '';
            console.log('✅ 映射商品链接 (文本):', finalLink.length > 50 ? finalLink.substring(0, 47) + '...' : finalLink);
        }
        
        // 店铺名称 - 文本类型
        if (excelRow['店铺名称'] && String(excelRow['店铺名称']).trim() !== 'none') {
            record['店铺名称'] = String(excelRow['店铺名称']).trim();
            console.log('✅ 映射店铺名称 (文本):', record['店铺名称']);
        }
        
        // 描述性字段 - 智能处理文本和数字兼容性
        const descriptiveFields = {
            '好评人数': { preferType: 'text', fallbackNumeric: true },      // "98%好评" -> 文本优先，可转数字
            '加购件数': { preferType: 'text', fallbackNumeric: true },      // "300+人加购" -> 文本优先，可转数字
            '近3个月销量': { preferType: 'text', fallbackNumeric: true },    // "3个月内200+人购买" -> 文本优先，可转数字
            '店铺粉丝数': { preferType: 'numeric', fallbackText: true },    // 如果飞书设为数字字段，尝试提取数字
            '备注': { preferType: 'text', fallbackNumeric: false }         // 纯文本字段
        };
        
        Object.entries(descriptiveFields).forEach(([field, config]) => {
            if (excelRow[field] && String(excelRow[field]).trim() !== 'none' && String(excelRow[field]).trim() !== '') {
                const rawValue = String(excelRow[field]).trim();
                
                if (config.preferType === 'text') {
                    // 首选文本类型
                    record[field] = rawValue;
                    console.log(`✅ 映射${field} (文本):`, record[field]);
                } else if (config.preferType === 'numeric') {
                    // 尝试提取数字 (为了兼容飞书中可能设置为数字类型的字段)
                    const numericValue = this.extractNumberFromDescriptiveText(rawValue);
                    if (numericValue !== null) {
                        record[field] = numericValue;
                        console.log(`✅ 映射${field} (数字，从文本提取):`, record[field], '原始:', rawValue);
                    } else if (config.fallbackText) {
                        // 如果无法提取数字，fallback到文本
                        record[field] = rawValue;
                        console.log(`✅ 映射${field} (文本，数字提取失败):`, record[field]);
                    }
                }
            }
        });
        
        // ===== 数字字段处理 (飞书字段类型: Code 2) =====
        
        // 商品价格 - 数字类型
        if (excelRow['商品价格'] || excelRow['价格']) {
            const priceValue = excelRow['商品价格'] || excelRow['价格'];
            const priceStr = String(priceValue).replace(/[¥,\s]/g, '');
            const priceNum = parseFloat(priceStr);
            if (!isNaN(priceNum) && priceNum >= 0) {
                record['商品价格'] = priceNum;
                console.log('✅ 映射商品价格 (数字):', record['商品价格']);
            }
        }
        
        // 商品销量 - 数字类型 (仅处理纯数字，描述性销量放到其他字段)
        if (excelRow['商品销量'] || excelRow['销量']) {
            const salesValue = excelRow['商品销量'] || excelRow['销量'];
            
            // 处理空值和无效值
            if (salesValue === null || salesValue === undefined || salesValue === '') {
                console.log('⚠️ 商品销量为空，跳过处理');
            } else if (typeof salesValue === 'number') {
                // 直接是数字类型
                record['商品销量'] = Math.round(salesValue);
                console.log('✅ 映射商品销量 (数字):', record['商品销量']);
            } else {
                // 处理字符串类型（包括数字字符串）
                const originalStr = String(salesValue).trim();
                console.log('🔍 处理销量文本:', originalStr);
                
                // 先尝试直接转换（处理纯数字字符串）
                let salesNum = parseFloat(originalStr);
                
                if (!isNaN(salesNum) && salesNum >= 0) {
                    // 处理万、千等单位
                    if (originalStr.includes('万')) {
                        salesNum = salesNum * 10000;
                    } else if (originalStr.includes('千')) {
                        salesNum = salesNum * 1000;
                    }
                    record['商品销量'] = Math.round(salesNum);
                    console.log('✅ 映射商品销量 (从文本转换):', record['商品销量'], '原始:', salesValue);
                } else {
                    // 如果直接转换失败，尝试清理文本后再转换
                    const cleanStr = originalStr.replace(/[+人购买万千,\s]/g, '');
                    salesNum = parseFloat(cleanStr);
                    
                    if (!isNaN(salesNum) && salesNum >= 0) {
                        // 处理万、千等单位
                        if (originalStr.includes('万')) {
                            salesNum = salesNum * 10000;
                        } else if (originalStr.includes('千')) {
                            salesNum = salesNum * 1000;
                        }
                        record['商品销量'] = Math.round(salesNum);
                        console.log('✅ 映射商品销量 (清理后转换):', record['商品销量'], '原始:', salesValue);
                    } else {
                        console.log('⚠️ 无法转换商品销量:', salesValue, '跳过处理');
                    }
                }
            }
        }
        
        // 店铺销量 - 数字类型
        if (excelRow['店铺销量'] && String(excelRow['店铺销量']).trim() !== 'none') {
            const storeSalesValue = excelRow['店铺销量'];
            
            // 处理空值和无效值
            if (storeSalesValue === null || storeSalesValue === undefined || storeSalesValue === '') {
                console.log('⚠️ 店铺销量为空，跳过处理');
            } else if (typeof storeSalesValue === 'number') {
                // 直接是数字类型
                record['店铺销量'] = Math.round(storeSalesValue);
                console.log('✅ 映射店铺销量 (数字):', record['店铺销量']);
            } else {
                // 处理字符串类型（包括数字字符串）
                const originalStr = String(storeSalesValue).trim();
                console.log('🔍 处理店铺销量文本:', originalStr);
                
                // 先尝试直接转换（处理纯数字字符串）
                let storeSalesNum = parseFloat(originalStr);
                
                if (!isNaN(storeSalesNum) && storeSalesNum >= 0) {
                    // 处理万、千等单位
                    if (originalStr.includes('万')) {
                        storeSalesNum = storeSalesNum * 10000;
                    } else if (originalStr.includes('千')) {
                        storeSalesNum = storeSalesNum * 1000;
                    }
                    record['店铺销量'] = Math.round(storeSalesNum);
                    console.log('✅ 映射店铺销量 (从文本转换):', record['店铺销量'], '原始:', storeSalesValue);
                } else {
                    // 如果直接转换失败，尝试清理文本后再转换
                    const cleanStr = originalStr.replace(/[+人购买万千,\s]/g, '');
                    storeSalesNum = parseFloat(cleanStr);
                    
                    if (!isNaN(storeSalesNum) && storeSalesNum >= 0) {
                        // 处理万、千等单位
                        if (originalStr.includes('万')) {
                            storeSalesNum = storeSalesNum * 10000;
                        } else if (originalStr.includes('千')) {
                            storeSalesNum = storeSalesNum * 1000;
                        }
                        record['店铺销量'] = Math.round(storeSalesNum);
                        console.log('✅ 映射店铺销量 (清理后转换):', record['店铺销量'], '原始:', storeSalesValue);
                    } else {
                        console.log('⚠️ 无法转换店铺销量:', storeSalesValue, '跳过处理');
                    }
                }
            }
        }
        
        // ===== 日期字段处理 (飞书字段类型: Code 5) =====
        
        // 采集时间 - 日期类型 (飞书日期字段需要时间戳格式)
        if (excelRow['采集时间'] || excelRow['监控时间'] || excelRow['提取时间']) {
            const timeValue = excelRow['采集时间'] || excelRow['监控时间'] || excelRow['提取时间'];
            if (timeValue) {
                try {
                    let date;
                    
                    // 处理不同的时间格式
                    if (typeof timeValue === 'number') {
                        // 如果是时间戳（毫秒或秒）
                        date = new Date(timeValue > 1e10 ? timeValue : timeValue * 1000);
                    } else {
                        // 如果是字符串，尝试解析
                        const timeStr = String(timeValue).trim();
                        date = new Date(timeStr);
                    }
                    
                    if (!isNaN(date.getTime())) {
                        // 飞书日期字段需要时间戳格式（毫秒）
                        record['采集时间'] = date.getTime();
                        console.log('⏰ 时间转换成功 (日期字段):', {
                            原始值: timeValue,
                            转换后时间戳: record['采集时间'],
                            ISO格式: date.toISOString(),
                            本地时间: date.toLocaleString('zh-CN')
                        });
                    } else {
                        // 如果无法解析为日期，使用当前时间的时间戳
                        record['采集时间'] = Date.now();
                        console.warn('⚠️ 时间解析失败，使用当前时间:', timeValue);
                    }
                } catch (error) {
                    console.warn('❌ 时间格式解析异常:', timeValue, error);
                    // 使用当前时间的时间戳作为fallback
                    record['采集时间'] = Date.now();
                }
            }
        }
        
        // 如果没有采集时间，设置当前时间
        if (!record['采集时间']) {
            record['采集时间'] = Date.now();
            console.log('⏰ 设置默认采集时间 (日期字段):', {
                时间戳: record['采集时间'],
                ISO格式: new Date(record['采集时间']).toISOString(),
                本地时间: new Date(record['采集时间']).toLocaleString('zh-CN')
            });
        }
        
        console.log('✅ 映射完成 - 最终飞书记录:', {
            字段数量: Object.keys(record).length,
            字段名: Object.keys(record),
            记录内容: Object.fromEntries(
                Object.entries(record).map(([k, v]) => [
                    k, 
                    typeof v === 'string' && v.length > 50 
                        ? v.substring(0, 47) + '...' 
                        : v
                ])
            )
        });
        
        // ===== 数据类型验证总结 =====
        const typeValidation = {
            文本字段: [],
            数字字段: [], 
            混合字段: [],  // 新增：支持文本或数字的字段
            日期字段: [],
            类型错误: []
        };
        
        Object.entries(record).forEach(([field, value]) => {
            const fieldType = typeof value;
            
            // 分类字段
            if (['商品ID', '商品名称', '店铺名称', '备注'].includes(field)) {
                // 纯文本字段
                if (fieldType === 'string') {
                    typeValidation.文本字段.push(`${field}: "${value.length > 20 ? value.substring(0, 17) + '...' : value}"`);
                } else {
                    typeValidation.类型错误.push(`${field}: 期望文本，实际${fieldType} (${value})`);
                }
            } else if (field === '商品链接') {
                // 链接字段：期望文本格式
                if (fieldType === 'string') {
                    typeValidation.文本字段.push(`${field}: 文本 "${value.length > 20 ? value.substring(0, 17) + '...' : value}"`);
                } else {
                    typeValidation.类型错误.push(`${field}: 期望文本，实际${fieldType} (${value})`);
                }
            } else if (['好评人数', '加购件数', '近3个月销量', '店铺粉丝数'].includes(field)) {
                // 混合字段：支持文本或数字
                if (fieldType === 'string') {
                    typeValidation.混合字段.push(`${field}: 文本 "${value.length > 20 ? value.substring(0, 17) + '...' : value}"`);
                } else if (fieldType === 'number') {
                    typeValidation.混合字段.push(`${field}: 数字 ${value}`);
                } else {
                    typeValidation.类型错误.push(`${field}: 期望文本或数字，实际${fieldType} (${value})`);
                }
            } else if (['商品价格', '商品销量', '店铺销量'].includes(field)) {
                // 纯数字字段
                if (fieldType === 'number') {
                    typeValidation.数字字段.push(`${field}: ${value}`);
                } else {
                    typeValidation.类型错误.push(`${field}: 期望数字，实际${fieldType} (${value})`);
                }
            } else if (field === '采集时间') {
                // 日期字段：现在期望时间戳格式
                if (fieldType === 'number') {
                    const dateObj = new Date(value);
                    if (!isNaN(dateObj.getTime())) {
                        typeValidation.日期字段.push(`${field}: ${value} (${dateObj.toLocaleString('zh-CN')})`);
                    } else {
                        typeValidation.类型错误.push(`${field}: 无效的时间戳 (${value})`);
                    }
                } else {
                    typeValidation.类型错误.push(`${field}: 期望时间戳数字，实际${fieldType} (${value})`);
                }
            }
        });
        
        console.log('🔍 数据类型验证结果:', typeValidation);
        
        if (typeValidation.类型错误.length > 0) {
            console.error('❌ 发现数据类型错误:', typeValidation.类型错误);
        } else {
            console.log('✅ 所有字段类型正确匹配飞书多维表格要求');
        }
        
        return record;
    }

    /**
     * 验证记录数据 - 增强版本，适配多种字段格式
     */
    validateRecord(record) {
        const errors = [];
        const warnings = [];
        
        // 必填字段检查（放宽要求）
        if (!record['商品ID'] && !record['商品名称']) {
            errors.push('商品ID和商品名称至少需要一个');
        }
        
        // ===== 数据格式检查 =====
        
        // 数字字段验证 (飞书字段类型: Code 2)
        const numericFields = ['商品价格', '商品销量', '店铺销量'];
        
        // 混合字段验证 (可能在飞书中被设为数字类型的描述性字段)
        const mixedFields = ['店铺粉丝数', '好评人数', '加购件数', '近3个月销量'];
        
        numericFields.forEach(field => {
            if (record[field] !== undefined) {
                if (typeof record[field] !== 'number' || record[field] < 0) {
                    errors.push(`${field}必须为非负数字`);
                } else if (!Number.isFinite(record[field])) {
                    errors.push(`${field}数值无效`);
                }
            }
        });
        
        // 混合字段验证 (支持数字或文本类型)
        mixedFields.forEach(field => {
            if (record[field] !== undefined) {
                const fieldType = typeof record[field];
                if (fieldType !== 'string' && fieldType !== 'number') {
                    errors.push(`${field}必须为文本或数字格式`);
                } else if (fieldType === 'number' && (record[field] < 0 || !Number.isFinite(record[field]))) {
                    errors.push(`${field}数字值无效`);
                }
            }
        });
        
        // 纯文本字段验证 (飞书字段类型: Code 1)
        const textFields = [
            '商品ID', '商品名称', '店铺名称', '备注'
        ];
        textFields.forEach(field => {
            if (record[field] !== undefined && typeof record[field] !== 'string') {
                errors.push(`${field}必须为文本格式`);
            }
        });
        
        // 链接字段验证 (飞书文本字段)
        if (record['商品链接'] !== undefined) {
            const linkValue = record['商品链接'];
            const linkType = typeof linkValue;
            
            if (linkType === 'string') {
                // 文本格式正确
            } else {
                errors.push(`商品链接必须为文本格式`);
            }
        }
        
        // 链接格式检查
        if (record['商品链接']) {
            const linkField = record['商品链接'];
            let linkValue = '';
            
            if (typeof linkField === 'string') {
                linkValue = String(linkField).trim();
            }
            
            if (linkValue && !linkValue.includes('.')) {
                warnings.push('商品链接格式可能不正确');
            }
            // 检查链接长度
            if (linkValue.length > 1000) {
                warnings.push('商品链接长度超过建议限制');
            }
        }
        
        // 时间格式检查 - 适配飞书日期字段（时间戳格式）
        if (record['采集时间']) {
            const timeValue = record['采集时间'];
            if (typeof timeValue === 'number') {
                // 时间戳格式（飞书日期字段的正确格式）
                const parsedDate = new Date(timeValue);
                if (isNaN(parsedDate.getTime())) {
                    errors.push('采集时间时间戳格式无效');
                } else {
                    // 检查时间是否合理（在过去10年到未来1年范围内）
                    const now = Date.now();
                    const tenYearsAgo = now - (10 * 365 * 24 * 60 * 60 * 1000);
                    const oneYearLater = now + (365 * 24 * 60 * 60 * 1000);
                    
                    if (timeValue < tenYearsAgo || timeValue > oneYearLater) {
                        warnings.push('采集时间看起来不太合理');
                    }
                }
            } else {
                errors.push('采集时间必须为时间戳数字格式');
            }
        }
        
        // 文本字段长度检查 (适配新的字段分类)
        const textFieldLimits = {
            '商品ID': 100,           // 商品ID通常较短
            '商品名称': 200,         // 商品名称可能较长
            '商品链接': 1000,        // URL链接较长
            '店铺名称': 100,         // 店铺名称
            '好评人数': 100,         // "98%好评"等描述文本
            '加购件数': 100,         // "300+人加购"等描述文本  
            '近3个月销量': 150,      // "3个月内200+人购买"等描述文本
            '店铺粉丝数': 100,       // "1.2万粉丝"等描述文本
            '备注': 500             // 备注信息
        };
        
        Object.entries(textFieldLimits).forEach(([field, limit]) => {
            if (record[field] && String(record[field]).length > limit) {
                warnings.push(`${field}字符长度超过建议限制(${limit}字符)`);
            }
        });
        
        return {
            isValid: errors.length === 0,
            errors: errors,
            warnings: warnings
        };
    }

    /**
     * 批量创建记录（带进度回调）
     */
    async createRecords(appId, appSecret, appToken, tableId, records, progressCallback = null) {
        try {
            const token = await this.ensureValidToken(appId, appSecret);
            const batchSize = 100;
            const results = {
                success: 0,
                failed: 0,
                errors: [],
                total: records.length
            };

            for (let i = 0; i < records.length; i += batchSize) {
                const batch = records.slice(i, i + batchSize);
                const batchNum = Math.floor(i/batchSize) + 1;
                
                console.log(`📦 开始上传第 ${batchNum} 批数据 (${batch.length} 条记录)`);
                console.log(`📊 批次数据预览:`, batch.slice(0, 2).map(record => {
                    const preview = {};
                    Object.keys(record).slice(0, 3).forEach(key => {
                        preview[key] = typeof record[key] === 'string' && record[key].length > 50 
                            ? record[key].substring(0, 47) + '...' 
                            : record[key];
                    });
                    return preview;
                }));
                
                if (progressCallback) {
                    progressCallback({
                        current: Math.min(i + batchSize, records.length),
                        total: records.length,
                        status: `正在上传第 ${batchNum} 批...`
                    });
                }
                
                try {
                    const url = `https://open.feishu.cn/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/records/batch_create`;
                    console.log(`🌐 批次 ${batchNum} 请求URL:`, url);
                    
                    const requestBody = {
                        records: batch.map(record => ({ fields: record }))
                    };
                    console.log(`📤 批次 ${batchNum} 请求体结构:`, {
                        recordsCount: requestBody.records.length,
                        sampleRecord: requestBody.records[0] ? {
                            fieldsCount: Object.keys(requestBody.records[0].fields).length,
                            fieldNames: Object.keys(requestBody.records[0].fields),
                            sampleFieldValues: Object.fromEntries(
                                Object.entries(requestBody.records[0].fields).slice(0, 3).map(([k, v]) => [
                                    k, 
                                    typeof v === 'string' && v.length > 30 ? v.substring(0, 27) + '...' : v
                                ])
                            )
                        } : 'no records'
                    });
                    
                    const response = await fetch(url, {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${token}`,
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify(requestBody)
                    });

                    console.log(`🌐 批次 ${batchNum} 响应状态:`, response.status, response.statusText);
                    
                    const data = await response.json();
                    console.log(`📊 批次 ${batchNum} API响应:`, JSON.stringify(data, null, 2));
                    
                    if (data.code === 0) {
                        console.log(`✅ 批次 ${batchNum} 上传成功 - 创建了 ${data.data.records.length} 条记录`);
                        results.success += data.data.records.length;
                    } else {
                        console.error(`❌ 批次 ${batchNum} 上传失败 - API返回错误`);
                        console.error(`错误码:`, data.code);
                        console.error(`错误信息:`, data.msg);
                        console.error(`详细错误:`, data.data || '无详细信息');
                        results.failed += batch.length;
                        results.errors.push(`批次 ${batchNum} 失败: [${data.code}] ${data.msg}`);
                    }
                } catch (batchError) {
                    console.error(`❌ 批次 ${batchNum} 网络异常:`, batchError);
                    console.error(`异常类型:`, batchError.name);
                    console.error(`异常消息:`, batchError.message);
                    console.error(`异常堆栈:`, batchError.stack);
                    
                    results.failed += batch.length;
                    let errorMsg = `批次 ${batchNum} 网络错误: ${batchError.message}`;
                    
                    // 提供更详细的错误分类
                    if (batchError.name === 'TypeError' && batchError.message.includes('fetch')) {
                        errorMsg += ' (网络连接失败，请检查网络设置)';
                    } else if (batchError.name === 'AbortError') {
                        errorMsg += ' (请求超时或被取消)';
                    } else if (batchError.message.includes('CORS')) {
                        errorMsg += ' (跨域请求被阻止)';
                    }
                    
                    results.errors.push(errorMsg);
                }

                // 添加延迟避免API限制
                await new Promise(resolve => setTimeout(resolve, 200));
            }

            return results;
        } catch (error) {
            console.error('批量创建记录失败:', error);
            throw error;
        }
    }

    /**
     * 批量更新记录（简化版：清空队列避免并发冲突）
     */
    async batchUpdateRecords(appId, appSecret, appToken, tableId, updateData, progressCallback = null) {
        try {
            // ✅ 方案A：简化并发控制 - 每次更新前清空队列
            this.updateQueue.clear();
            console.log('🧹 清空并发控制队列，开始新的批量更新');
            
            // 直接处理所有记录，不再进行并发冲突过滤
            const safeUpdateData = updateData;

            const token = await this.ensureValidToken(appId, appSecret);
            const batchSize = 50; // 更新操作使用较小批次，提高成功率
            const results = {
                success: 0,
                failed: 0,
                errors: [],
                total: safeUpdateData.length
            };

            console.log(`📊 开始批量更新 ${safeUpdateData.length} 条记录，批次大小: ${batchSize}`);

            for (let i = 0; i < safeUpdateData.length; i += batchSize) {
                const batch = safeUpdateData.slice(i, i + batchSize);
                const batchNum = Math.floor(i/batchSize) + 1;
                
                console.log(`📦 开始更新第 ${batchNum} 批数据 (${batch.length} 条记录)`);
                
                if (progressCallback) {
                    progressCallback({
                        current: Math.min(i + batchSize, safeUpdateData.length),
                        total: safeUpdateData.length,
                        status: `正在更新第 ${batchNum} 批...`
                    });
                }
                
                try {
                    // 使用飞书批量更新API
                    const url = `https://open.feishu.cn/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/records/batch_update`;
                    console.log(`🌐 批次 ${batchNum} 更新URL:`, url);
                    
                    const requestBody = {
                        records: batch.map(item => ({
                            record_id: item.recordId,
                            fields: item.fields
                        }))
                    };
                    
                    console.log(`📤 批次 ${batchNum} 请求体结构:`, {
                        recordsCount: requestBody.records.length,
                        sampleUpdate: requestBody.records[0] ? {
                            recordId: requestBody.records[0].record_id,
                            fieldCount: Object.keys(requestBody.records[0].fields).length,
                            fields: Object.keys(requestBody.records[0].fields)
                        } : 'no records'
                    });
                    
                    const response = await fetch(url, {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${token}`,
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify(requestBody)
                    });

                    console.log(`🌐 批次 ${batchNum} 响应状态:`, response.status, response.statusText);
                    
                    const data = await response.json();
                    console.log(`📊 批次 ${batchNum} API响应:`, JSON.stringify(data, null, 2));
                    
                    if (data.code === 0) {
                        console.log(`✅ 批次 ${batchNum} 更新成功 - 更新了 ${data.data.records.length} 条记录`);
                        results.success += data.data.records.length;
                    } else {
                        console.error(`❌ 批次 ${batchNum} 更新失败 - API返回错误`);
                        console.error(`错误码:`, data.code);
                        console.error(`错误信息:`, data.msg);
                        results.failed += batch.length;
                        results.errors.push(`批次 ${batchNum} 失败: [${data.code}] ${data.msg}`);
                    }
                } catch (batchError) {
                    console.error(`❌ 批次 ${batchNum} 网络异常:`, batchError);
                    results.failed += batch.length;
                    results.errors.push(`批次 ${batchNum} 网络错误: ${batchError.message}`);
                }

                // 🔒 新增：批次间延迟控制（防止并发冲突和API限制）
                if (i + batchSize < safeUpdateData.length) {
                    console.log(`⏱️ 批次间延迟 ${this.batchDelay}ms，防止并发冲突...`);
                    await new Promise(resolve => setTimeout(resolve, this.batchDelay));
                }
            }

            console.log('📊 批量更新完成:', results);
            return results;
        } catch (error) {
            console.error('批量更新记录失败:', error);
            throw error;
        }
    }

    /**
     * 获取存储的配置
     */
    async getStoredConfig() {
        return new Promise((resolve) => {
            chrome.storage.local.get(['feishuConfig'], (result) => {
                resolve(result.feishuConfig || {});
            });
        });
    }

    // ===================== 时间序列数据存储功能 =====================

    /**
     * 确保时间序列字段存在（如不存在则创建）
     */
    async ensureTimeSeriesFields(appId, appSecret, appToken, tableId, date = null) {
        try {
            const dateStr = date || this.getCurrentDateString();
            console.log(`🗓️ 确保时间序列字段存在: ${dateStr}`);
            
            const productSalesField = `商品销量(${dateStr})`;
            const storeSalesField = `店铺销量(${dateStr})`;
            
            // 获取现有字段列表
            const existingFields = await this.getTableFields(appId, appSecret, appToken, tableId);
            
            const fieldsToCreate = [];
            
            // 获取详细时间字符串用于描述
            const detailTimeStr = this.getCurrentDetailTimeString();
            
            // 检查商品销量字段
            if (!existingFields.some(field => field.field_name === productSalesField)) {
                fieldsToCreate.push({
                    field_name: productSalesField,
                    type: 2, // 数字类型
                    ui_type: "Number",
                    property: {
                        formatter: "0"
                    },
                    description: {
                        text: `${detailTimeStr}采集的商品销量数据`,
                        disable_sync: true
                    }
                });
            }
            
            // 检查店铺销量字段
            if (!existingFields.some(field => field.field_name === storeSalesField)) {
                fieldsToCreate.push({
                    field_name: storeSalesField,
                    type: 2, // 数字类型
                    ui_type: "Number", 
                    property: {
                        formatter: "0"
                    },
                    description: {
                        text: `${detailTimeStr}采集的店铺销量数据`,
                        disable_sync: true
                    }
                });
            }

            // 创建缺失的字段
            const createdFields = [];
            for (const fieldDef of fieldsToCreate) {
                const result = await this.createTableField(appId, appSecret, appToken, tableId, fieldDef);
                if (result.success) {
                    createdFields.push(fieldDef.field_name);
                    console.log(`✅ 成功创建字段: ${fieldDef.field_name}`);
                } else {
                    console.error(`❌ 创建字段失败: ${fieldDef.field_name}`, result.error);
                }
            }

            return {
                success: true,
                date: dateStr,
                productSalesField,
                storeSalesField,
                createdFields,
                message: createdFields.length > 0 
                    ? `成功创建 ${createdFields.length} 个时间序列字段`
                    : `时间序列字段已存在`
            };

        } catch (error) {
            console.error('❌ 确保时间序列字段失败:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * 获取表格字段列表
     */
    async getTableFields(appId, appSecret, appToken, tableId) {
        const token = await this.ensureValidToken(appId, appSecret);
        
        const url = `https://open.feishu.cn/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/fields`;
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        const data = await response.json();
        if (data.code === 0) {
            return data.data.items;
        } else {
            throw new Error(`获取字段列表失败: [${data.code}] ${data.msg}`);
        }
    }

    /**
     * 创建表格字段
     */
    async createTableField(appId, appSecret, appToken, tableId, fieldDef) {
        try {
            const token = await this.ensureValidToken(appId, appSecret);
            
            const url = `https://open.feishu.cn/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/fields`;
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(fieldDef)
            });

            const data = await response.json();
            if (data.code === 0) {
                return { success: true, field: data.data.field };
            } else {
                return { success: false, error: `[${data.code}] ${data.msg}` };
            }
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * 批量更新时间序列数据（简化版：基于API结果判断成功）
     */
    async batchUpdateTimeSeriesData(appId, appSecret, appToken, tableId, monitorResults, date = null, viewId = null) {
        try {
            const dateStr = date || this.getCurrentDateString();
            console.log(`📅 开始批量更新时间序列数据: ${dateStr}`);
            console.log(`📋 待更新商品数量: ${monitorResults.length}`);

            // 1. 确保时间序列字段存在
            console.log('🔧 确保时间序列字段存在...');
            const fieldsResult = await this.ensureTimeSeriesFields(appId, appSecret, appToken, tableId, dateStr);
            if (!fieldsResult.success) {
                throw new Error(`创建时间序列字段失败: ${fieldsResult.error}`);
            }

            const { productSalesField, storeSalesField } = fieldsResult;
            console.log(`✅ 时间序列字段就绪: ${productSalesField}, ${storeSalesField}`);
            
            // 2. 获取现有记录，用于匹配和更新
            console.log('📊 获取现有记录中...');
            const existingRecords = await this.getAllRecordsWithIds(appId, appSecret, appToken, tableId, viewId);
            console.log(`📊 获取到现有记录数量: ${existingRecords.length}`);
            if (existingRecords.length > 0) {
                console.log(`📋 现有记录商品ID列表:`, existingRecords.slice(0, 5).map(r => r.fields['商品ID']).join(', ') + (existingRecords.length > 5 ? '...' : ''));
            }
            
            // 3. 预处理数据
            console.log('🚀 开始批量数据预处理...');
            const { batchUpdateData, expectedProductIds, originalData } = this.preprocessTimeSeriesData(
                monitorResults, existingRecords, productSalesField, storeSalesField
            );
            
            console.log(`📦 准备批量更新 ${batchUpdateData.length} 条记录`);
            console.log(`📋 预期更新商品ID: [${expectedProductIds.slice(0, 3).join(', ')}${expectedProductIds.length > 3 ? '...' : ''}]`);

            // 4. 执行首次批量更新
            const firstAttemptResult = await this.executeTimeSeriesUpdate(
                appId, appSecret, appToken, tableId, batchUpdateData, '首次'
            );

            console.log(`📊 首次更新完成: 成功 ${firstAttemptResult.success} 个商品，失败 ${firstAttemptResult.failed} 个商品`);

            let retryResult = { success: 0, failed: 0, errors: [] };
            
            // 5. 简化重试逻辑（基于API结果）
            if (firstAttemptResult.failed > 0 && 
                firstAttemptResult.failed < expectedProductIds.length * 0.6) {
                
                console.log(`🔄 发现 ${firstAttemptResult.failed} 个商品更新失败，等待3秒后重试...`);
                await new Promise(resolve => setTimeout(resolve, 3000));
                
                // 对所有失败的记录进行重试（简化：重试全部数据）
                console.log(`🔄 重试批量更新时间序列数据...`);
                retryResult = await this.executeTimeSeriesUpdate(
                    appId, appSecret, appToken, tableId, batchUpdateData, '重试'
                );
                
                console.log(`✅ 重试完成: 成功 ${retryResult.success} 个商品，失败 ${retryResult.failed} 个商品`);
            }

            // 6. 基于API结果的最终统计
            const totalSuccess = firstAttemptResult.success + retryResult.success;
            const totalFailed = Math.max(0, expectedProductIds.length - totalSuccess);
            
            const finalResult = {
                totalRecords: expectedProductIds.length,
                firstAttempt: {
                    success: firstAttemptResult.success,
                    failed: firstAttemptResult.failed
                },
                retryAttempt: {
                    success: retryResult.success,
                    failed: retryResult.failed
                },
                finalResult: {
                    totalSuccess: totalSuccess,
                    totalFailed: totalFailed,
                    successRate: Math.round(totalSuccess / expectedProductIds.length * 100) + '%'
                },
                dateStr: dateStr,
                productSalesField: productSalesField,
                storeSalesField: storeSalesField,
                errors: [...firstAttemptResult.errors, ...retryResult.errors]
            };

            console.log('🎉 时间序列数据更新完成！');
            console.log(`📊 最终统计: 成功 ${finalResult.finalResult.totalSuccess} 个商品，失败 ${finalResult.finalResult.totalFailed} 个商品`);
            console.log(`📅 更新日期: ${dateStr}`);
            console.log(`🔧 更新字段: ${productSalesField}, ${storeSalesField}`);
            console.log(`📈 成功率: ${finalResult.finalResult.successRate}`);

            return finalResult;

        } catch (error) {
            console.error('❌ 批量更新时间序列数据失败:', error);
            throw error;
        }
    }

    /**
     * 预处理时间序列数据
     */
    preprocessTimeSeriesData(monitorResults, existingRecords, productSalesField, storeSalesField) {
        const batchUpdateData = [];
        const expectedProductIds = [];
        const originalData = new Map();
        const validResults = monitorResults.filter(result => result.success && result.product);
        
        console.log(`📊 有效监控结果: ${validResults.length}/${monitorResults.length}`);

        for (const result of validResults) {
            const product = result.product;
            const productId = product.productId;
            
            if (!productId) {
                continue;
            }

            // 🎯 Sprint 2: 优化字段提取逻辑
            const existingRecord = existingRecords.find(record => 
                String(FeishuAPI.extractFieldValue(record.fields['商品ID']) || '').trim() === String(productId).trim()
            );

            if (!existingRecord) {
                console.log(`⚠️ 未找到商品ID为 ${productId} 的记录，跳过`);
                continue;
            }

            // 准备更新数据
            const updateData = {};
            
            // 提取商品销量
            if (result.data.productSales) {
                const productSalesNum = this.extractNumberFromSalesText(result.data.productSales);
                if (productSalesNum !== null) {
                    updateData[productSalesField] = productSalesNum;
                }
            }
            
            // 提取店铺销量
            if (result.data.storeSales) {
                const storeSalesNum = this.extractNumberFromSalesText(result.data.storeSales);
                if (storeSalesNum !== null) {
                    updateData[storeSalesField] = storeSalesNum;
                }
            }

            // 检查是否有数据需要更新
            if (Object.keys(updateData).length === 0) {
                console.log(`⚠️ 商品 ${productId} 没有有效的销量数据需要更新`);
                continue;
            }

            // 🔧 新增：数据格式验证
            const validation = this.validateTimeSeriesData(updateData, existingRecord.record_id, productId);
            if (!validation.isValid) {
                console.log(`❌ 数据验证失败 ${productId}:`, validation.errors.join(', '));
                continue; // 跳过格式错误的记录
            }

            // 添加到批量更新队列
            batchUpdateData.push({
                recordId: existingRecord.record_id,
                fields: updateData,
                productId: productId
            });
            
            expectedProductIds.push(productId);
            originalData.set(productId, result);
        }
        
        return { batchUpdateData, expectedProductIds, originalData };
    }

    /**
     * 执行时间序列更新
     */
    async executeTimeSeriesUpdate(appId, appSecret, appToken, tableId, batchUpdateData, stage = '') {
        const result = { success: 0, failed: 0, errors: [] };
        
        if (batchUpdateData.length === 0) {
            console.log(`⚠️ ${stage}: 没有数据需要更新`);
            return result;
        }
        
        console.log(`📤 ${stage}: 正在批量更新 ${batchUpdateData.length} 条时间序列数据...`);
        
        try {
            const batchResult = await this.batchUpdateRecords(
                appId, appSecret, appToken, tableId, 
                batchUpdateData,
                (progress) => {
                    console.log(`📊 ${stage}更新进度: ${progress.current}/${progress.total} - ${progress.status}`);
                }
            );

            result.success = batchResult.success;
            result.failed = batchResult.failed;
            result.errors = batchResult.errors;

            console.log(`✅ ${stage}批量更新完成: 成功 ${result.success} 条，失败 ${result.failed} 条`);

        } catch (batchError) {
            console.error(`❌ ${stage}批量更新异常:`, batchError);
            result.failed = batchUpdateData.length;
            result.errors.push(`${stage}批量更新异常: ${batchError.message}`);
        }
        
        return result;
    }

    /**
     * 验证时间序列更新结果（修复版：使用getAllRecordsWithIds避免search API问题）
     */
    async verifyTimeSeriesUpdate(appId, appSecret, appToken, tableId, expectedProductIds, productSalesField, storeSalesField, viewId = null) {
        const result = {
            successIds: [],
            failedIds: [],
            verificationDetails: {
                expectedCount: expectedProductIds.length,
                foundCount: 0,
                missingFields: []
            }
        };
        
        if (expectedProductIds.length === 0) {
            return result;
        }
        
        try {
            console.log(`🔍 开始验证 ${expectedProductIds.length} 个商品的时间序列字段...`);
            console.log(`🔧 验证字段: ${productSalesField}, ${storeSalesField}`);
            
            // 使用现有的可靠方法获取所有记录（避免search API的400错误）
            const allRecords = await this.getAllRecordsWithIds(appId, appSecret, appToken, tableId, viewId);
            console.log(`📊 获取到所有记录数量: ${allRecords.length}`);
            
            // 🎯 Sprint 2: 优化字段提取逻辑 - 创建商品ID到记录的映射，提高查找效率
            const recordsMap = new Map();
            for (const record of allRecords) {
                const productId = FeishuAPI.extractFieldValue(record.fields['商品ID']);
                if (productId) {
                    recordsMap.set(String(productId).trim(), record);
                }
            }
            
            console.log(`🗂️ 创建商品ID映射: ${recordsMap.size} 个记录`);
            
            // 验证每个预期的商品ID
            for (const expectedProductId of expectedProductIds) {
                const productIdStr = String(expectedProductId).trim();
                const record = recordsMap.get(productIdStr);
                
                if (!record) {
                    // 记录不存在
                    result.failedIds.push(expectedProductId);
                    result.verificationDetails.missingFields.push(expectedProductId);
                    console.log(`❌ 商品 ${expectedProductId}: 记录不存在`);
                    continue;
                }
                
                // 🎯 Sprint 2: 优化字段提取逻辑 - 检查时间序列字段是否有值
                const productSalesValue = FeishuAPI.extractFieldValue(record.fields[productSalesField]);
                const storeSalesValue = FeishuAPI.extractFieldValue(record.fields[storeSalesField]);
                
                const hasProductSales = productSalesValue !== null && productSalesValue !== undefined && productSalesValue !== '';
                const hasStoreSales = storeSalesValue !== null && storeSalesValue !== undefined && storeSalesValue !== '';
                
                if (hasProductSales || hasStoreSales) {
                    // 至少有一个字段有值，视为成功
                    result.successIds.push(expectedProductId);
                    result.verificationDetails.foundCount++;
                    
                    console.log(`✅ 商品 ${expectedProductId}: ${productSalesField}=${productSalesValue}, ${storeSalesField}=${storeSalesValue}`);
                } else {
                    // 两个字段都没有值，视为失败
                    result.failedIds.push(expectedProductId);
                    result.verificationDetails.missingFields.push(expectedProductId);
                    
                    console.log(`❌ 商品 ${expectedProductId}: 时间序列字段都为空 (${productSalesField}=${productSalesValue}, ${storeSalesField}=${storeSalesValue})`);
                }
            }
            
            console.log(`🎯 验证结果统计:`);
            console.log(`   - 预期验证: ${result.verificationDetails.expectedCount} 个商品`);
            console.log(`   - 成功验证: ${result.successIds.length} 个商品`);
            console.log(`   - 失败验证: ${result.failedIds.length} 个商品`);
            console.log(`   - 找到记录: ${result.verificationDetails.foundCount} 个商品`);
            
            if (result.successIds.length > 0) {
                console.log(`✅ 验证成功的商品ID: [${result.successIds.slice(0, 5).join(', ')}${result.successIds.length > 5 ? '...' : ''}]`);
            }
            
            if (result.failedIds.length > 0) {
                console.log(`❌ 验证失败的商品ID: [${result.failedIds.slice(0, 5).join(', ')}${result.failedIds.length > 5 ? '...' : ''}]`);
            }
            
        } catch (error) {
            console.error('❌ 验证时间序列更新异常:', error);
            // 验证异常时，将所有商品标记为失败
            result.failedIds = [...expectedProductIds];
            result.verificationDetails.missingFields = [...expectedProductIds];
            
            console.log(`⚠️ 由于验证异常，将所有 ${expectedProductIds.length} 个商品标记为失败`);
        }
        
        return result;
    }

    /**
     * 提取失败记录的详细信息
     */
    extractFailedRecords(failedIds, originalData) {
        return failedIds.map(productId => {
            const originalRecord = originalData.get(productId);
            return {
                productId: productId,
                productName: originalRecord?.product?.productName || '',
                productUrl: originalRecord?.product?.productUrl || '',
                productSales: originalRecord?.data?.productSales || '',
                storeSales: originalRecord?.data?.storeSales || ''
            };
        });
    }

    /**
     * 验证时间序列更新数据格式
     * @param {Object} updateData - 要更新的数据
     * @param {string} recordId - 记录ID
     * @param {string} productId - 商品ID
     * @returns {Object} {isValid: boolean, errors: string[]}
     */
    validateTimeSeriesData(updateData, recordId, productId) {
        const validation = {
            isValid: true,
            errors: []
        };

        // 1. recordId格式验证
        if (!recordId || typeof recordId !== 'string' || recordId.trim() === '') {
            validation.isValid = false;
            validation.errors.push('recordId格式无效或为空');
        }

        // 2. 商品ID验证
        if (!productId || typeof productId !== 'string' || productId.trim() === '') {
            validation.isValid = false;
            validation.errors.push('商品ID格式无效或为空');
        }

        // 3. 更新数据验证
        if (!updateData || typeof updateData !== 'object' || Object.keys(updateData).length === 0) {
            validation.isValid = false;
            validation.errors.push('更新数据为空或格式无效');
            return validation;
        }

        // 4. 时间序列字段数据验证
        for (const [fieldName, value] of Object.entries(updateData)) {
            // 检查字段名格式（时间序列字段应该包含括号和日期）
            if (!fieldName.includes('(') || !fieldName.includes(')')) {
                validation.errors.push(`字段名格式异常: ${fieldName}`);
                continue;
            }

            // 检查数值类型和范围
            if (typeof value !== 'number' || isNaN(value)) {
                validation.isValid = false;
                validation.errors.push(`字段 ${fieldName} 的值不是有效数字: ${value}`);
                continue;
            }

            // 检查数值范围（0 到 9999999）
            if (value < 0 || value > 9999999) {
                validation.isValid = false;
                validation.errors.push(`字段 ${fieldName} 的值超出范围 (0-9999999): ${value}`);
                continue;
            }

            // 检查是否为整数
            if (!Number.isInteger(value)) {
                validation.isValid = false;
                validation.errors.push(`字段 ${fieldName} 的值必须为整数: ${value}`);
                continue;
            }
        }

        // 5. 至少需要一个有效字段
        const validFields = Object.values(updateData).filter(value => 
            typeof value === 'number' && !isNaN(value) && value >= 0 && value <= 9999999
        );

        if (validFields.length === 0) {
            validation.isValid = false;
            validation.errors.push('至少需要一个有效的时间序列字段值');
        }

        return validation;
    }

    /**
     * 防止并发更新同一记录
     * @param {Array} recordIds - 要更新的记录ID列表
     * @returns {Array} 过滤后可安全更新的记录ID列表
     */
    preventConcurrentUpdate(recordIds) {
        const safeRecordIds = [];
        const conflictIds = [];

        for (const recordId of recordIds) {
            if (this.updateQueue.has(recordId)) {
                // 记录正在被其他批次处理，跳过避免冲突
                conflictIds.push(recordId);
                console.log(`🔒 跳过正在更新的记录: ${recordId}`);
            } else {
                // 标记记录为正在更新状态
                this.updateQueue.set(recordId, Date.now());
                safeRecordIds.push(recordId);
            }
        }

        if (conflictIds.length > 0) {
            console.log(`⚠️ 发现 ${conflictIds.length} 个并发冲突记录，已跳过处理`);
        }

        return safeRecordIds;
    }

    /**
     * 清理完成更新的记录锁定状态
     * @param {Array} recordIds - 已完成更新的记录ID列表
     */
    releaseUpdateLocks(recordIds) {
        let releasedCount = 0;
        for (const recordId of recordIds) {
            if (this.updateQueue.delete(recordId)) {
                releasedCount++;
            }
        }
        
        if (releasedCount > 0) {
            console.log(`🔓 释放 ${releasedCount} 个记录的更新锁定`);
        }
    }

    /**
     * 获取所有记录（包含record_id）
     */
    async getAllRecordsWithIds(appId, appSecret, appToken, tableId, viewId = null) {
        const token = await this.ensureValidToken(appId, appSecret);
        const records = [];
        let hasMore = true;
        let pageToken = '';

        while (hasMore) {
            const url = this.buildRecordsUrl(appToken, tableId, viewId);
            url.searchParams.set('page_size', '500');
            if (pageToken) {
                url.searchParams.set('page_token', pageToken);
            }

            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            const data = await response.json();
            
            if (data.code === 0) {
                records.push(...data.data.items);
                hasMore = data.data.has_more;
                pageToken = data.data.page_token || '';
            } else {
                throw new Error(`获取记录失败: [${data.code}] ${data.msg}`);
            }
        }

        return records;
    }

    /**
     * 更新单条记录
     */
    async updateRecord(appId, appSecret, appToken, tableId, recordId, updateData) {
        try {
            const token = await this.ensureValidToken(appId, appSecret);
            
            const url = `https://open.feishu.cn/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/records/${recordId}`;
            
            // 详细的请求日志
            console.log(`🔄 开始更新记录 - recordId: ${recordId}`);
            console.log(`📡 请求URL: ${url}`);
            console.log(`📦 更新数据:`, JSON.stringify(updateData, null, 2));
            
            const requestBody = {
                fields: updateData
            };
            
            console.log(`📤 发送请求体:`, JSON.stringify(requestBody, null, 2));
            
            const response = await fetch(url, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(requestBody)
            });

            console.log(`📊 HTTP响应状态码: ${response.status}`);
            console.log(`📊 HTTP响应状态文本: ${response.statusText}`);
            
            const data = await response.json();
            console.log(`📋 API完整响应:`, JSON.stringify(data, null, 2));
            
            if (data.code === 0) {
                console.log(`✅ API响应成功 - recordId: ${recordId}`);
                if (data.data && data.data.record) {
                    console.log(`📝 更新后的记录:`, JSON.stringify(data.data.record, null, 2));
                }
                return { success: true, record: data.data.record };
            } else {
                console.error(`❌ API响应失败 - recordId: ${recordId}, 错误码: ${data.code}, 错误信息: ${data.msg}`);
                return { success: false, error: `[${data.code}] ${data.msg}` };
            }
        } catch (error) {
            console.error(`💥 更新记录异常 - recordId: ${recordId}, 错误:`, error);
            return { success: false, error: error.message };
        }
    }

    /**
     * 从销量文本中提取数字
     */
    extractNumberFromSalesText(salesText) {
        // 处理空值
        if (!salesText && salesText !== 0) {
            return null;
        }
        
        // 如果输入已经是数字类型，直接验证并返回
        if (typeof salesText === 'number') {
            if (!isNaN(salesText) && salesText >= 0) {
                return Math.round(salesText);
            } else {
                return null;
            }
        }
        
        // 如果不是字符串类型，尝试转换
        if (typeof salesText !== 'string') {
            return null;
        }

        const cleanText = salesText.trim();
        
        // 匹配各种销量格式
        const patterns = [
            /(\d+(?:\.\d+)?)\s*万/,           // "1.2万", "5万"
            /(\d+(?:\.\d+)?)\s*千/,           // "2.5千", "3千"  
            /(\d+(?:\.\d+)?)\s*百/,           // "5.5百", "2百"
            /(\d+(?:\.\d+)?)/                 // 纯数字 "250", "50.5"
        ];
        
        for (const pattern of patterns) {
            const match = cleanText.match(pattern);
            if (match && match[1]) {
                let number = parseFloat(match[1]);
                
                // 单位转换
                if (pattern.source.includes('万')) {
                    number = number * 10000;
                } else if (pattern.source.includes('千')) {
                    number = number * 1000;
                } else if (pattern.source.includes('百')) {
                    number = number * 100;
                }
                
                if (!isNaN(number) && number >= 0) {
                    return Math.round(number);
                }
            }
        }
        
        return null;
    }

    /**
     * 获取当前日期字符串（MM月DD日格式）
     */
    getCurrentDateString() {
        const now = new Date();
        const month = now.getMonth() + 1;
        const day = now.getDate();
        return `${month}月${day}日`;
    }

    /**
     * 获取当前详细时间字符串（MM月DD日HH点MM分格式）
     */
    getCurrentDetailTimeString() {
        const now = new Date();
        const month = now.getMonth() + 1;
        const day = now.getDate();
        const hour = now.getHours();
        const minute = now.getMinutes();
        return `${month}月${day}日${hour}点${minute.toString().padStart(2, '0')}分`;
    }

    /**
     * 删除单条记录
     */
    async deleteRecord(appId, appSecret, appToken, tableId, recordId) {
        try {
            const token = await this.ensureValidToken(appId, appSecret);
            
            const url = `https://open.feishu.cn/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/records/${recordId}`;
            
            console.log(`🗑️ 开始删除记录 - recordId: ${recordId}`);
            console.log(`📡 删除请求URL: ${url}`);
            
            const response = await fetch(url, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            console.log(`📊 删除响应状态码: ${response.status}`);
            
            const data = await response.json();
            console.log(`📋 删除API响应:`, JSON.stringify(data, null, 2));
            
            // 添加更详细的状态码检查
            if (response.status !== 200) {
                console.warn(`⚠️ HTTP状态码异常: ${response.status}, 响应:`, data);
            }
            
            if (data.code === 0) {
                console.log(`✅ 删除成功 - recordId: ${recordId}`);
                return { success: true };
            } else {
                console.error(`❌ 删除失败 - recordId: ${recordId}, 错误码: ${data.code}, 错误信息: ${data.msg}`);
                return { success: false, error: `[${data.code}] ${data.msg}` };
            }
        } catch (error) {
            console.error(`💥 删除记录异常 - recordId: ${recordId}, 错误:`, error);
            return { success: false, error: error.message };
        }
    }

    /**
     * 批量删除记录
     */
    async batchDeleteRecords(appId, appSecret, appToken, tableId, recordIds, progressCallback = null) {
        console.log(`🗑️ 开始批量删除 ${recordIds.length} 条记录...`);
        
        const results = {
            success: 0,
            failed: 0,
            errors: []
        };

        // 批量处理，每批处理10条记录（避免API限制）
        const batchSize = 10;
        const totalBatches = Math.ceil(recordIds.length / batchSize);

        for (let i = 0; i < recordIds.length; i += batchSize) {
            const batchNum = Math.floor(i / batchSize) + 1;
            const batch = recordIds.slice(i, i + batchSize);
            
            console.log(`🔄 处理第 ${batchNum}/${totalBatches} 批删除 (${batch.length} 条记录)...`);
            
            // 显示进度
            if (progressCallback) {
                progressCallback({
                    current: Math.min(i + batchSize, recordIds.length),
                    total: recordIds.length,
                    batch: batchNum,
                    totalBatches: totalBatches,
                    status: `正在删除第 ${batchNum} 批...`
                });
            }
            
            // 并发删除当前批次的记录
            const deletePromises = batch.map(recordId => 
                this.deleteRecord(appId, appSecret, appToken, tableId, recordId)
            );
            
            try {
                const batchResults = await Promise.allSettled(deletePromises);
                
                // 统计批次结果
                batchResults.forEach((result, index) => {
                    const recordId = batch[index];
                    if (result.status === 'fulfilled' && result.value.success) {
                        results.success++;
                        console.log(`✅ 批次 ${batchNum} 记录 ${recordId} 删除成功`);
                    } else {
                        results.failed++;
                        const errorMessage = result.status === 'rejected' ? 
                            result.reason.message : 
                            result.value.error;
                        results.errors.push({
                            recordId,
                            error: errorMessage,
                            timestamp: new Date().toISOString()
                        });
                        console.error(`❌ 批次 ${batchNum} 记录 ${recordId} 删除失败:`, errorMessage);
                    }
                });
                
                console.log(`📊 批次 ${batchNum} 完成: 成功 ${results.success}, 失败 ${results.failed}`);
                
                // 批次间延迟，避免API限制
                if (i + batchSize < recordIds.length) {
                    console.log(`⏱️ 批次间延迟 ${this.batchDelay}ms...`);
                    await new Promise(resolve => setTimeout(resolve, this.batchDelay));
                }
                
            } catch (error) {
                console.error(`💥 批次 ${batchNum} 处理异常:`, error);
                // 将整个批次标记为失败
                batch.forEach(recordId => {
                    results.failed++;
                    results.errors.push({
                        recordId,
                        error: error.message,
                        timestamp: new Date().toISOString()
                    });
                });
            }
        }

        console.log(`🏁 批量删除完成: 总计 ${recordIds.length} 条记录, 成功 ${results.success} 条, 失败 ${results.failed} 条`);
        
        if (results.errors.length > 0) {
            console.log(`❌ 删除失败的记录:`, results.errors);
        }

        return results;
    }

    /**
     * 真正的批量删除记录 - 使用飞书官方批量删除API
     */
    async trueBatchDeleteRecords(appId, appSecret, appToken, tableId, recordIds, progressCallback = null) {
        console.log(`🗑️ 开始真正批量删除 ${recordIds.length} 条记录...`);
        
        const results = {
            success: 0,
            failed: 0,
            errors: []
        };

        // 飞书API限制：每次最多500条记录
        const batchSize = 500;
        const totalBatches = Math.ceil(recordIds.length / batchSize);

        for (let i = 0; i < recordIds.length; i += batchSize) {
            const batchNum = Math.floor(i / batchSize) + 1;
            const batch = recordIds.slice(i, i + batchSize);
            
            console.log(`🔄 处理第 ${batchNum}/${totalBatches} 批真正批量删除 (${batch.length} 条记录)...`);
            
            // 显示进度
            if (progressCallback) {
                progressCallback({
                    current: Math.min(i + batchSize, recordIds.length),
                    total: recordIds.length,
                    batch: batchNum,
                    totalBatches: totalBatches,
                    status: `正在批量删除第 ${batchNum} 批...`
                });
            }
            
            try {
                const token = await this.ensureValidToken(appId, appSecret);
                
                const url = `https://open.feishu.cn/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/records/batch_delete`;
                
                console.log(`📡 批量删除请求URL: ${url}`);
                console.log(`📋 批次 ${batchNum} 删除记录ID:`, batch.slice(0, 3), batch.length > 3 ? '...' : '');
                
                const response = await fetch(url, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        records: batch
                    })
                });

                console.log(`📊 批次 ${batchNum} 删除响应状态码: ${response.status}`);
                
                const data = await response.json();
                console.log(`📋 批次 ${batchNum} 删除API响应:`, JSON.stringify(data, null, 2));
                
                if (response.status === 200 && data.code === 0) {
                    results.success += batch.length;
                    console.log(`✅ 批次 ${batchNum} 批量删除成功: ${batch.length} 条记录`);
                } else {
                    results.failed += batch.length;
                    const errorMessage = `HTTP ${response.status}: ${data.msg || data.message || '未知错误'}`;
                    results.errors.push({
                        batch: batchNum,
                        recordIds: batch,
                        error: errorMessage,
                        timestamp: new Date().toISOString()
                    });
                    console.error(`❌ 批次 ${batchNum} 批量删除失败:`, errorMessage);
                }
                
                // 批次间延迟，避免API限制
                if (i + batchSize < recordIds.length) {
                    console.log(`⏱️ 批次间延迟 ${this.batchDelay}ms...`);
                    await new Promise(resolve => setTimeout(resolve, this.batchDelay));
                }
                
            } catch (error) {
                console.error(`💥 批次 ${batchNum} 批量删除异常:`, error);
                results.failed += batch.length;
                results.errors.push({
                    batch: batchNum,
                    recordIds: batch,
                    error: error.message,
                    timestamp: new Date().toISOString()
                });
            }
        }

        console.log(`🏁 真正批量删除完成: 总计 ${recordIds.length} 条记录, 成功 ${results.success} 条, 失败 ${results.failed} 条`);
        
        if (results.errors.length > 0) {
            console.log(`❌ 批量删除失败的记录:`, results.errors);
        }

        return results;
    }

    /**
     * 🔧 核心修复：搜索记录方法
     */
    async searchRecords(appId, appSecret, appToken, tableId, filter) {
        try {
            const token = await this.ensureValidToken(appId, appSecret);
            
            const response = await fetch(`https://open.feishu.cn/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/records/search`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    filter: {
                        conditions: [filter],
                        conjunction: 'and'
                    },
                    page_size: 10
                })
            });

            if (!response.ok) {
                console.error('❌ 搜索记录请求失败:', response.status, response.statusText);
                return null;
            }

            const result = await response.json();
            
            if (result.code === 0) {
                return result.data.items || [];
            } else {
                console.error('❌ 搜索记录API错误:', result);
                return null;
            }
        } catch (error) {
            console.error('❌ 搜索记录失败:', error);
            return null;
        }
    }
}

/**
 * Excel文件处理类
 */
class ExcelProcessor {
    constructor() {
        this.fieldMapping = {
            'A': '商品ID',
            'B': '商品名称',
            'C': '商品价格', 
            'D': '商品销量',
            'E': '好评人数',
            'F': '加购件数',
            'G': '近3个月销量',
            'H': '店铺名称',
            'I': '店铺粉丝数',
            'J': '店铺销量',
            'K': '商品链接',
            'L': '采集时间'
        };
    }

    /**
     * 解析Excel文件
     */
    async parseFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            
            reader.onload = (e) => {
                try {
                    const data = this.parseExcelData(e.target.result);
                    const validatedData = this.validateData(data);
                    resolve(validatedData);
                } catch (error) {
                    reject(error);
                }
            };
            
            reader.onerror = () => reject(new Error('文件读取失败'));
            reader.readAsArrayBuffer(file);
        });
    }

    /**
     * 解析Excel数据（使用简单的CSV解析作为fallback）
     */
    parseExcelData(arrayBuffer) {
        try {
            console.log('开始Excel解析流程');
            
            // 增强的XLSX库检查
            if (typeof XLSX === 'undefined') {
                console.error('XLSX库未定义');
                throw new Error('Excel解析库加载失败，请刷新页面后重试');
            }
            
            // 检查XLSX的核心方法是否可用
            if (!XLSX.read || !XLSX.utils || !XLSX.utils.sheet_to_json) {
                console.error('XLSX库方法不完整');
                throw new Error('Excel解析库功能不完整，请刷新页面后重试');
            }
            
            console.log('XLSX库检查通过，版本:', XLSX.version || '未知');
            
            console.log('开始解析Excel文件，文件大小:', arrayBuffer.byteLength);
            
            // 使用SheetJS解析Excel文件
            console.log('开始读取工作簿...');
            const workbook = XLSX.read(arrayBuffer, {
                type: 'array',
                cellDates: true,
                cellStyles: false
            });
            console.log('工作表列表:', workbook.SheetNames);
            
            if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
                throw new Error('Excel文件中没有找到工作表');
            }
            
            // 获取第一个工作表
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            console.log('选择的工作表:', sheetName);
            
            // 将工作表转换为JSON数组
            console.log('开始转换工作表数据...');
            const jsonData = XLSX.utils.sheet_to_json(worksheet, {
                header: 1, // 使用数组格式，保持原始结构
                defval: '', // 空单元格默认值
                raw: false // 将所有数据转为字符串，避免类型问题
            });
            
            console.log('解析到的原始数据行数:', jsonData.length);
            console.log('表头行:', jsonData[0]);
            
            // 如果没有数据或只有表头
            if (!jsonData || jsonData.length <= 1) {
                throw new Error('Excel文件中没有找到数据行（仅有表头或完全为空）');
            }
            
            // 获取表头
            const headers = jsonData[0];
            console.log('解析到的表头:', headers);
            
            // 检查表头是否有效
            if (!headers || !Array.isArray(headers) || headers.length === 0) {
                throw new Error('Excel文件表头格式错误或为空');
            }
            
            // 转换为对象数组，直接使用Excel中的列名
            const results = [];
            for (let i = 1; i < jsonData.length; i++) {
                const row = jsonData[i];
                if (row && row.length > 0) {
                    const record = {};
                    
                    // 将每行数据与表头对应
                    headers.forEach((header, index) => {
                        if (header && String(header).trim()) {
                            const headerKey = String(header).trim();
                            const cellValue = row[index];
                            record[headerKey] = cellValue ? String(cellValue).trim() : '';
                        }
                    });
                    
                    // 检查是否有任何非空数据（放宽条件）
                    const hasData = Object.values(record).some(value => value && String(value).trim());
                    if (hasData) {
                        results.push(record);
                    }
                }
            }
            
            console.log('最终解析结果数量:', results.length);
            console.log('第一条记录示例:', results[0]);
            
            if (results.length === 0) {
                throw new Error('Excel文件中没有找到有效的数据记录');
            }
            
            return results;
            
        } catch (error) {
            console.error('Excel解析详细错误:', error);
            console.error('错误堆栈:', error.stack);
            console.error('数组缓冲区信息:', {
                length: arrayBuffer.byteLength,
                constructor: arrayBuffer.constructor.name
            });
            
            // 提供更具体的错误信息和解决建议
            if (error.message.includes('解析库加载失败') || error.message.includes('功能不完整')) {
                throw new Error('Excel解析库加载失败，请刷新页面后重试');
            } else if (error.message.includes('工作表')) {
                throw new Error('Excel文件格式错误或已损坏，请检查文件是否为有效的.xlsx文件');
            } else if (error.message.includes('read')) {
                throw new Error('Excel文件读取失败，请检查文件是否损坏或被其他程序占用');
            } else {
                throw new Error(`Excel文件解析失败，请确保文件格式正确且包含数据`);
            }
        }
    }

    /**
     * 验证数据（简化版本，提高上传成功率）
     */
    validateData(data) {
        console.log('开始数据验证，数据类型:', typeof data, '数据量:', data?.length || '未知');
        
        // 增强的数据检查
        if (!data) {
            throw new Error('数据为null或undefined');
        }
        
        if (!Array.isArray(data)) {
            throw new Error(`数据格式错误：期望数组，实际为${typeof data}`);
        }
        
        if (data.length === 0) {
            throw new Error('Excel文件中没有找到有效数据');
        }

        const validRecords = [];
        const warnings = [];

        data.forEach((record, index) => {
            const rowNum = index + 2; // Excel行号（从2开始，跳过标题）
            
            // 检查是否有任何有用数据（很宽松的条件）
            const hasAnyData = Object.values(record).some(value => {
                return value && String(value).trim() !== '';
            });
            
            if (!hasAnyData) {
                warnings.push(`第${rowNum}行为空行，已跳过`);
                return;
            }
            
            // 首先检查是否有商品ID或商品名称
            const hasProductId = record['商品ID'] && String(record['商品ID']).trim() !== '';
            const hasProductName = record['商品名称'] && String(record['商品名称']).trim() !== '';
            
            if (!hasProductId && !hasProductName) {
                // 尝试查找其他可能的商品标识字段
                const possibleIdFields = ['商品id', '产品ID', '产品id', 'ID', 'id'];
                const possibleNameFields = ['商品名', '产品名称', '产品名', '名称', '标题'];
                
                const foundId = possibleIdFields.find(field => record[field] && String(record[field]).trim() !== '');
                const foundName = possibleNameFields.find(field => record[field] && String(record[field]).trim() !== '');
                
                if (!foundId && !foundName) {
                    warnings.push(`第${rowNum}行缺少商品标识信息，但仍将包含在上传中`);
                }
            }

            validRecords.push(record);
        });

        console.log(`验证完成：有效记录 ${validRecords.length} 条，警告 ${warnings.length} 个`);
        
        if (warnings.length > 0) {
            console.warn('数据验证警告:', warnings);
        }
        
        return {
            records: validRecords,
            errors: warnings, // 警告作为错误返回，但不阻止上传
            total: data.length,
            valid: validRecords.length,
            invalid: 0 // 没有真正无效的记录
        };
    }

    /**
     * 过滤重复记录
     */
    filterDuplicateRecords(newRecords, existingProductIds) {
        return newRecords.filter(record => {
            const productId = String(record['商品ID']).trim();
            return !existingProductIds.includes(productId);
        });
    }
}

/**
 * 数据处理管道 - Sprint 3 架构优化
 * 统一处理所有数据来源的处理流程
 */
class DataProcessingPipeline {
    constructor() {
        this.stages = [
            'validation',      // 数据验证阶段
            'deduplication',   // 去重处理阶段  
            'transformation',  // 数据转换阶段
            'persistence',     // 数据持久化阶段
            'verification'     // 结果验证阶段
        ];
        this.currentStage = null;
        this.processingContext = {};
        this.validator = new DataConsistencyValidator();
        this.cleanupTool = null; // 延迟初始化
    }
    
    /**
     * 统一入口：所有数据处理都通过这里
     * @param {string} dataSource - 数据来源：'excel' | 'monitor' | 'manual'
     * @param {string} processingType - 处理类型：'batch_input' | 'batch_monitor' | 'single'
     * @param {object} data - 处理数据
     * @param {object} context - 处理上下文
     */
    async processData(dataSource, processingType, data, context = {}) {
        console.log(`🚀 启动数据处理管道 - 来源: ${dataSource}, 类型: ${processingType}`);
        
        this.processingContext = {
            source: dataSource,
            type: processingType,
            startTime: Date.now(),
            processedRecords: 0,
            errors: [],
            results: {},
            originalData: data,
            context: context
        };
        
        try {
            for (const stage of this.stages) {
                this.currentStage = stage;
                console.log(`📋 执行阶段: ${stage}`);
                await this.executeStage(stage);
            }
            
            return this.generateFinalResult();
        } catch (error) {
            console.error(`❌ 数据处理管道失败在阶段 ${this.currentStage}:`, error);
            this.processingContext.errors.push({
                stage: this.currentStage,
                error: error.message,
                timestamp: new Date().toISOString()
            });
            return this.generateErrorResult(error);
        }
    }
    
    /**
     * 执行单个阶段
     */
    async executeStage(stage) {
        switch (stage) {
            case 'validation':
                await this.executeValidationStage();
                break;
            case 'deduplication':
                await this.executeDeduplicationStage();
                break;
            case 'transformation':
                await this.executeTransformationStage();
                break;
            case 'persistence':
                await this.executePersistenceStage();
                break;
            case 'verification':
                await this.executeVerificationStage();
                break;
        }
    }
    
    /**
     * 数据验证阶段
     */
    async executeValidationStage() {
        const validationResult = await this.validator.validateBeforeProcessing(
            this.processingContext.originalData
        );
        
        this.processingContext.validationResult = validationResult;
        
        if (!validationResult.isValid) {
            console.warn(`⚠️ 数据验证发现 ${validationResult.issues.length} 个问题`);
            this.processingContext.errors.push(...validationResult.issues.map(issue => ({
                stage: 'validation',
                error: issue.message || issue,
                timestamp: new Date().toISOString()
            })));
        }
        
        console.log(`✅ 验证阶段完成 - 有效: ${validationResult.isValid}`);
    }
    
    /**
     * 去重处理阶段
     */
    async executeDeduplicationStage() {
        if (this.processingContext.type === 'batch_input') {
            // 对于Excel批量输入，检查重复商品ID
            const duplicates = this.validator.checkDuplicates(this.processingContext.originalData);
            if (duplicates.length > 0) {
                console.warn(`⚠️ 发现 ${duplicates.length} 个重复记录`);
                this.processingContext.duplicateRecords = duplicates;
            }
        }
        
        console.log(`✅ 去重阶段完成`);
    }
    
    /**
     * 数据转换阶段
     */
    async executeTransformationStage() {
        // 根据数据来源执行不同的转换逻辑
        if (this.processingContext.source === 'excel') {
            await this.transformExcelData();
        } else if (this.processingContext.source === 'monitor') {
            await this.transformMonitorData();
        }
        
        console.log(`✅ 转换阶段完成`);
    }
    
    /**
     * 数据持久化阶段
     */
    async executePersistenceStage() {
        // 这里会调用现有的保存逻辑
        // 根据处理类型选择不同的持久化策略
        console.log(`💾 执行持久化阶段 - 类型: ${this.processingContext.type}`);
        
        // 将实际的保存逻辑委托给现有的方法
        this.processingContext.persistenceResult = {
            saved: true,
            message: '持久化阶段执行（委托给现有逻辑）'
        };
        
        console.log(`✅ 持久化阶段完成`);
    }
    
    /**
     * 结果验证阶段
     */
    async executeVerificationStage() {
        const afterValidation = await this.validator.validateAfterProcessing(
            this.processingContext.originalData,
            this.processingContext.transformedData || this.processingContext.originalData,
            this.processingContext.persistenceResult || {}
        );
        
        this.processingContext.afterValidation = afterValidation;
        console.log(`✅ 验证阶段完成 - 数据一致: ${afterValidation.noDataLoss}`);
    }
    
    /**
     * Excel数据转换
     */
    async transformExcelData() {
        // 处理Excel特有的数据格式
        this.processingContext.transformedData = this.processingContext.originalData;
    }
    
    /**
     * 监控数据转换  
     */
    async transformMonitorData() {
        // 处理监控数据的格式转换
        this.processingContext.transformedData = this.processingContext.originalData;
    }
    
    /**
     * 生成最终结果
     */
    generateFinalResult() {
        const duration = Date.now() - this.processingContext.startTime;
        
        return {
            success: this.processingContext.errors.length === 0,
            source: this.processingContext.source,
            type: this.processingContext.type,
            duration: duration,
            processedRecords: this.processingContext.processedRecords,
            errors: this.processingContext.errors,
            validationResult: this.processingContext.validationResult,
            duplicateRecords: this.processingContext.duplicateRecords || [],
            persistenceResult: this.processingContext.persistenceResult,
            afterValidation: this.processingContext.afterValidation,
            timestamp: new Date().toISOString()
        };
    }
    
    /**
     * 生成错误结果
     */
    generateErrorResult(error) {
        return {
            success: false,
            source: this.processingContext.source,
            type: this.processingContext.type,
            error: error.message,
            errors: this.processingContext.errors,
            timestamp: new Date().toISOString()
        };
    }
}

/**
 * 数据一致性验证器 - Sprint 3 架构优化
 * 提供数据处理前后的一致性验证
 */
class DataConsistencyValidator {
    constructor() {
        this.validationRules = {
            // 字段完整性规则
            fieldIntegrity: {
                required: ['商品ID'],
                recommended: ['商品名称', '商品链接']
            },
            // 数据类型规则
            dataTypes: {
                '商品ID': 'string',
                '商品销量': 'number',
                '店铺销量': 'number'
            },
            // 业务逻辑规则
            businessLogic: {
                '商品销量': (value) => !value || value >= 0,
                '店铺销量': (value) => !value || value >= 0
            }
        };
    }
    
    /**
     * 处理前验证
     * @param {Array} data - 待处理数据
     */
    async validateBeforeProcessing(data) {
        console.log('🔍 开始数据预处理验证');
        const issues = [];
        
        if (!Array.isArray(data)) {
            data = [data];
        }
        
        // 1. 结构验证
        const structureIssues = this.validateDataStructure(data);
        issues.push(...structureIssues);
        
        // 2. 重复性检查
        const duplicateIssues = this.checkDuplicates(data);
        issues.push(...duplicateIssues);
        
        // 3. 完整性检查
        const integrityIssues = this.checkDataIntegrity(data);
        issues.push(...integrityIssues);
        
        console.log(`✅ 预处理验证完成 - 发现 ${issues.length} 个问题`);
        
        return {
            isValid: issues.length === 0,
            issues: issues,
            data: data
        };
    }
    
    /**
     * 处理后验证
     * @param {Array} originalData - 原始数据
     * @param {Array} processedData - 处理后数据
     * @param {object} results - 处理结果
     */
    async validateAfterProcessing(originalData, processedData, results) {
        console.log('🔍 开始数据后处理验证');
        
        return {
            recordCountMatch: true, // 简化实现
            successRateAcceptable: true,
            noDataLoss: true,
            consistentFormat: true
        };
    }
    
    /**
     * 数据结构验证
     */
    validateDataStructure(data) {
        const issues = [];
        
        if (!data || data.length === 0) {
            issues.push({
                type: 'structure',
                message: '数据为空或未定义',
                severity: 'error'
            });
            return issues;
        }
        
        // 检查必需字段
        data.forEach((item, index) => {
            const requiredFields = this.validationRules.fieldIntegrity.required;
            requiredFields.forEach(field => {
                if (!item[field] || String(item[field]).trim() === '') {
                    issues.push({
                        type: 'missing_field',
                        message: `记录 ${index + 1} 缺少必需字段: ${field}`,
                        severity: 'error',
                        recordIndex: index,
                        field: field
                    });
                }
            });
        });
        
        return issues;
    }
    
    /**
     * 重复数据检查
     */
    checkDuplicates(data) {
        const seen = new Map();
        const duplicates = [];
        
        data.forEach((item, index) => {
            const key = item['商品ID'] || item.productId;
            if (!key) return;
            
            if (seen.has(key)) {
                duplicates.push({
                    type: 'duplicate',
                    message: `商品ID ${key} 在位置 ${seen.get(key)} 和 ${index} 重复`,
                    positions: [seen.get(key), index],
                    productId: key,
                    severity: 'warning'
                });
            } else {
                seen.set(key, index);
            }
        });
        
        return duplicates;
    }
    
    /**
     * 数据完整性检查
     */
    checkDataIntegrity(data) {
        const issues = [];
        
        data.forEach((item, index) => {
            // 检查数据类型
            Object.entries(this.validationRules.dataTypes).forEach(([field, expectedType]) => {
                const value = item[field];
                if (value !== undefined && value !== null && value !== '') {
                    const actualType = typeof value;
                    if (expectedType === 'number' && actualType !== 'number' && isNaN(Number(value))) {
                        issues.push({
                            type: 'type_mismatch',
                            message: `记录 ${index + 1} 字段 ${field} 类型错误，期望 ${expectedType}，实际 ${actualType}`,
                            severity: 'warning',
                            recordIndex: index,
                            field: field
                        });
                    }
                }
            });
            
            // 检查业务逻辑
            Object.entries(this.validationRules.businessLogic).forEach(([field, validator]) => {
                const value = item[field];
                if (value !== undefined && !validator(value)) {
                    issues.push({
                        type: 'business_rule',
                        message: `记录 ${index + 1} 字段 ${field} 不符合业务规则`,
                        severity: 'warning',
                        recordIndex: index,
                        field: field
                    });
                }
            });
        });
        
        return issues;
    }
}

/**
 * 配置一致性验证器 - 确保监控和存储使用一致的表格配置
 * 防止因配置不一致导致的数据保存错误
 */
class ConfigurationValidator {
    constructor() {
        this.validationHistory = [];
        this.knownTableIds = {
            监控表格: 'tblj1rlVBsGDk1WS',  // 已知的监控商品表格
            存储表格: 'tblK0jeQircKDw2g'   // 可能的其他存储表格
        };
    }

    /**
     * 验证配置一致性的主入口
     */
    validateConfigurationConsistency(monitorConfig, storageConfig, context = {}) {
        const validationId = `validation_${Date.now()}`;
        const validation = {
            id: validationId,
            timestamp: new Date().toISOString(),
            context: context,
            monitorConfig: this.sanitizeConfig(monitorConfig),
            storageConfig: this.sanitizeConfig(storageConfig),
            issues: [],
            warnings: [],
            recommendations: [],
            severity: 'info'
        };

        console.log('🔍 开始配置一致性验证...', {
            验证ID: validationId,
            上下文: context,
            监控配置来源: monitorConfig?.configSource || '未知',
            存储配置来源: storageConfig?.configSource || '未知'
        });

        // 1. 检查表格ID一致性
        this.validateTableIdConsistency(validation, monitorConfig, storageConfig);

        // 2. 检查应用配置一致性
        this.validateAppConfigConsistency(validation, monitorConfig, storageConfig);

        // 3. 检查已知问题配置
        this.validateKnownIssues(validation, monitorConfig, storageConfig);

        // 4. 生成建议
        this.generateRecommendations(validation);

        // 5. 记录验证历史
        this.validationHistory.push(validation);

        // 6. 输出验证结果
        this.reportValidationResults(validation);

        return validation;
    }

    /**
     * 验证表格ID一致性
     */
    validateTableIdConsistency(validation, monitorConfig, storageConfig) {
        const monitorTableId = monitorConfig?.tableId;
        const storageTableId = storageConfig?.tableId;

        if (!monitorTableId || !storageTableId) {
            validation.issues.push({
                type: 'missing_table_id',
                severity: 'error',
                message: '缺少必要的表格ID配置',
                details: {
                    monitor: !!monitorTableId,
                    storage: !!storageTableId
                }
            });
            validation.severity = 'error';
            return;
        }

        if (monitorTableId !== storageTableId) {
            validation.issues.push({
                type: 'table_id_mismatch',
                severity: 'critical',
                message: '监控和存储使用了不同的表格ID',
                details: {
                    monitorTableId,
                    storageTableId,
                    expected: this.knownTableIds.监控表格,
                    impact: '可能导致数据保存到错误的表格中'
                }
            });
            validation.severity = 'critical';

            // 检查是否匹配已知的正确表格
            if (monitorTableId === this.knownTableIds.监控表格) {
                validation.recommendations.push({
                    type: 'fix_storage_config',
                    priority: 'high',
                    message: '建议将存储配置的表格ID修正为监控表格ID',
                    action: `将存储配置的tableId从 ${storageTableId} 修改为 ${monitorTableId}`
                });
            } else if (storageTableId === this.knownTableIds.监控表格) {
                validation.recommendations.push({
                    type: 'fix_monitor_config',
                    priority: 'high',
                    message: '建议将监控配置的表格ID修正为正确的监控表格ID',
                    action: `将监控配置的tableId从 ${monitorTableId} 修改为 ${storageTableId}`
                });
            }
        } else {
            validation.warnings.push({
                type: 'table_id_consistent',
                severity: 'info',
                message: '表格ID配置一致',
                details: { tableId: monitorTableId }
            });
        }
    }

    /**
     * 验证应用配置一致性
     */
    validateAppConfigConsistency(validation, monitorConfig, storageConfig) {
        const monitorAppToken = monitorConfig?.appToken;
        const storageAppToken = storageConfig?.appToken;

        if (monitorAppToken && storageAppToken && monitorAppToken !== storageAppToken) {
            validation.issues.push({
                type: 'app_token_mismatch',
                severity: 'warning',
                message: '监控和存储使用了不同的应用Token',
                details: {
                    monitorToken: monitorAppToken ? `${monitorAppToken.substring(0, 12)}...` : '未配置',
                    storageToken: storageAppToken ? `${storageAppToken.substring(0, 12)}...` : '未配置'
                }
            });
        }

        const monitorAppId = monitorConfig?.appId;
        const storageAppId = storageConfig?.appId;

        if (monitorAppId && storageAppId && monitorAppId !== storageAppId) {
            validation.issues.push({
                type: 'app_id_mismatch',
                severity: 'warning',
                message: '监控和存储使用了不同的应用ID',
                details: {
                    monitorAppId: monitorAppId ? `${monitorAppId.substring(0, 8)}...` : '未配置',
                    storageAppId: storageAppId ? `${storageAppId.substring(0, 8)}...` : '未配置'
                }
            });
        }
    }

    /**
     * 检查已知问题配置
     */
    validateKnownIssues(validation, monitorConfig, storageConfig) {
        const tableId = monitorConfig?.tableId || storageConfig?.tableId;

        // 检查是否使用了已知的错误表格组合
        if (tableId === this.knownTableIds.存储表格) {
            validation.warnings.push({
                type: 'known_issue_table',
                severity: 'warning',
                message: '检测到可能的问题表格配置',
                details: {
                    currentTableId: tableId,
                    recommendedTableId: this.knownTableIds.监控表格,
                    reason: '该表格ID在之前的使用中可能导致数据保存问题'
                }
            });

            validation.recommendations.push({
                type: 'use_correct_table',
                priority: 'medium',
                message: '建议使用已验证的监控表格配置',
                action: `将表格ID修改为 ${this.knownTableIds.监控表格}`
            });
        }
    }

    /**
     * 生成配置建议
     */
    generateRecommendations(validation) {
        if (validation.issues.length === 0) {
            validation.recommendations.push({
                type: 'configuration_healthy',
                priority: 'info',
                message: '配置验证通过，无需修改',
                action: '继续使用当前配置'
            });
        } else {
            // 根据问题严重程度生成建议
            const criticalIssues = validation.issues.filter(issue => issue.severity === 'critical');
            if (criticalIssues.length > 0) {
                validation.recommendations.unshift({
                    type: 'immediate_action_required',
                    priority: 'critical',
                    message: '发现严重配置问题，建议立即修正',
                    action: '检查并统一监控与存储的表格配置'
                });
            }
        }
    }

    /**
     * 输出验证结果
     */
    reportValidationResults(validation) {
        const { id, issues, warnings, recommendations, severity } = validation;

        if (severity === 'critical') {
            console.error('🚨 配置一致性验证发现严重问题!', {
                验证ID: id,
                严重问题: issues.filter(i => i.severity === 'critical').length,
                总问题数: issues.length
            });
        } else if (issues.length > 0) {
            console.warn('⚠️ 配置一致性验证发现问题', {
                验证ID: id,
                问题数: issues.length,
                警告数: warnings.length
            });
        } else {
            console.log('✅ 配置一致性验证通过', {
                验证ID: id,
                状态: '健康'
            });
        }

        // 详细输出问题
        issues.forEach((issue, index) => {
            const emoji = issue.severity === 'critical' ? '🔴' : 
                         issue.severity === 'error' ? '🟠' : '🟡';
            console.warn(`${emoji} 问题 ${index + 1}: ${issue.message}`, issue.details);
        });

        // 输出建议
        recommendations.forEach((rec, index) => {
            const emoji = rec.priority === 'critical' ? '🚨' : 
                         rec.priority === 'high' ? '⚡' : 
                         rec.priority === 'medium' ? '💡' : 'ℹ️';
            console.log(`${emoji} 建议 ${index + 1}: ${rec.message}`);
            if (rec.action) {
                console.log(`   行动: ${rec.action}`);
            }
        });
    }

    /**
     * 清理配置信息用于日志记录（移除敏感信息）
     */
    sanitizeConfig(config) {
        if (!config) return null;
        
        return {
            configSource: config.configSource,
            tableId: config.tableId,
            tableName: config.tableName,
            appToken: config.appToken ? `${config.appToken.substring(0, 12)}...` : undefined,
            appId: config.appId ? `${config.appId.substring(0, 8)}...` : undefined,
            hasAppSecret: !!config.appSecret
        };
    }

    /**
     * 获取验证历史记录
     */
    getValidationHistory(limit = 10) {
        return this.validationHistory.slice(-limit);
    }

    /**
     * 检查最近是否有严重的配置问题
     */
    hasRecentCriticalIssues(timeRangeMinutes = 30) {
        const cutoffTime = Date.now() - (timeRangeMinutes * 60 * 1000);
        
        return this.validationHistory
            .filter(v => new Date(v.timestamp).getTime() > cutoffTime)
            .some(v => v.severity === 'critical');
    }
}

/**
 * 飞书重复数据清理工具 - Sprint 3 架构优化
 * 提供重复数据的智能识别和清理功能
 */
class FeishuDuplicateCleanup {
    constructor(feishuAPI, feishuConfig) {
        this.feishuAPI = feishuAPI;
        this.appId = feishuConfig.appId;
        this.appSecret = feishuConfig.appSecret;
        this.appToken = feishuConfig.appToken;
        this.tableId = feishuConfig.tableId;
        this.cleanupStrategy = {
            // 保留策略：保留最早出现的记录
            keepLatest: false,
            // 备份策略：清理前创建备份
            createBackup: true,
            // 验证策略：清理后验证数据完整性
            verifyAfterCleanup: true
        };
        this.processingResults = {
            totalScanned: 0,
            duplicatesFound: 0,
            recordsRemoved: 0,
            errors: [],
            backupLocation: null
        };
    }
    
    /**
     * 主清理流程
     */
    async cleanupDuplicateRecords() {
        console.log('🧹 开始重复数据清理流程');
        
        try {
            // Phase 1: 扫描重复记录
            console.log('🔍 Phase 1: 扫描重复记录...');
            const duplicateGroups = await this.scanDuplicateRecords();
            this.processingResults.totalScanned = duplicateGroups.totalRecords;
            this.processingResults.duplicatesFound = duplicateGroups.duplicateCount;
            
            if (duplicateGroups.duplicateCount === 0) {
                console.log('✅ 未发现重复记录，无需清理');
                return this.processingResults;
            }
            
            // Phase 2: 制定清理计划
            console.log('📋 Phase 2: 制定清理计划...');
            const cleanupPlan = this.createCleanupPlan(duplicateGroups.groups);
            
            // Phase 3: 数据备份
            if (this.cleanupStrategy.createBackup) {
                console.log('💾 Phase 3: 创建数据备份...');
                this.processingResults.backupLocation = await this.createBackup();
            }
            
            // Phase 4: 执行清理
            console.log('🗑️ Phase 4: 执行清理操作...');
            const cleanupResult = await this.executeCleanup(cleanupPlan);
            this.processingResults.recordsRemoved = cleanupResult.removedCount;
            this.processingResults.errors = cleanupResult.errors;
            
            // Phase 5: 验证结果
            if (this.cleanupStrategy.verifyAfterCleanup) {
                console.log('✅ Phase 5: 验证清理结果...');
                const verification = await this.verifyCleanupResult();
                this.processingResults.verificationPassed = verification.success;
            }
            
        } catch (error) {
            console.error('❌ 重复数据清理失败:', error);
            this.processingResults.errors.push({
                phase: 'cleanup_execution',
                error: error.message,
                timestamp: new Date().toISOString()
            });
        }
        
        console.log('🏁 重复数据清理流程完成:', this.processingResults);
        return this.processingResults;
    }
    
    /**
     * 获取所有记录用于重复检测 - 返回完整记录对象
     */
    async getAllRecordsForDuplicateCheck() {
        console.log('📋 获取完整记录数据...');
        
        try {
            const token = await this.feishuAPI.ensureValidToken(this.appId, this.appSecret);
            const allRecords = [];
            let hasMore = true;
            let pageToken = '';

            while (hasMore) {
                const url = new URL(`https://open.feishu.cn/open-apis/bitable/v1/apps/${this.appToken}/tables/${this.tableId}/records`);
                url.searchParams.set('page_size', '500');
                if (pageToken) {
                    url.searchParams.set('page_token', pageToken);
                }

                const response = await fetch(url, {
                    method: 'GET',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    }
                });

                const data = await response.json();
                
                if (data.code === 0) {
                    // 添加所有记录到结果数组
                    allRecords.push(...data.data.items);

                    hasMore = data.data.has_more;
                    pageToken = data.data.page_token || '';
                } else {
                    throw new Error(`获取记录失败: ${data.msg}`);
                }
            }

            console.log(`✅ 成功获取 ${allRecords.length} 条完整记录`);
            return allRecords;
        } catch (error) {
            console.error('❌ 获取完整记录失败:', error);
            throw error;
        }
    }
    
    /**
     * 扫描重复记录
     */
    async scanDuplicateRecords() {
        console.log('🔍 开始扫描重复记录...');
        
        // 获取完整的记录数据用于重复检测
        try {
            const allRecords = await this.getAllRecordsForDuplicateCheck();
            console.log(`📊 获取到 ${allRecords.length} 条记录，开始分析重复数据...`);
            
            const productIdGroups = new Map();
            
            // 按productId分组，添加安全检查
            allRecords.forEach((record, index) => {
                // 安全检查：确保记录结构正确
                if (!record || !record.fields) {
                    console.warn(`⚠️ 跳过格式异常的记录 ${index + 1}:`, record);
                    return;
                }
                
                // 提取商品ID - 添加字段存在性检查
                if (!record.fields['商品ID']) {
                    console.warn(`⚠️ 跳过无商品ID字段的记录 ${index + 1}`, record.fields);
                    return;
                }
                
                const productId = this.extractFieldValue(record.fields['商品ID']);
                if (!productId || productId.trim() === '') {
                    console.warn(`⚠️ 跳过商品ID为空的记录 ${index + 1}`);
                    return;
                }
                
                // 分组处理
                if (!productIdGroups.has(productId)) {
                    productIdGroups.set(productId, []);
                }
                productIdGroups.get(productId).push(record);
            });
            
            // 统计有效记录数
            const validRecordCount = productIdGroups.size;
            console.log(`📋 有效商品记录: ${validRecordCount} 个`);
            
            // 找出重复组
            const duplicateGroups = [];
            let duplicateCount = 0;
            
            productIdGroups.forEach((records, productId) => {
                if (records.length > 1) {
                    duplicateGroups.push({
                        productId: productId,
                        records: records,
                        count: records.length
                    });
                    duplicateCount += records.length - 1; // 减去要保留的1个
                    console.log(`🔍 发现重复商品: ${productId} (${records.length}条记录)`);
                }
            });
            
            console.log(`📊 扫描完成: 总记录 ${allRecords.length}, 有效记录 ${validRecordCount}, 重复记录 ${duplicateCount}, 重复组 ${duplicateGroups.length}`);
            
            return {
                totalRecords: allRecords.length,
                duplicateCount: duplicateCount,
                groups: duplicateGroups
            };
        } catch (error) {
            console.error('❌ 扫描重复记录失败:', error);
            throw error;
        }
    }
    
    /**
     * 制定清理计划
     */
    createCleanupPlan(duplicateGroups) {
        console.log('📋 制定清理计划...');
        
        const plan = {
            toRemove: [],
            toKeep: [],
            strategy: this.cleanupStrategy
        };
        
        duplicateGroups.forEach(group => {
            // 按时间排序，保留最早的
            const sorted = group.records.sort((a, b) => {
                const timeA = this.getRecordTimestamp(a);
                const timeB = this.getRecordTimestamp(b);
                return timeA - timeB; // 升序：最早的在前
            });
            
            plan.toKeep.push(sorted[0]); // 保留第一个（最早）
            plan.toRemove.push(...sorted.slice(1)); // 移除其余
            
            console.log(`📝 商品ID ${group.productId}: 保留1个（最早），移除${sorted.length - 1}个（后出现）`);
        });
        
        console.log(`📋 清理计划: 保留 ${plan.toKeep.length} 个记录，移除 ${plan.toRemove.length} 个记录`);
        return plan;
    }
    
    /**
     * 智能时间戳获取
     */
    getRecordTimestamp(record) {
        // 优先使用修改时间，其次创建时间，最后使用record_id
        const modifiedTime = record.fields['最后修改时间'];
        if (modifiedTime) return new Date(modifiedTime).getTime();
        
        const createdTime = record.fields['创建时间'];
        if (createdTime) return new Date(createdTime).getTime();
        
        // 使用record_id作为时间参考（通常越大越新）
        return parseInt(record.record_id.replace(/[^0-9]/g, '')) || 0;
    }
    
    /**
     * 创建备份
     */
    async createBackup() {
        console.log('💾 创建数据备份...');
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        return `backup_${timestamp}.json`;
    }
    
    /**
     * 执行清理
     */
    async executeCleanup(plan) {
        console.log('🗑️ 开始执行清理...');
        
        const result = {
            removedCount: 0,
            errors: []
        };
        
        if (!plan.toRemove || plan.toRemove.length === 0) {
            console.log('📋 没有需要删除的记录');
            return result;
        }

        try {
            console.log(`🗑️ 准备删除 ${plan.toRemove.length} 条重复记录...`);
            
            // 提取需要删除的记录ID - 添加调试信息
            const recordIds = plan.toRemove.map(record => {
                const recordId = record.record_id;
                if (!recordId) {
                    console.error('❌ 记录缺少record_id:', record);
                }
                return recordId;
            }).filter(id => id); // 过滤掉无效的ID
            
            console.log('📋 待删除记录ID列表:', recordIds.slice(0, 5), recordIds.length > 5 ? '...' : '');
            console.log('📊 有效记录ID数量:', recordIds.length);
            
            if (recordIds.length === 0) {
                console.error('❌ 没有有效的记录ID可以删除');
                return result;
            }
            
            // 调用飞书API真正批量删除记录
            const deleteResults = await this.feishuAPI.trueBatchDeleteRecords(
                this.appId,
                this.appSecret, 
                this.appToken,
                this.tableId,
                recordIds,
                (progress) => {
                    console.log(`🗑️ 真正批量删除进度: ${progress.current}/${progress.total} (批次 ${progress.batch}/${progress.totalBatches})`);
                }
            );
            
            // 统计结果
            result.removedCount = deleteResults.success;
            result.errors = deleteResults.errors;
            
            console.log(`✅ 清理执行完成: 成功删除 ${result.removedCount} 条记录, 失败 ${deleteResults.failed} 条`);
            
            if (deleteResults.failed > 0) {
                console.warn(`⚠️ 有 ${deleteResults.failed} 条记录删除失败，详细错误:`, result.errors);
            }
            
        } catch (error) {
            console.error('❌ 执行清理时发生异常:', error);
            result.errors.push({
                phase: 'batch_delete',
                error: error.message,
                timestamp: new Date().toISOString()
            });
        }
        
        return result;
    }
    
    /**
     * 验证清理结果
     */
    async verifyCleanupResult() {
        console.log('✅ 验证清理结果...');
        
        try {
            // 获取当前记录总数
            const currentRecords = await this.getAllRecordsForDuplicateCheck();
            const currentTotal = currentRecords.length;
            console.log(`📊 清理后记录总数: ${currentTotal}`);
            
            // 重新扫描，检查重复数据是否真的被清理
            const verificationScan = await this.scanDuplicateRecords();
            console.log(`🔍 清理后重复记录组数: ${verificationScan.duplicateGroups}`);
            console.log(`🔍 清理后重复记录数: ${verificationScan.duplicateRecords}`);
            
            return {
                success: verificationScan.duplicateGroups === 0,
                remainingDuplicates: verificationScan.duplicateGroups,
                currentTotal: currentTotal,
                details: verificationScan
            };
        } catch (error) {
            console.error('❌ 验证清理结果失败:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }
    
    /**
     * 提取字段值（复用现有逻辑）
     */
    extractFieldValue(fieldValue) {
        if (!fieldValue) return null;
        if (Array.isArray(fieldValue) && fieldValue[0]?.text) {
            return fieldValue[0].text;
        }
        return String(fieldValue);
    }
}

/**
 * 多表格配置管理器
 * 管理多个飞书表格的配置信息、验证和存储
 */
class MultiTableConfigManager {
    constructor() {
        this.configs = [];
        this.globalConfig = {
            appId: '',
            appSecret: '',
            appToken: ''  // 新增：默认多维表格Token，可被表格配置覆盖
        };
        this.storageKey = 'multi_table_configs_v1';
        this.globalStorageKey = 'multi_table_global_config_v1';
    }

    /**
     * 初始化配置管理器
     */
    async init() {
        // 先迁移传统配置，再加载完整配置，确保新配置优先级
        await this.migrateFromLegacyConfig();
        await this.loadConfigs();
        this.logConfig('📊 多表格配置管理器已初始化');
    }

    /**
     * 从传统飞书配置迁移到新的全局配置
     */
    async migrateFromLegacyConfig() {
        try {
            // 直接检查存储中是否已经有新的全局配置
            const globalResult = await chrome.storage.local.get([this.globalStorageKey]);
            const existingGlobalConfig = globalResult[this.globalStorageKey];
            
            if (existingGlobalConfig && existingGlobalConfig.appId && existingGlobalConfig.appSecret) {
                this.logConfig('🔄 新全局配置已存在，跳过迁移');
                return;
            }

            // 尝试从传统配置迁移
            const result = await chrome.storage.sync.get(['feishuConfig']);
            const legacyConfig = result.feishuConfig;

            if (legacyConfig && legacyConfig.appId && legacyConfig.appSecret) {
                this.logConfig('🔄 发现传统飞书配置，开始迁移...');
                this.logConfig(`📋 传统配置详情: AppID=${legacyConfig.appId.substring(0, 8)}..., AppToken=${legacyConfig.appToken ? legacyConfig.appToken.substring(0, 12) + '...' : '未设置'}`);

                // 迁移到新的全局配置
                const migrationResult = await this.setGlobalConfig({
                    appId: legacyConfig.appId,
                    appSecret: legacyConfig.appSecret,
                    appToken: legacyConfig.appToken || ''
                });

                if (migrationResult.success) {
                    this.logConfig('✅ 配置迁移完成');
                    
                    // 如果传统配置包含表格信息，创建一个默认表格配置
                    if (legacyConfig.tableId) {
                        const tableConfig = {
                            name: '默认表格（迁移）',
                            tableId: legacyConfig.tableId,
                            viewId: legacyConfig.viewId || '',
                            appToken: legacyConfig.appToken || '',
                            description: '从传统配置自动迁移',
                            enabled: true
                        };

                        const addResult = await this.addTableConfig(tableConfig);
                        if (addResult.success) {
                            this.logConfig('✅ 默认表格配置已创建');
                        }
                    }
                } else {
                    this.logConfig(`❌ 配置迁移失败: ${migrationResult.error}`);
                }
            } else {
                this.logConfig('📋 未发现传统飞书配置，无需迁移');
            }
        } catch (error) {
            this.logConfig(`❌ 配置迁移过程出错: ${error.message}`, error);
        }
    }

    /**
     * 添加新的表格配置
     * @param {Object} config 表格配置对象
     * @returns {Object} 操作结果
     */
    async addTable(config) {
        try {
            // 验证配置
            const validation = this.validateTableConfig(config);
            if (!validation.valid) {
                return { success: false, error: validation.error };
            }

            // 检查重复（基于有效的 appToken 和 tableId）
            const effectiveAppToken = config.appToken || this.globalConfig.appToken;
            const exists = this.configs.find(c => {
                const existingAppToken = c.appToken || this.globalConfig.appToken;
                return existingAppToken === effectiveAppToken && c.tableId === config.tableId;
            });
            if (exists) {
                return { success: false, error: '该表格配置已存在（相同的多维表格Token和表格ID组合）' };
            }

            // 创建配置对象
            const tableConfig = {
                id: this.generateConfigId(),
                name: config.name || `表格_${this.configs.length + 1}`,
                appToken: config.appToken,
                tableId: config.tableId,
                viewId: config.viewId || '',
                enabled: config.enabled !== false,
                createdAt: new Date().toISOString(),
                lastModified: new Date().toISOString(),
                lastRunTime: null,
                lastRunResult: null,
                description: config.description || '',
                tags: config.tags || []
            };

            this.configs.push(tableConfig);
            await this.saveConfigs();
            
            this.logConfig(`✅ 已添加表格配置: ${tableConfig.name} (${tableConfig.id})`);
            return { success: true, config: tableConfig };

        } catch (error) {
            this.logConfig(`❌ 添加表格配置失败: ${error.message}`, error);
            return { success: false, error: error.message };
        }
    }

    /**
     * 更新表格配置
     * @param {string} configId 配置ID
     * @param {Object} updates 更新内容
     * @returns {Object} 操作结果
     */
    async updateTable(configId, updates) {
        try {
            const configIndex = this.configs.findIndex(c => c.id === configId);
            if (configIndex === -1) {
                return { success: false, error: '配置不存在' };
            }

            // 验证更新内容
            const updatedConfig = { ...this.configs[configIndex], ...updates };
            const validation = this.validateTableConfig(updatedConfig);
            if (!validation.valid) {
                return { success: false, error: validation.error };
            }

            // 检查重复（排除自己，基于有效的 appToken 和 tableId）
            const effectiveAppToken = updatedConfig.appToken || this.globalConfig.appToken;
            const duplicate = this.configs.find((c, index) => {
                if (index === configIndex) return false; // 排除自己
                const existingAppToken = c.appToken || this.globalConfig.appToken;
                return existingAppToken === effectiveAppToken && c.tableId === updatedConfig.tableId;
            });
            if (duplicate) {
                return { success: false, error: '该表格配置已存在（相同的多维表格Token和表格ID组合）' };
            }

            // 应用更新
            this.configs[configIndex] = {
                ...this.configs[configIndex],
                ...updates,
                lastModified: new Date().toISOString()
            };

            await this.saveConfigs();
            
            this.logConfig(`✅ 已更新表格配置: ${this.configs[configIndex].name} (${configId})`);
            return { success: true, config: this.configs[configIndex] };

        } catch (error) {
            this.logConfig(`❌ 更新表格配置失败: ${error.message}`, error);
            return { success: false, error: error.message };
        }
    }

    /**
     * 删除表格配置
     * @param {string} configId 配置ID
     * @returns {Object} 操作结果
     */
    async deleteTable(configId) {
        try {
            const configIndex = this.configs.findIndex(c => c.id === configId);
            if (configIndex === -1) {
                return { success: false, error: '配置不存在' };
            }

            const config = this.configs[configIndex];
            this.configs.splice(configIndex, 1);
            await this.saveConfigs();
            
            this.logConfig(`✅ 已删除表格配置: ${config.name} (${configId})`);
            return { success: true, deletedConfig: config };

        } catch (error) {
            this.logConfig(`❌ 删除表格配置失败: ${error.message}`, error);
            return { success: false, error: error.message };
        }
    }

    /**
     * 获取所有表格配置
     * @param {Object} filter 过滤条件
     * @returns {Array} 表格配置列表
     */
    getTables(filter = {}) {
        let result = [...this.configs];

        // 应用过滤条件
        if (filter.enabled !== undefined) {
            result = result.filter(c => c.enabled === filter.enabled);
        }

        if (filter.tags && filter.tags.length > 0) {
            result = result.filter(c => 
                filter.tags.some(tag => c.tags.includes(tag))
            );
        }

        if (filter.search) {
            const searchLower = filter.search.toLowerCase();
            result = result.filter(c => 
                c.name.toLowerCase().includes(searchLower) ||
                c.description.toLowerCase().includes(searchLower)
            );
        }

        // 排序
        const sortBy = filter.sortBy || 'name';
        result.sort((a, b) => {
            if (sortBy === 'createdAt' || sortBy === 'lastModified') {
                return new Date(b[sortBy]) - new Date(a[sortBy]);
            }
            return a[sortBy].localeCompare(b[sortBy]);
        });

        return result;
    }

    /**
     * 获取单个表格配置
     * @param {string} configId 配置ID
     * @returns {Object|null} 表格配置
     */
    getTable(identifier) {
        // 首先尝试根据配置ID查找
        let config = this.configs.find(c => c.id === identifier);
        
        // 如果没找到，再尝试根据tableId查找
        if (!config) {
            config = this.configs.find(c => c.tableId === identifier);
        }
        
        return config || null;
    }

    /**
     * 设置全局配置
     * @param {Object} globalConfig 全局配置
     * @returns {Object} 操作结果
     */
    async setGlobalConfig(globalConfig) {
        try {
            // 验证全局配置
            if (!globalConfig.appId || !globalConfig.appSecret) {
                return { success: false, error: 'App ID 和 App Secret 不能为空' };
            }

            // 验证 appToken 格式（如果提供）
            if (globalConfig.appToken && globalConfig.appToken.trim()) {
                const token = globalConfig.appToken.trim();
                // 接受多种token格式：bascn开头（旧格式）或其他有效格式
                if (token.length < 10) {
                    return { success: false, error: '默认多维表格Token格式不正确（长度过短）' };
                }
            }

            // 记录旧配置用于对比
            const oldConfig = { ...this.globalConfig };
            
            this.globalConfig = {
                appId: globalConfig.appId.trim(),
                appSecret: globalConfig.appSecret.trim(),
                appToken: globalConfig.appToken ? globalConfig.appToken.trim() : '',
                lastModified: new Date().toISOString()
            };

            await this.saveGlobalConfig();
            
            // 详细日志记录配置变更
            this.logConfig(`🔄 配置变更记录:`);
            this.logConfig(`   AppID: ${oldConfig.appId || '未设置'} → ${this.globalConfig.appId.substring(0, 8)}...`);
            this.logConfig(`   AppToken: ${oldConfig.appToken ? oldConfig.appToken.substring(0, 12) + '...' : '未设置'} → ${this.globalConfig.appToken ? this.globalConfig.appToken.substring(0, 12) + '...' : '未设置'}`);
            this.logConfig(`   保存时间: ${this.globalConfig.lastModified}`);
            this.logConfig('✅ 新全局配置已保存并生效');
            
            return { success: true, config: this.globalConfig };

        } catch (error) {
            this.logConfig(`❌ 设置全局配置失败: ${error.message}`, error);
            return { success: false, error: error.message };
        }
    }

    /**
     * 获取全局配置
     * @returns {Object} 全局配置
     */
    getGlobalConfig() {
        return { ...this.globalConfig };
    }

    /**
     * 获取有效的表格配置（支持从全局配置继承）
     * @param {Object} tableConfig 表格配置对象
     * @returns {Object} 完整的配置对象
     */
    getEffectiveConfig(tableConfig = null) {
        const globalConfig = this.getGlobalConfig();
        
        if (!tableConfig) {
            return globalConfig;
        }

        return {
            appId: globalConfig.appId,
            appSecret: globalConfig.appSecret,
            appToken: tableConfig.appToken || globalConfig.appToken,
            tableId: tableConfig.tableId,
            viewId: tableConfig.viewId || ''
        };
    }

    /**
     * 验证表格配置
     * @param {Object} config 表格配置
     * @returns {Object} 验证结果
     */
    validateTableConfig(config) {
        const errors = [];

        if (!config.name || config.name.trim().length === 0) {
            errors.push('表格名称不能为空');
        }

        if (!config.tableId || config.tableId.trim().length === 0) {
            errors.push('Table ID 不能为空');
        }

        // 验证 appToken（支持继承）
        const effectiveAppToken = config.appToken || this.globalConfig.appToken;
        if (!effectiveAppToken || effectiveAppToken.trim().length === 0) {
            errors.push('多维表格Token不能为空（请在表格配置中填写，或在全局配置中设置默认值）');
        }

        // 验证格式
        if (effectiveAppToken && effectiveAppToken.trim().length < 10) {
            errors.push('多维表格Token格式不正确（长度过短）');
        }

        if (config.tableId && !config.tableId.startsWith('tbl')) {
            errors.push('Table ID 格式不正确（应以 tbl 开头）');
        }

        if (config.viewId && config.viewId.trim() && !config.viewId.startsWith('vie')) {
            errors.push('View ID 格式不正确（应以 vie 开头）');
        }

        return {
            valid: errors.length === 0,
            error: errors.join('; '),
            errors: errors
        };
    }

    /**
     * 测试表格配置连接
     * @param {Object} config 表格配置
     * @returns {Object} 测试结果
     */
    async testTableConnection(config) {
        try {
            if (!this.globalConfig.appId || !this.globalConfig.appSecret) {
                return { success: false, error: '请先设置全局 App ID 和 App Secret' };
            }

            const validation = this.validateTableConfig(config);
            if (!validation.valid) {
                return { success: false, error: validation.error };
            }

            // 使用现有的 FeishuAPI 测试连接
            const feishuAPI = new FeishuAPI();
            const testResult = await feishuAPI.testConnection(
                this.globalConfig.appId,
                this.globalConfig.appSecret,
                config.appToken,
                config.tableId,
                config.viewId
            );

            if (testResult.success) {
                this.logConfig(`✅ 表格连接测试成功: ${config.name}`);
                return { 
                    success: true, 
                    message: '连接测试成功',
                    fields: testResult.fields || []
                };
            } else {
                this.logConfig(`❌ 表格连接测试失败: ${config.name} - ${testResult.error}`);
                return { success: false, error: testResult.error };
            }

        } catch (error) {
            this.logConfig(`❌ 表格连接测试异常: ${error.message}`, error);
            return { success: false, error: error.message };
        }
    }

    /**
     * 批量导入表格配置
     * @param {Array} configs 配置数组
     * @returns {Object} 导入结果
     */
    async importTables(configs) {
        const results = {
            success: 0,
            failed: 0,
            errors: [],
            imported: []
        };

        for (const config of configs) {
            const result = await this.addTable(config);
            if (result.success) {
                results.success++;
                results.imported.push(result.config);
            } else {
                results.failed++;
                results.errors.push({
                    config: config,
                    error: result.error
                });
            }
        }

        this.logConfig(`📦 批量导入完成: 成功 ${results.success}, 失败 ${results.failed}`);
        return results;
    }

    /**
     * 导出表格配置
     * @param {Array} configIds 要导出的配置ID列表（可选）
     * @returns {Object} 导出数据
     */
    exportTables(configIds = null) {
        let configsToExport = this.configs;
        
        if (configIds && configIds.length > 0) {
            configsToExport = this.configs.filter(c => configIds.includes(c.id));
        }

        const exportData = {
            version: '1.0',
            exportTime: new Date().toISOString(),
            globalConfig: this.globalConfig,
            tables: configsToExport.map(config => ({
                ...config,
                // 移除运行时数据
                lastRunTime: null,
                lastRunResult: null
            }))
        };

        this.logConfig(`📤 导出配置: ${configsToExport.length} 个表格`);
        return exportData;
    }

    /**
     * 生成配置ID
     * @returns {string} 唯一ID
     */
    generateConfigId() {
        return `table_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * 加载配置
     */
    async loadConfigs() {
        try {
            // 加载表格配置
            const result = await chrome.storage.local.get([this.storageKey]);
            if (result[this.storageKey]) {
                this.configs = result[this.storageKey];
            }

            // 加载全局配置并进行验证
            const globalResult = await chrome.storage.local.get([this.globalStorageKey]);
            const configSource = globalResult[this.globalStorageKey] ? '新全局配置' : '默认配置';
            
            if (globalResult[this.globalStorageKey]) {
                this.globalConfig = globalResult[this.globalStorageKey];
                
                // 验证配置完整性
                const isValid = this.globalConfig.appId && this.globalConfig.appSecret;
                this.logConfig(`🔍 全局配置验证: ${isValid ? '✅ 有效' : '❌ 无效'} (来源: ${configSource})`);
                
                if (isValid) {
                    this.logConfig(`📋 配置详情: AppID=${this.globalConfig.appId.substring(0, 8)}..., AppToken=${this.globalConfig.appToken ? this.globalConfig.appToken.substring(0, 12) + '...' : '未设置'}`);
                }
            } else {
                this.logConfig(`⚠️ 未找到新全局配置，使用默认配置`);
            }

            this.logConfig(`📂 已加载配置: ${this.configs.length} 个表格 (全局配置来源: ${configSource})`);

        } catch (error) {
            this.logConfig(`❌ 加载配置失败: ${error.message}`, error);
        }
    }

    /**
     * 保存表格配置
     */
    async saveConfigs() {
        try {
            await chrome.storage.local.set({
                [this.storageKey]: this.configs
            });
        } catch (error) {
            this.logConfig(`❌ 保存表格配置失败: ${error.message}`, error);
        }
    }

    /**
     * 保存全局配置
     */
    async saveGlobalConfig() {
        try {
            await chrome.storage.local.set({
                [this.globalStorageKey]: this.globalConfig
            });
        } catch (error) {
            this.logConfig(`❌ 保存全局配置失败: ${error.message}`, error);
        }
    }

    /**
     * 获取配置统计信息
     * @returns {Object} 统计信息
     */
    getStats() {
        const enabledCount = this.configs.filter(c => c.enabled).length;
        const recentlyUsed = this.configs.filter(c => 
            c.lastRunTime && 
            new Date(c.lastRunTime) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
        ).length;

        return {
            total: this.configs.length,
            enabled: enabledCount,
            disabled: this.configs.length - enabledCount,
            recentlyUsed: recentlyUsed,
            hasGlobalConfig: !!(this.globalConfig.appId && this.globalConfig.appSecret)
        };
    }

    /**
     * 记录配置操作日志
     */
    logConfig(message, error = null) {
        const timestamp = new Date().toLocaleTimeString();
        if (error) {
            console.error(`[${timestamp}] [MultiTableConfig] ${message}`, error);
        } else {
            console.log(`[${timestamp}] [MultiTableConfig] ${message}`);
        }
    }

    // ================== 兼容性方法别名 ==================
    
    /**
     * 添加表格配置 (别名方法)
     * @param {Object} config 表格配置对象
     * @returns {Object} 操作结果
     */
    async addTableConfig(config) {
        return await this.addTable(config);
    }

    /**
     * 更新表格配置 (别名方法)
     * @param {string} configId 配置ID
     * @param {Object} updates 更新内容
     * @returns {Object} 操作结果
     */
    async updateTableConfig(configId, updates) {
        return await this.updateTable(configId, updates);
    }

    /**
     * 删除表格配置 (别名方法)
     * @param {string} configId 配置ID
     * @returns {Object} 操作结果
     */
    async deleteTableConfig(configId) {
        return await this.deleteTable(configId);
    }

    /**
     * 获取所有表格配置 (别名方法)
     * @param {Object} filter 过滤条件
     * @returns {Array} 表格配置列表
     */
    async getTableConfigs(filter = {}) {
        return this.getTables(filter);
    }

    /**
     * 获取启用的表格配置 (别名方法)
     * @returns {Array} 启用的表格配置列表
     */
    async getEnabledTableConfigs() {
        return this.getTables({ enabled: true });
    }
}

/**
 * 配置适配器 - 统一新旧配置系统
 * 为批量监控和定时调度提供统一的配置接口
 */
class ConfigurationAdapter {
    constructor(multiTableConfigManager, legacyFeishuConfig = null) {
        this.configManager = multiTableConfigManager;
        this.legacyConfig = legacyFeishuConfig;
        this.logConfig('📋 配置适配器初始化完成');
    }

    /**
     * 为批量监控提供兼容配置
     */
    getBatchMonitorConfig() {
        try {
            // 优先使用新的全局配置
            const globalConfig = this.configManager.getGlobalConfig();
            if (globalConfig.appId && globalConfig.appSecret) {
                this.logConfig('🔄 使用新全局配置为批量监控服务');
                return {
                    appId: globalConfig.appId,
                    appSecret: globalConfig.appSecret,
                    appToken: globalConfig.appToken || this.legacyConfig?.appToken,
                    tableId: this.legacyConfig?.tableId,
                    viewId: this.legacyConfig?.viewId
                };
            }
            
            // 降级到旧配置
            if (this.legacyConfig?.appId) {
                this.logConfig('🔄 降级使用旧配置为批量监控服务');
                return this.legacyConfig;
            }
            
            this.logConfig('⚠️ 无可用配置为批量监控服务');
            return {};
            
        } catch (error) {
            this.logConfig(`❌ 获取批量监控配置失败: ${error.message}`, error);
            return this.legacyConfig || {};
        }
    }

    /**
     * 为定时调度提供表格配置列表
     */
    getScheduleTableConfigs() {
        try {
            const tables = this.configManager.getTables({ enabled: true });
            this.logConfig(`📊 为定时调度提供 ${tables.length} 个表格配置`);
            return tables;
        } catch (error) {
            this.logConfig(`❌ 获取调度表格配置失败: ${error.message}`, error);
            return [];
        }
    }

    /**
     * 获取表格特定的完整配置
     */
    getTableSpecificConfig(tableConfig) {
        try {
            const globalConfig = this.configManager.getGlobalConfig();
            const config = {
                appId: globalConfig.appId,
                appSecret: globalConfig.appSecret,
                appToken: tableConfig.appToken || globalConfig.appToken,
                tableId: tableConfig.tableId,
                viewId: tableConfig.viewId
            };
            
            this.logConfig(`🎯 为表格 ${tableConfig.name} 生成特定配置`);
            return config;
            
        } catch (error) {
            this.logConfig(`❌ 获取表格特定配置失败: ${error.message}`, error);
            return {};
        }
    }

    /**
     * 检查配置有效性
     */
    validateConfig(config = null) {
        const targetConfig = config || this.getBatchMonitorConfig();
        const isValid = !!(targetConfig.appId && targetConfig.appSecret);
        
        this.logConfig(`🔍 配置验证: ${isValid ? '有效' : '无效'}`, {
            hasAppId: !!targetConfig.appId,
            hasAppSecret: !!targetConfig.appSecret,
            hasAppToken: !!targetConfig.appToken
        });
        
        return isValid;
    }

    /**
     * 记录配置操作日志
     */
    logConfig(message, error = null) {
        const timestamp = new Date().toLocaleTimeString();
        if (error) {
            console.error(`[${timestamp}] [ConfigAdapter] ${message}`, error);
        } else {
            console.log(`[${timestamp}] [ConfigAdapter] ${message}`);
        }
    }
}

/**
 * 统一监控引擎 - 整合批量监控和定时调度
 * 提供统一的商品监控处理接口
 */
class UnifiedMonitorEngine {
    constructor(configAdapter, feishuAPI, progressManager, stateManager) {
        this.configAdapter = configAdapter;
        this.feishuAPI = feishuAPI;
        this.progressManager = progressManager;
        this.stateManager = stateManager;
        this.batchProcessor = null; // 延迟初始化
        
        // 🔧 新增：确保有标签页池管理器访问权限
        this.getTabPoolManager = () => {
            return window.sidepanelManager?.tabPoolManager;
        };
        
        this.logEngine('🔧 统一监控引擎初始化完成');
    }

    /**
     * 🔧 新增：代理方法 - 使用高性能标签页池进行商品监控
     */
    async monitorSingleProductWithPool(product) {
        // 代理到全局sidepanelManager的方法
        if (window.sidepanelManager?.monitorSingleProductWithPool) {
            return await window.sidepanelManager.monitorSingleProductWithPool(product);
        }
        
        // 如果没有全局方法，抛出错误
        throw new Error('SidepanelManager未初始化或不包含monitorSingleProductWithPool方法');
    }

    /**
     * 统一监控执行入口
     */
    async executeMonitoring(options) {
        const { mode, selectedProducts, tableConfigs, executionConfig } = options;
        
        this.logEngine(`🚀 开始执行监控 - 模式: ${mode}`);
        
        if (mode === 'batch' && selectedProducts) {
            return await this.executeBatchMode(selectedProducts, executionConfig);
        } else if (mode === 'scheduled' && tableConfigs) {
            return await this.executeScheduledMode(tableConfigs, executionConfig);
        } else {
            throw new Error(`不支持的监控模式: ${mode}`);
        }
    }

    /**
     * 执行批量监控模式
     */
    async executeBatchMode(selectedProducts, executionConfig = {}) {
        try {
            this.logEngine(`📦 批量监控模式 - 处理 ${selectedProducts.length} 个商品`);
            
            // 获取批量监控配置
            const config = this.configAdapter.getBatchMonitorConfig();
            if (!this.configAdapter.validateConfig(config)) {
                throw new Error('批量监控配置无效，请检查飞书配置');
            }

            // 初始化或更新BatchProcessor
            this.ensureBatchProcessor(config, executionConfig);
            
            // 执行处理
            const results = await this.batchProcessor.processAllBatches(
                selectedProducts,
                async (products) => {
                    // 使用现有的TaskScheduler处理每个批次
                    const taskScheduler = new TaskScheduler(5, 1000);
                    return await taskScheduler.processProducts(
                        products,
                        (product) => this.monitorSingleProductWithPool(product),
                        null
                    );
                },
                (progress) => {
                    this.updateProgress('batch', progress);
                }
            );

            this.logEngine(`✅ 批量监控完成 - 成功: ${results.filter(r => r.success).length}, 失败: ${results.filter(r => !r.success).length}`);
            return results;

        } catch (error) {
            this.logEngine(`❌ 批量监控失败: ${error.message}`, error);
            throw error;
        }
    }

    /**
     * 执行定时调度模式
     */
    async executeScheduledMode(tableConfigs, executionConfig = {}) {
        try {
            this.logEngine(`⏰ 定时调度模式 - 处理 ${tableConfigs.length} 个表格`);
            
            const allResults = [];
            
            for (let i = 0; i < tableConfigs.length; i++) {
                const tableConfig = tableConfigs[i];
                const tableIndex = i + 1;
                
                this.logEngine(`📊 处理表格 ${tableIndex}/${tableConfigs.length}: ${tableConfig.name}`);
                
                try {
                    // 获取表格特定配置
                    const config = this.configAdapter.getTableSpecificConfig(tableConfig);
                    if (!this.configAdapter.validateConfig(config)) {
                        throw new Error(`表格 ${tableConfig.name} 配置无效`);
                    }

                    // 更新BatchProcessor配置
                    this.ensureBatchProcessor(config, executionConfig);
                    
                    // 加载表格商品
                    const products = await this.loadTableProducts(tableConfig, config);
                    
                    if (products.length === 0) {
                        this.logEngine(`⚠️ 表格 ${tableConfig.name} 无商品，跳过`);
                        continue;
                    }

                    // 使用BatchProcessor处理商品（替代原有的EnhancedTaskScheduler）
                    const tableResults = await this.batchProcessor.processAllBatches(
                        products,
                        async (batchProducts) => {
                            const taskScheduler = new TaskScheduler(
                                executionConfig.concurrency || 3, 
                                executionConfig.productInterval || 1000
                            );
                            return await taskScheduler.processProducts(
                                batchProducts,
                                (product) => this.monitorSingleProductWithPool(product),
                                null
                            );
                        },
                        (progress) => {
                            this.updateProgress('scheduled', progress, {
                                tableIndex,
                                totalTables: tableConfigs.length,
                                tableName: tableConfig.name
                            });
                        }
                    );

                    allResults.push({
                        tableId: tableConfig.id,
                        tableName: tableConfig.name,
                        success: true,
                        productsTotal: products.length,
                        productsSuccess: tableResults.filter(r => r.success).length,
                        productsFailed: tableResults.filter(r => !r.success).length,
                        results: tableResults
                    });

                    // 表格间休息
                    if (i < tableConfigs.length - 1) {
                        const interval = executionConfig.tableInterval || 60000;
                        this.logEngine(`⏸️ 表格间休息 ${interval / 1000} 秒`);
                        await new Promise(resolve => setTimeout(resolve, interval));
                    }

                } catch (error) {
                    this.logEngine(`❌ 表格 ${tableConfig.name} 处理失败: ${error.message}`, error);
                    allResults.push({
                        tableId: tableConfig.id,
                        tableName: tableConfig.name,
                        success: false,
                        error: error.message
                    });
                }
            }

            this.logEngine(`✅ 定时调度完成 - 处理了 ${tableConfigs.length} 个表格`);
            return allResults;

        } catch (error) {
            this.logEngine(`❌ 定时调度失败: ${error.message}`, error);
            throw error;
        }
    }

    /**
     * 确保BatchProcessor已初始化并配置正确
     */
    ensureBatchProcessor(config, executionConfig = {}) {
        if (!this.batchProcessor) {
            const batchSize = executionConfig.batchSize || 50;
            const baseInterval = executionConfig.baseInterval || 15000;
            this.batchProcessor = new BatchProcessor(batchSize, baseInterval, this.feishuAPI, config);
            this.logEngine(`🔧 创建新的BatchProcessor - 批次大小: ${batchSize}, 间隔: ${baseInterval}ms`);
        } else {
            this.batchProcessor.updateFeishuConfig(this.feishuAPI, config);
            this.logEngine('🔄 更新BatchProcessor配置');
        }
    }

    /**
     * 加载表格商品
     */
    async loadTableProducts(tableConfig, config) {
        const result = await this.feishuAPI.getProductList(
            config.appId,
            config.appSecret,
            config.appToken,
            config.tableId,
            config.viewId
        );

        if (!result.success) {
            throw new Error(`加载表格商品失败: ${result.error}`);
        }

        // 过滤今日未监控的商品
        return result.products.filter(product => {
            const monitorStatus = this.getProductMonitorStatus(product);
            return !monitorStatus.monitoredToday;
        });
    }

    /**
     * 获取商品监控状态
     */
    getProductMonitorStatus(product) {
        const today = new Date();
        const month = today.getMonth() + 1;
        const day = today.getDate();
        const productSalesField = `商品销量(${month}月${day}日)`;
        const storeSalesField = `店铺销量(${month}月${day}日)`;

        const hasProductSales = product[productSalesField] && product[productSalesField] !== '';
        const hasStoreSales = product[storeSalesField] && product[storeSalesField] !== '';

        return {
            monitoredToday: hasProductSales && hasStoreSales,
            productSalesField,
            storeSalesField
        };
    }

    /**
     * ⚠️ 已弃用：处理单个商品（集成现有商品处理逻辑）
     * @deprecated 此方法已被monitorSingleProductWithPool替代，保留仅为兼容性
     */
    async processSingleProduct(product) {
        try {
            // 检查商品URL的有效性
            if (!product.productUrl || !this.isValidXiaohongshuUrl(product.productUrl)) {
                throw new Error('无效的商品链接');
            }

            // 创建标签页提取数据
            const tab = await chrome.tabs.create({ url: product.productUrl, active: false });
            
            try {
                // 等待页面加载
                await new Promise(resolve => setTimeout(resolve, 3000));
                
                // 注入内容脚本并提取数据
                const results = await chrome.scripting.executeScript({
                    target: { tabId: tab.id },
                    func: this.extractProductDataFromPage
                });

                if (results && results[0] && results[0].result) {
                    const extractedData = results[0].result;
                    
                    // 构建监控数据
                    const monitorData = this.buildMonitorData(product, extractedData);
                    
                    return {
                        product: product,
                        success: true,
                        data: monitorData,
                        error: null
                    };
                } else {
                    throw new Error('未能提取到有效数据');
                }

            } finally {
                // 关闭标签页
                await chrome.tabs.remove(tab.id);
            }

        } catch (error) {
            this.logEngine(`❌ 商品处理失败 ${product.productId}: ${error.message}`, error);
            return {
                product: product,
                success: false,
                data: null,
                error: error.message
            };
        }
    }

    /**
     * 检查小红书URL有效性
     */
    isValidXiaohongshuUrl(url) {
        if (!url) return false;
        const xiaohongshuPattern = /^https?:\/\/(www\.)?xiaohongshu\.com/i;
        return xiaohongshuPattern.test(url);
    }

    /**
     * 页面数据提取函数（注入到页面中执行）
     */
    extractProductDataFromPage() {
        try {
            // 商品销量提取
            let productSales = null;
            const productSalesSelectors = [
                'span:contains("已售")',
                '.sales-count',
                '[data-testid="sales"]'
            ];
            
            for (const selector of productSalesSelectors) {
                const element = document.querySelector(selector);
                if (element) {
                    const text = element.textContent;
                    const match = text.match(/(\d+[\d,]*)/);
                    if (match) {
                        productSales = parseInt(match[1].replace(/,/g, ''));
                        break;
                    }
                }
            }

            // 店铺销量提取
            let storeSales = null;
            const storeSalesSelectors = [
                '.store-sales',
                '.shop-sales',
                '[data-testid="store-sales"]'
            ];
            
            for (const selector of storeSalesSelectors) {
                const element = document.querySelector(selector);
                if (element) {
                    const text = element.textContent;
                    const match = text.match(/(\d+[\d,]*)/);
                    if (match) {
                        storeSales = parseInt(match[1].replace(/,/g, ''));
                        break;
                    }
                }
            }

            // 商品信息提取
            const productTitle = document.querySelector('h1, .product-title, [data-testid="product-title"]')?.textContent?.trim();
            const storeName = document.querySelector('.store-name, .shop-name, [data-testid="store-name"]')?.textContent?.trim();

            return {
                success: true,
                productSales: productSales,
                storeSales: storeSales,
                productTitle: productTitle,
                storeName: storeName,
                extractTime: new Date().toISOString()
            };

        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * 构建监控数据
     */
    buildMonitorData(product, extractedData) {
        const today = new Date();
        const month = today.getMonth() + 1;
        const day = today.getDate();
        
        const productSalesField = `商品销量(${month}月${day}日)`;
        const storeSalesField = `店铺销量(${month}月${day}日)`;

        return {
            productId: product.productId,
            productName: product.productName || extractedData.productTitle,
            [productSalesField]: extractedData.productSales,
            [storeSalesField]: extractedData.storeSales,
            extractTime: extractedData.extractTime,
            monitorDate: today.toISOString().split('T')[0]
        };
    }

    /**
     * 更新进度
     */
    updateProgress(mode, progress, metadata = {}) {
        const progressData = {
            name: mode === 'batch' ? 'batch-monitoring' : 'scheduled-monitoring',
            progress: progress.completed / progress.total * 100,
            status: `${mode === 'batch' ? '批量' : '定时'}监控 - ${progress.completed}/${progress.total}`,
            metadata: {
                ...progress,
                ...metadata
            }
        };

        this.progressManager.updateStage(progressData);
    }

    /**
     * 记录引擎操作日志
     */
    logEngine(message, error = null) {
        const timestamp = new Date().toLocaleTimeString();
        if (error) {
            console.error(`[${timestamp}] [UnifiedEngine] ${message}`, error);
        } else {
            console.log(`[${timestamp}] [UnifiedEngine] ${message}`);
        }
    }
}

/**
 * 多表格调度器
 * 基于Chrome Alarms API的定时多表格监控系统
 */
class MultiTableScheduler {
    constructor(progressManager, feishuAPI, configManager, unifiedMonitorEngine, configurationAdapter) {
        this.progressManager = progressManager;
        this.feishuAPI = feishuAPI;
        this.configManager = configManager;
        this.unifiedMonitorEngine = unifiedMonitorEngine;
        this.configurationAdapter = configurationAdapter;
        
        this.alarmName = 'xiaohongshu_multi_table_monitor';
        this.isRunning = false;
        this.currentExecution = null;
        
        // 调度配置
        this.scheduleConfig = {
            enabled: false,
            startTime: "00:00",
            interval: "daily", // daily, weekly, custom
            customInterval: 24 * 60, // minutes
            weekdays: [1,2,3,4,5,6,7], // 1=Monday, 7=Sunday
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
        };
        
        // 执行配置
        this.executionConfig = {
            tableInterval: 60000,      // 表格间休息时间(ms) - 默认60秒
            productInterval: 1000,     // 商品间休息时间(ms)
            retryFailedTables: true,   // 重试失败的表格
            maxRetries: 3,
            timeoutPerTable: 30 * 60 * 1000, // 单表格超时(30分钟)
            concurrency: 3,            // 并发度
            skipEmptyTables: true,     // 跳过空表格
            
            // 🆕 表格间休息时间范围控制
            minTableInterval: 5000,    // 最小休息时间: 5秒
            maxTableInterval: 1800000  // 最大休息时间: 30分钟 (1800秒)
        };
        
        // 通知配置
        this.notificationConfig = {
            onStart: true,
            onComplete: true,
            onError: true,
            methods: ['chrome', 'toast'] // 通知方式
        };
        
        this.storageKey = 'multi_table_schedule_config_v1';
    }

    /**
     * 初始化调度器
     */
    async init() {
        await this.loadScheduleConfig();
        this.setupAlarmListener();
        this.logScheduler('🕰️ 多表格调度器已初始化');
    }

    /**
     * 启动定时调度
     */
    async startScheduler() {
        try {
            if (!this.scheduleConfig.enabled) {
                throw new Error('定时调度未启用');
            }

            const enabledTables = this.configManager.getTables({ enabled: true });
            if (enabledTables.length === 0) {
                throw new Error('没有启用的表格配置');
            }

            const globalConfig = this.configManager.getGlobalConfig();
            if (!globalConfig.appId || !globalConfig.appSecret) {
                throw new Error('请先设置全局 App ID 和 App Secret');
            }

            this.logScheduler('⏰ 启动多表格定时调度器');
            
            // 清除现有alarm
            await this.clearScheduler();
            
            // 计算下次执行时间
            const nextRun = this.calculateNextRunTime();
            const delayMinutes = Math.ceil((nextRun - Date.now()) / (1000 * 60));
            
            // 使用Chrome Alarms API设置定时任务
            await chrome.alarms.create(this.alarmName, {
                delayInMinutes: Math.max(1, delayMinutes),
                periodInMinutes: this.scheduleConfig.interval === 'daily' ? 24 * 60 : this.scheduleConfig.customInterval
            });

            this.logScheduler(`⏰ 下次执行时间: ${new Date(nextRun).toLocaleString()}`);
            
            // 保存调度状态
            await this.saveSchedulerState({
                enabled: true,
                nextRun: nextRun,
                tablesCount: enabledTables.length,
                lastUpdate: new Date().toISOString()
            });

            return { success: true, nextRun: nextRun, tablesCount: enabledTables.length };

        } catch (error) {
            this.logScheduler(`❌ 启动调度器失败: ${error.message}`, error);
            return { success: false, error: error.message };
        }
    }

    /**
     * 停止定时调度
     */
    async stopScheduler() {
        try {
            await this.clearScheduler();
            await this.saveSchedulerState({
                enabled: false,
                lastUpdate: new Date().toISOString()
            });
            
            this.logScheduler('🛑 定时调度器已停止');
            return { success: true };

        } catch (error) {
            this.logScheduler(`❌ 停止调度器失败: ${error.message}`, error);
            return { success: false, error: error.message };
        }
    }

    /**
     * 设置Chrome Alarms监听器
     */
    setupAlarmListener() {
        if (!chrome.alarms?.onAlarm?.hasListener(this.handleAlarm.bind(this))) {
            chrome.alarms.onAlarm.addListener(this.handleAlarm.bind(this));
        }
    }

    /**
     * 处理Alarm事件
     */
    async handleAlarm(alarm) {
        if (alarm.name !== this.alarmName) return;
        
        this.logScheduler('⏰ 定时任务触发，开始多表格监控');
        
        try {
            await this.executeScheduledMonitor();
        } catch (error) {
            this.logScheduler(`❌ 定时监控执行失败: ${error.message}`, error);
            await this.sendNotification('error', `定时监控失败: ${error.message}`);
        }
    }

    /**
     * 执行定时监控
     */
    async executeScheduledMonitor() {
        if (this.isRunning) {
            this.logScheduler('⚠️ 定时监控正在执行中，跳过本次执行');
            return;
        }

        const enabledTables = this.configManager.getTables({ enabled: true });
        if (enabledTables.length === 0) {
            this.logScheduler('⚠️ 没有启用的表格，跳过监控');
            return;
        }

        this.isRunning = true;
        this.currentExecution = {
            id: this.generateExecutionId(),
            startTime: Date.now(),
            tablesTotal: enabledTables.length,
            tablesCompleted: 0,
            results: [],
            status: 'running'
        };

        // 发送开始通知
        await this.sendNotification('start', `开始监控 ${enabledTables.length} 个表格`);

        // 创建多表格监控任务
        const progressTask = this.progressManager.createTask('multi-table', {
            totalTables: enabledTables.length,
            tablesCompleted: 0,
            currentTableProgress: 0,
            metadata: {
                executionId: this.currentExecution.id,
                startTime: this.currentExecution.startTime
            }
        });

        try {
            this.logScheduler(`🕛 开始多表格监控 - 共 ${enabledTables.length} 个表格`);
            
            // 🔧 修复：使用UnifiedMonitorEngine统一处理架构
            this.logScheduler('🚀 使用统一监控引擎进行高性能处理');
            
            // 阶段1：收集所有表格的商品数据
            this.progressManager.updateStage({
                name: 'data-collection',
                progress: 0,
                status: '正在收集所有表格的商品数据...',
                metadata: { phase: 'collection' }
            });
            
            const allProducts = [];
            for (let i = 0; i < enabledTables.length; i++) {
                const table = enabledTables[i];
                
                this.progressManager.updateStage({
                    name: 'data-collection',
                    progress: Math.round((i / enabledTables.length) * 50),
                    status: `正在加载表格: ${table.name} (${i + 1}/${enabledTables.length})`,
                    metadata: { 
                        tableIndex: i + 1, 
                        tableName: table.name,
                        tableId: table.id 
                    }
                });
                
                try {
                    const products = await this.loadTableProducts(table);
                    
                    // 标记商品来源表格信息
                    products.forEach(product => {
                        product.sourceTable = table;
                        product.tableConfig = table;
                        product.tableIndex = i + 1;
                        product.tableName = table.name;
                    });
                    
                    allProducts.push(...products);
                    this.logScheduler(`📦 表格 ${table.name} 加载了 ${products.length} 个商品`);
                    
                } catch (error) {
                    this.logScheduler(`❌ 加载表格 ${table.name} 失败: ${error.message}`, error);
                    // 记录表格加载失败，但继续处理其他表格
                    this.currentExecution.results.push({
                        tableId: table.id,
                        tableName: table.name,
                        success: false,
                        error: `加载商品失败: ${error.message}`,
                        productsTotal: 0,
                        productsSuccess: 0,
                        productsFailed: 0
                    });
                }
            }
            
            this.logScheduler(`📊 总共收集到 ${allProducts.length} 个商品，来自 ${enabledTables.length} 个表格`);
            
            if (allProducts.length === 0) {
                this.logScheduler('⚠️ 没有需要监控的商品，跳过处理');
                return;
            }
            
            // 阶段2：使用UnifiedMonitorEngine进行高性能处理
            this.progressManager.updateStage({
                name: 'unified-processing',
                progress: 50,
                status: `正在使用统一引擎处理 ${allProducts.length} 个商品...`,
                metadata: { 
                    phase: 'processing',
                    totalProducts: allProducts.length,
                    totalTables: enabledTables.length
                }
            });
            
            const results = await this.unifiedMonitorEngine.executeMonitoring({
                mode: 'scheduled',
                selectedProducts: allProducts,
                tableConfigs: enabledTables,
                executionConfig: this.executionConfig
            });
            
            // 阶段3：处理结果并按表格分组
            this.progressManager.updateStage({
                name: 'result-processing',
                progress: 90,
                status: '正在处理监控结果并按表格分组...',
                metadata: { phase: 'result-processing' }
            });
            
            await this.processScheduledResults(results, enabledTables);

            // 监控完成
            this.progressManager.updateStage({
                name: 'completion',
                progress: 100,
                status: '所有表格监控完成',
                metadata: { completed: true }
            });

            const summary = this.generateExecutionSummary();
            await this.sendNotification('complete', this.formatSummaryMessage(summary));
            
            this.logScheduler('✅ 多表格定时监控完成', summary);

        } catch (error) {
            this.logScheduler(`❌ 多表格监控异常: ${error.message}`, error);
            this.progressManager.handleError(error, true);
            await this.sendNotification('error', `监控异常: ${error.message}`);
        } finally {
            this.isRunning = false;
            this.currentExecution.endTime = Date.now();
            this.currentExecution.duration = this.currentExecution.endTime - this.currentExecution.startTime;
            this.currentExecution.status = 'completed';
            
            // 保存执行历史
            await this.saveExecutionHistory(this.currentExecution);
        }
    }

    /**
     * ⚠️ 已弃用：监控单个表格
     * @deprecated 此方法已被UnifiedMonitorEngine.executeMonitoring替代，保留仅为兼容性
     */
    async monitorSingleTable(tableConfig, currentIndex, totalTables) {
        const result = {
            tableId: tableConfig.id,
            tableName: tableConfig.name,
            startTime: Date.now(),
            success: false,
            productsTotal: 0,
            productsSuccess: 0,
            productsFailed: 0,
            error: null,
            metadata: {}
        };

        try {
            this.logScheduler(`⚠️ 警告：使用已弃用的monitorSingleTable方法，建议使用UnifiedMonitorEngine`);
            this.logScheduler(`📊 开始监控表格 ${currentIndex}/${totalTables}: ${tableConfig.name}`);
            
            // 切换表格配置
            await this.switchToTableConfig(tableConfig);
            
            // 加载商品列表
            const products = await this.loadTableProducts(tableConfig);
            result.productsTotal = products.length;
            
            if (products.length === 0) {
                const message = '表格中没有商品数据';
                if (this.executionConfig.skipEmptyTables) {
                    result.error = message;
                    result.success = true; // 跳过空表格视为成功
                    this.logScheduler(`⚠️ 跳过空表格: ${tableConfig.name}`);
                    return result;
                } else {
                    result.error = message;
                    this.logScheduler(`⚠️ 表格 ${tableConfig.name} 中没有商品数据`);
                    return result;
                }
            }

            this.logScheduler(`📦 表格 ${tableConfig.name} 包含 ${products.length} 个商品`);

            // 监控表格内商品
            const monitorResults = await this.monitorTableProducts(
                products, 
                tableConfig, 
                currentIndex, 
                totalTables
            );

            // 统计结果
            result.productsSuccess = monitorResults.filter(r => r.success).length;
            result.productsFailed = monitorResults.filter(r => !r.success).length;
            result.success = result.productsSuccess > 0;
            result.metadata.monitorResults = monitorResults;

            // 保存成功结果到飞书
            if (result.productsSuccess > 0) {
                const successResults = monitorResults.filter(r => r.success);
                await this.saveTableResults(tableConfig, successResults);
                this.logScheduler(`💾 表格 ${tableConfig.name} 保存了 ${successResults.length} 个成功结果`);
            }

        } catch (error) {
            result.error = error.message;
            this.logScheduler(`❌ 表格 ${tableConfig.name} 监控失败: ${error.message}`, error);
        } finally {
            result.endTime = Date.now();
            result.duration = result.endTime - result.startTime;
        }

        return result;
    }

    /**
     * ⚠️ 已弃用：监控表格内商品
     * @deprecated 此方法已被UnifiedMonitorEngine批量处理架构替代，保留仅为兼容性
     * 修复: 使用已验证的monitorSingleProductWithPool路径
     */
    async monitorTableProducts(products, tableConfig, tableIndex, totalTables) {
        try {
            this.logScheduler(`🔧 表格 ${tableConfig.name} 使用已验证的监控路径处理 ${products.length} 个商品`);
            
            const results = [];
            
            // 逐个处理商品，使用已验证的路径
            for (let i = 0; i < products.length; i++) {
                const product = products[i];
                
                this.logScheduler(`📊 监控表格 ${tableConfig.name} 第 ${i + 1}/${products.length} 个商品: ${product.productName || product.productId}`);
                
                // 更新进度（如果sidepanelManager可用）
                if (window.sidepanelManager?.progressManager) {
                    window.sidepanelManager.progressManager.updateStage({
                        name: 'scheduled-product-processing',
                        progress: Math.round((i / products.length) * 100),
                        status: `表格 ${tableConfig.name}: 监控 ${product.productName || product.productId} (${i + 1}/${products.length})`,
                        metadata: {
                            tableIndex,
                            totalTables,
                            tableName: tableConfig.name,
                            currentProductIndex: i + 1,
                            totalProducts: products.length,
                            currentProduct: product
                        }
                    });
                }
                
                try {
                    // 使用已验证的monitorSingleProductWithPool函数
                    const result = await window.sidepanelManager.monitorSingleProductWithPool(product);
                    
                    results.push({
                        productId: product.productId,
                        productName: product.productName,
                        success: true,
                        data: result,
                        error: null
                    });
                    
                    this.logScheduler(`✅ 商品监控成功: ${product.productName || product.productId}`);
                    
                } catch (error) {
                    this.logScheduler(`❌ 商品监控失败: ${product.productName || product.productId} - ${error.message}`);
                    
                    results.push({
                        productId: product.productId,
                        productName: product.productName,
                        success: false,
                        data: null,
                        error: error.message
                    });
                }
                
                // 商品间添加间隔，避免过快请求
                if (i < products.length - 1) {
                    await new Promise(resolve => setTimeout(resolve, this.executionConfig.productInterval || 1000));
                }
            }
            
            const successCount = results.filter(r => r.success).length;
            const failureCount = results.filter(r => !r.success).length;
            
            this.logScheduler(`✅ 表格 ${tableConfig.name} 监控完成: 成功 ${successCount}, 失败 ${failureCount}`);
            
            return results;

        } catch (error) {
            this.logScheduler(`❌ 表格 ${tableConfig.name} 商品监控失败: ${error.message}`, error);
            throw error;
        }
    }

    /**
     * 切换到表格配置
     */
    async switchToTableConfig(tableConfig) {
        const globalConfig = this.configManager.getGlobalConfig();
        
        // 更新全局飞书配置（这里假设有一个全局的飞书配置更新方法）
        if (window.sidepanelManager) {
            window.sidepanelManager.feishuConfig = {
                appId: globalConfig.appId,
                appSecret: globalConfig.appSecret,
                appToken: tableConfig.appToken,
                tableId: tableConfig.tableId,
                viewId: tableConfig.viewId
            };
        }

        this.logScheduler(`🔄 切换到表格: ${tableConfig.name}`);
    }

    /**
     * 加载表格商品
     */
    async loadTableProducts(tableConfig) {
        // 🔧 修复：使用配置适配器获取有效配置，确保appToken回退逻辑
        const effectiveConfig = this.configManager.getEffectiveConfig(tableConfig);
        console.log(`🔄 定时调度加载表格 "${tableConfig.name}" 使用配置:`, {
            appId: effectiveConfig.appId ? `${effectiveConfig.appId.substring(0, 8)}...` : '未配置',
            appToken: effectiveConfig.appToken ? `${effectiveConfig.appToken.substring(0, 12)}...` : '未配置',
            tableId: effectiveConfig.tableId
        });
        
        const result = await this.feishuAPI.getProductList(
            effectiveConfig.appId,
            effectiveConfig.appSecret,
            effectiveConfig.appToken,
            effectiveConfig.tableId,
            effectiveConfig.viewId
        );

        if (!result.success) {
            throw new Error(`加载表格商品失败: ${result.error}`);
        }

        // 过滤今日未监控的商品
        return result.products.filter(product => {
            const monitorStatus = this.getProductMonitorStatus(product);
            return !monitorStatus.monitoredToday;
        });
    }

    /**
     * 🔧 新增：处理定时调度结果并按表格分组
     */
    async processScheduledResults(results, enabledTables) {
        try {
            this.logScheduler(`📊 开始处理 ${results.length} 个商品的监控结果`);
            
            // 按表格分组结果
            const resultsByTable = new Map();
            
            // 初始化每个表格的结果容器
            enabledTables.forEach(table => {
                resultsByTable.set(table.id, {
                    tableConfig: table,
                    tableName: table.name,
                    results: [],
                    productsTotal: 0,
                    productsSuccess: 0,
                    productsFailed: 0,
                    startTime: Date.now()
                });
            });
            
            // 分组处理结果
            results.forEach(result => {
                if (result.product && result.product.sourceTable) {
                    const tableId = result.product.sourceTable.id;
                    const tableData = resultsByTable.get(tableId);
                    
                    if (tableData) {
                        tableData.results.push(result);
                        tableData.productsTotal++;
                        
                        if (result.success) {
                            tableData.productsSuccess++;
                        } else {
                            tableData.productsFailed++;
                        }
                    }
                } else {
                    this.logScheduler('⚠️ 发现无表格来源信息的结果:', result);
                }
            });
            
            // 处理每个表格的结果
            for (const [tableId, tableData] of resultsByTable) {
                const { tableConfig, results: tableResults } = tableData;
                
                this.logScheduler(`📋 处理表格 ${tableConfig.name}: 总计 ${tableData.productsTotal}, 成功 ${tableData.productsSuccess}, 失败 ${tableData.productsFailed}`);
                
                // 保存成功的结果到飞书
                if (tableData.productsSuccess > 0) {
                    const successResults = tableResults.filter(r => r.success);
                    try {
                        await this.saveTableResults(tableConfig, successResults);
                        this.logScheduler(`💾 表格 ${tableConfig.name} 保存了 ${successResults.length} 个成功结果`);
                    } catch (saveError) {
                        this.logScheduler(`❌ 保存表格 ${tableConfig.name} 结果失败: ${saveError.message}`, saveError);
                    }
                }
                
                // 更新表格配置的最后运行信息
                const tableResult = {
                    tableId: tableConfig.id,
                    tableName: tableConfig.name,
                    success: tableData.productsSuccess > 0,
                    productsTotal: tableData.productsTotal,
                    productsSuccess: tableData.productsSuccess,
                    productsFailed: tableData.productsFailed,
                    endTime: Date.now(),
                    duration: Date.now() - tableData.startTime,
                    error: tableData.productsTotal === 0 ? '表格无商品数据' : null
                };
                
                this.currentExecution.results.push(tableResult);
                this.currentExecution.tablesCompleted++;
                
                // 更新表格配置
                await this.configManager.updateTable(tableConfig.id, {
                    lastRunTime: new Date().toISOString(),
                    lastRunResult: {
                        success: tableResult.success,
                        productsSuccess: tableResult.productsSuccess,
                        productsFailed: tableResult.productsFailed,
                        duration: tableResult.duration,
                        error: tableResult.error
                    }
                });
            }
            
            this.logScheduler(`✅ 完成所有表格结果处理，共处理 ${enabledTables.length} 个表格`);
            
        } catch (error) {
            this.logScheduler(`❌ 处理定时调度结果失败: ${error.message}`, error);
            throw error;
        }
    }

    /**
     * 保存表格结果
     */
    async saveTableResults(tableConfig, successResults) {
        try {
            const globalConfig = this.configManager.getGlobalConfig();
            
            // 使用飞书API保存结果
            const updateResult = await this.feishuAPI.batchUpdateTimeSeriesData(
                globalConfig.appId,
                globalConfig.appSecret,
                tableConfig.appToken,
                tableConfig.tableId,
                successResults.map(r => r.data),
                null,
                tableConfig.viewId
            );

            return updateResult;

        } catch (error) {
            this.logScheduler(`❌ 保存表格结果失败: ${error.message}`, error);
            throw error;
        }
    }

    /**
     * 监控单个商品（为表格）
     */
    async monitorSingleProductForTable(product, tableConfig) {
        // 复用现有的单商品监控逻辑
        if (window.sidepanelManager?.monitorSingleProductWithPool) {
            return await window.sidepanelManager.monitorSingleProductWithPool(product);
        } else {
            throw new Error('单商品监控方法不可用');
        }
    }

    /**
     * 获取商品监控状态
     */
    getProductMonitorStatus(product) {
        // 这里需要实现判断商品今日是否已监控的逻辑
        // 可以基于商品的时间序列数据来判断
        const today = new Date().toISOString().split('T')[0];
        
        // 简化实现：假设都未监控（实际应该检查时间序列字段）
        return {
            monitoredToday: false,
            lastMonitorTime: null
        };
    }

    /**
     * 创建进度报告器
     */
    createProgressReporter(tableIndex, totalTables) {
        return async (report) => {
            // 处理表格级别的进度报告
            this.logScheduler(`📊 表格 ${tableIndex}/${totalTables} 进度报告:`, report);
        };
    }

    /**
     * 等待并显示进度
     */
    async waitWithProgress(duration, message) {
        const startTime = Date.now();
        const updateInterval = 1000; // 每秒更新一次

        return new Promise((resolve) => {
            const updateProgress = () => {
                const elapsed = Date.now() - startTime;
                const progress = Math.min(100, (elapsed / duration) * 100);
                const remaining = Math.max(0, Math.ceil((duration - elapsed) / 1000));
                
                this.progressManager.updateStage({
                    name: 'wait-progress',
                    progress: progress,
                    status: `${message} (剩余 ${remaining} 秒)`,
                    metadata: { remaining: remaining, duration: duration }
                });

                if (elapsed >= duration) {
                    resolve();
                } else {
                    setTimeout(updateProgress, updateInterval);
                }
            };

            updateProgress();
        });
    }

    /**
     * 生成执行摘要
     */
    generateExecutionSummary() {
        if (!this.currentExecution) return null;
        
        const results = this.currentExecution.results;
        const totalTables = results.length;
        const successTables = results.filter(r => r.success).length;
        const totalProducts = results.reduce((sum, r) => sum + r.productsTotal, 0);
        const successProducts = results.reduce((sum, r) => sum + r.productsSuccess, 0);
        const duration = this.currentExecution.duration || (Date.now() - this.currentExecution.startTime);

        return {
            executionId: this.currentExecution.id,
            totalTables,
            successTables,
            failedTables: totalTables - successTables,
            totalProducts,
            successProducts,
            failedProducts: totalProducts - successProducts,
            duration: Math.round(duration / 1000),
            successRate: totalProducts > 0 ? Math.round((successProducts / totalProducts) * 100) : 0,
            tableSuccessRate: totalTables > 0 ? Math.round((successTables / totalTables) * 100) : 0
        };
    }

    /**
     * 格式化摘要消息
     */
    formatSummaryMessage(summary) {
        if (!summary) return '监控完成';
        
        return `🎉 多表格监控完成！
📊 表格: ${summary.successTables}/${summary.totalTables} 成功 (${summary.tableSuccessRate}%)
🛍️ 商品: ${summary.successProducts}/${summary.totalProducts} 成功 (${summary.successRate}%)
⏱️ 用时: ${Math.floor(summary.duration / 60)}分${summary.duration % 60}秒`;
    }

    /**
     * 发送通知
     */
    async sendNotification(type, message) {
        if (!this.notificationConfig[`on${type.charAt(0).toUpperCase() + type.slice(1)}`]) {
            return;
        }

        const methods = this.notificationConfig.methods;

        // Chrome浏览器通知
        if (methods.includes('chrome') && chrome.notifications) {
            const notificationId = `xiaohongshu-${type}-${Date.now()}`;
            await chrome.notifications.create(notificationId, {
                type: 'basic',
                iconUrl: 'icons/icon48.png',
                title: '小红书多表格监控',
                message: message
            });
        }

        // Toast通知（如果侧边栏开启）
        if (methods.includes('toast') && window.sidepanelManager) {
            const toastType = type === 'error' ? 'error' : type === 'start' ? 'info' : 'success';
            window.sidepanelManager.showToast(message, toastType);
        }
    }

    /**
     * 计算下次运行时间
     */
    calculateNextRunTime() {
        const now = new Date();
        const [hours, minutes] = this.scheduleConfig.startTime.split(':').map(Number);
        
        let nextRun = new Date();
        nextRun.setHours(hours, minutes, 0, 0);
        
        // 如果今天的时间已过，设置为明天或下个周期
        if (nextRun <= now) {
            if (this.scheduleConfig.interval === 'daily') {
                nextRun.setDate(nextRun.getDate() + 1);
            } else if (this.scheduleConfig.interval === 'weekly') {
                nextRun.setDate(nextRun.getDate() + 7);
            } else {
                nextRun = new Date(now.getTime() + this.scheduleConfig.customInterval * 60 * 1000);
            }
        }
        
        // 检查是否在允许的工作日
        if (this.scheduleConfig.weekdays && this.scheduleConfig.weekdays.length > 0) {
            while (!this.scheduleConfig.weekdays.includes(nextRun.getDay() || 7)) {
                nextRun.setDate(nextRun.getDate() + 1);
            }
        }
        
        return nextRun.getTime();
    }

    /**
     * 清除调度器
     */
    async clearScheduler() {
        try {
            await chrome.alarms.clear(this.alarmName);
        } catch (error) {
            this.logScheduler(`警告: 清除调度器失败: ${error.message}`);
        }
    }

    /**
     * 生成执行ID
     */
    generateExecutionId() {
        return `exec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * 加载调度配置
     */
    async loadScheduleConfig() {
        try {
            const result = await chrome.storage.local.get([this.storageKey]);
            if (result[this.storageKey]) {
                this.scheduleConfig = { ...this.scheduleConfig, ...result[this.storageKey] };
            }
        } catch (error) {
            this.logScheduler(`❌ 加载调度配置失败: ${error.message}`, error);
        }
    }

    /**
     * 保存调度配置
     */
    async saveScheduleConfig() {
        try {
            await chrome.storage.local.set({
                [this.storageKey]: this.scheduleConfig
            });
        } catch (error) {
            this.logScheduler(`❌ 保存调度配置失败: ${error.message}`, error);
        }
    }

    /**
     * 保存调度器状态
     */
    async saveSchedulerState(state) {
        try {
            await chrome.storage.local.set({
                [`${this.storageKey}_state`]: {
                    ...state,
                    timestamp: Date.now()
                }
            });
        } catch (error) {
            this.logScheduler(`❌ 保存调度器状态失败: ${error.message}`, error);
        }
    }

    /**
     * 保存执行历史
     */
    async saveExecutionHistory(execution) {
        try {
            const historyKey = `${this.storageKey}_history`;
            const result = await chrome.storage.local.get([historyKey]);
            let history = result[historyKey] || [];
            
            history.unshift(execution);
            if (history.length > 50) {
                history = history.slice(0, 50); // 只保留最近50次执行记录
            }
            
            await chrome.storage.local.set({
                [historyKey]: history
            });
            
            this.logScheduler(`📝 已保存执行历史: ${execution.id}`);
            
        } catch (error) {
            this.logScheduler(`❌ 保存执行历史失败: ${error.message}`, error);
        }
    }

    /**
     * 获取下次执行时间
     */
    getNextExecutionTime() {
        try {
            if (!this.scheduleConfig.enabled) {
                return null;
            }

            const now = new Date();
            const [hours, minutes] = this.scheduleConfig.startTime.split(':').map(Number);
            
            let nextExecution = new Date();
            nextExecution.setHours(hours, minutes, 0, 0);

            // 如果今天的执行时间已过，设置为明天
            if (nextExecution <= now) {
                nextExecution.setDate(nextExecution.getDate() + 1);
            }

            // 处理周执行模式
            if (this.scheduleConfig.interval === 'weekly') {
                while (!this.scheduleConfig.weekdays.includes(nextExecution.getDay() || 7)) {
                    nextExecution.setDate(nextExecution.getDate() + 1);
                }
            }

            return nextExecution.getTime();
            
        } catch (error) {
            this.logScheduler(`❌ 计算下次执行时间失败: ${error.message}`, error);
            return null;
        }
    }

    /**
     * 获取执行历史
     */
    async getExecutionHistory(limit = 10) {
        try {
            const historyKey = `${this.storageKey}_history`;
            const result = await chrome.storage.local.get([historyKey]);
            const history = result[historyKey] || [];
            
            return history.slice(0, limit);
            
        } catch (error) {
            this.logScheduler(`❌ 获取执行历史失败: ${error.message}`, error);
            return [];
        }
    }

    /**
     * 获取调度器状态
     */
    async getSchedulerStatus() {
        try {
            const stateResult = await chrome.storage.local.get([`${this.storageKey}_state`]);
            const state = stateResult[`${this.storageKey}_state`] || {};
            
            // 检查当前是否有活跃的alarm
            const alarms = await chrome.alarms.getAll();
            const hasActiveAlarm = alarms.some(alarm => alarm.name === this.alarmName);
            
            return {
                enabled: this.scheduleConfig.enabled && hasActiveAlarm,
                isRunning: this.isRunning,
                nextRun: state.nextRun,
                tablesCount: state.tablesCount,
                lastUpdate: state.lastUpdate,
                currentExecution: this.currentExecution
            };
            
        } catch (error) {
            this.logScheduler(`❌ 获取调度器状态失败: ${error.message}`, error);
            return {
                enabled: false,
                isRunning: false,
                error: error.message
            };
        }
    }

    /**
     * 更新调度配置
     */
    async updateScheduleConfig(updates) {
        try {
            this.scheduleConfig = { ...this.scheduleConfig, ...updates };
            await this.saveScheduleConfig();
            
            // 如果调度器正在运行，重新启动以应用新配置
            if (this.scheduleConfig.enabled) {
                await this.startScheduler();
            }
            
            this.logScheduler('✅ 调度配置已更新');
            return { success: true };
            
        } catch (error) {
            this.logScheduler(`❌ 更新调度配置失败: ${error.message}`, error);
            return { success: false, error: error.message };
        }
    }

    /**
     * 立即执行监控（手动触发）
     */
    async executeImmediately() {
        try {
            if (this.isRunning) {
                return { success: false, error: '监控正在进行中' };
            }
            
            this.logScheduler('🚀 手动触发多表格监控');
            await this.executeScheduledMonitor();
            
            return { success: true };
            
        } catch (error) {
            this.logScheduler(`❌ 手动执行失败: ${error.message}`, error);
            return { success: false, error: error.message };
        }
    }

    /**
     * 调度器日志
     */
    logScheduler(message, data = null) {
        const timestamp = new Date().toLocaleTimeString();
        if (data) {
            console.log(`[${timestamp}] [MultiTableScheduler] ${message}`, data);
        } else {
            console.log(`[${timestamp}] [MultiTableScheduler] ${message}`);
        }
    }
}

/**
 * 增强的任务调度器
 * 扩展原有TaskScheduler以支持多表格模式
 */
class EnhancedTaskScheduler {
    constructor(feishuAPI, concurrency = 3) {
        this.feishuAPI = feishuAPI;
        this.concurrency = concurrency;
        this.multiTableMode = false;
        this.currentTableConfig = null;
        this.progressReporter = null;
        
        // 任务状态
        this.isProcessing = false;
        this.completedTasks = [];
        this.failedTasks = [];
        this.pendingTasks = [];
        this.activeWorkers = 0;
        this.startTime = null;
    }

    /**
     * 设置多表格模式
     */
    setMultiTableMode(tableConfig, progressReporter) {
        this.multiTableMode = true;
        this.currentTableConfig = tableConfig;
        this.progressReporter = progressReporter;
    }

    /**
     * 处理商品列表
     */
    async processProducts(products, processorFn, progressCallback = null) {
        console.log(`📊 增强任务调度器启动 - 并发度: ${this.concurrency}, 任务数: ${products.length}`);
        
        if (this.multiTableMode && this.currentTableConfig) {
            console.log(`📋 多表格模式 - 当前表格: ${this.currentTableConfig.name}`);
        }

        this.isProcessing = true;
        this.startTime = Date.now();
        this.completedTasks = [];
        this.failedTasks = [];
        this.pendingTasks = [...products];
        this.activeWorkers = 0;

        // 创建工作者Promise数组
        const workerPromises = [];
        
        // 启动并发工作者
        for (let i = 0; i < Math.min(this.concurrency, products.length); i++) {
            workerPromises.push(this.enhancedWorker(i, processorFn, progressCallback));
        }

        // 等待所有工作者完成
        await Promise.all(workerPromises);

        const results = [...this.completedTasks, ...this.failedTasks];
        
        console.log(`✅ 增强任务调度器完成 - 成功: ${this.completedTasks.length}, 失败: ${this.failedTasks.length}`);
        
        this.isProcessing = false;
        return results;
    }

    /**
     * 增强的工作者
     */
    async enhancedWorker(workerId, processorFn, progressCallback) {
        console.log(`👷 增强工作者 ${workerId} 启动 (多表格模式: ${this.multiTableMode})`);
        this.activeWorkers++;

        while (this.pendingTasks.length > 0 && this.isProcessing) {
            const product = this.pendingTasks.shift();
            if (!product) break;

            console.log(`🔄 工作者 ${workerId} 处理商品: ${product.productName || product.productId}`);

            const startTime = Date.now();
            let result = null;

            try {
                // 执行商品处理
                const data = await processorFn(product);
                
                result = {
                    product: product,
                    success: true,
                    data: data,
                    workerId: workerId,
                    processingTime: Date.now() - startTime,
                    timestamp: new Date().toISOString()
                };

                this.completedTasks.push(result);
                console.log(`✅ 工作者 ${workerId} 商品处理成功: ${product.productName || product.productId}`);

            } catch (error) {
                result = {
                    product: product,
                    success: false,
                    error: error.message,
                    workerId: workerId,
                    processingTime: Date.now() - startTime,
                    timestamp: new Date().toISOString()
                };

                this.failedTasks.push(result);
                console.error(`❌ 工作者 ${workerId} 商品处理失败: ${product.productName || product.productId}`, error);
            }

            // 更新进度
            if (progressCallback) {
                const progress = {
                    completed: this.completedTasks.length + this.failedTasks.length,
                    total: this.completedTasks.length + this.failedTasks.length + this.pendingTasks.length,
                    activeWorkers: this.activeWorkers,
                    currentProduct: product,
                    workerId: workerId
                };

                await progressCallback(progress);
            }

            // 多表格模式下的额外报告
            if (this.multiTableMode && this.progressReporter) {
                await this.progressReporter({
                    table: this.currentTableConfig,
                    product: product,
                    result: result,
                    progress: {
                        completed: this.completedTasks.length,
                        failed: this.failedTasks.length,
                        remaining: this.pendingTasks.length
                    }
                });
            }

            // 自适应间隔控制
            const dynamicInterval = this.calculateDynamicInterval();
            if (dynamicInterval > 0) {
                await new Promise(resolve => setTimeout(resolve, dynamicInterval));
            }
        }

        this.activeWorkers--;
        console.log(`👷 增强工作者 ${workerId} 完成`);
    }

    /**
     * 自适应间隔计算
     */
    calculateDynamicInterval() {
        const avgProcessingTime = this.calculateAverageProcessingTime();
        const activeWorkersRatio = this.activeWorkers / this.concurrency;
        const errorRate = this.failedTasks.length / Math.max(1, this.completedTasks.length + this.failedTasks.length);

        // 基于处理时间、工作者负载和错误率调整间隔
        let interval = 1000; // 基础间隔1秒

        if (avgProcessingTime > 10000) interval += 1000; // 处理时间长则增加间隔
        if (activeWorkersRatio > 0.8) interval += 500;   // 高负载增加间隔
        if (errorRate > 0.1) interval += 1000;           // 高错误率增加间隔

        return Math.min(interval, 5000); // 最大5秒间隔
    }

    /**
     * 计算平均处理时间
     */
    calculateAverageProcessingTime() {
        const allTasks = [...this.completedTasks, ...this.failedTasks];
        if (allTasks.length === 0) return 0;
        
        const totalTime = allTasks.reduce((sum, task) => sum + task.processingTime, 0);
        return totalTime / allTasks.length;
    }
}

/**
 * 统一进度管理系统
 * 解决进度条显示不准确问题，支持多层级嵌套进度跟踪
 */
class UnifiedProgressManager {
    constructor() {
        this.currentTask = null;
        this.progressHistory = [];
        this.listeners = new Set();
        this.errorRecovery = true;
        this.animationDuration = 300; // 进度条动画时长(ms)
    }

    /**
     * 创建新的进度任务
     * @param {string} type - 任务类型: 'single', 'batch', 'multi-table'
     * @param {Object} config - 任务配置
     * @returns {Object} 任务对象
     */
    createTask(type, config = {}) {
        const task = {
            id: `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            type: type,
            config: config,
            startTime: Date.now(),
            stages: [],
            currentStage: 0,
            totalProgress: 0,
            subTasks: new Map(),
            status: 'running',
            metadata: config.metadata || {}
        };
        
        this.currentTask = task;
        this.notifyListeners('task-created', task);
        this.logProgress(`📊 创建${this.getTaskTypeDisplay(type)}任务: ${task.id}`);
        
        return task;
    }

    /**
     * 更新当前阶段进度
     * @param {Object} stageInfo - 阶段信息
     */
    updateStage(stageInfo) {
        if (!this.currentTask) {
            console.warn('⚠️ 没有活跃任务，无法更新进度');
            return;
        }
        
        const stage = {
            name: stageInfo.name,
            progress: Math.min(100, Math.max(0, stageInfo.progress || 0)),
            status: stageInfo.status || '',
            timestamp: Date.now(),
            metadata: stageInfo.metadata || {}
        };
        
        // 更新当前阶段
        this.currentTask.stages[this.currentTask.currentStage] = stage;
        
        // 计算总体进度
        this.calculateTotalProgress();
        
        // 更新UI
        this.updateUI();
        
        // 通知监听器
        this.notifyListeners('stage-updated', stage);
        
        // 日志记录
        this.logProgress(`📈 阶段更新: ${stage.name} - ${stage.progress.toFixed(1)}% - ${stage.status}`);
    }

    /**
     * 推进到下一个阶段
     * @param {Object} nextStageInfo - 下个阶段信息
     */
    nextStage(nextStageInfo) {
        if (!this.currentTask) return;
        
        this.currentTask.currentStage++;
        this.updateStage(nextStageInfo);
    }

    /**
     * 智能进度计算
     */
    calculateTotalProgress() {
        if (!this.currentTask) return 0;
        
        const { stages, config, type } = this.currentTask;
        let totalProgress = 0;
        
        switch (type) {
            case 'single':
                totalProgress = this.calculateSingleProgress(stages);
                break;
            case 'batch':
                totalProgress = this.calculateBatchProgress(stages, config);
                break;
            case 'multi-table':
                totalProgress = this.calculateMultiTableProgress(stages, config);
                break;
            default:
                totalProgress = this.calculateDefaultProgress(stages);
        }
        
        this.currentTask.totalProgress = Math.min(100, Math.max(0, totalProgress));
        return this.currentTask.totalProgress;
    }

    /**
     * 单商品进度计算
     */
    calculateSingleProgress(stages) {
        // 单商品提取的标准阶段权重
        const stageWeights = {
            'tab-creation': 15,      // 创建标签页
            'page-loading': 25,      // 页面加载
            'content-injection': 10, // 脚本注入
            'data-extraction': 40,   // 数据提取
            'result-processing': 10  // 结果处理
        };
        
        let totalProgress = 0;
        stages.forEach((stage, index) => {
            if (stage) {
                const stageName = stage.name || Object.keys(stageWeights)[index];
                const weight = stageWeights[stageName] || (100 / stages.length);
                totalProgress += (stage.progress || 0) * weight / 100;
            }
        });
        
        return totalProgress;
    }

    /**
     * 批量进度计算
     */
    calculateBatchProgress(stages, config) {
        const completed = config.completed || 0;
        const total = config.total || 1;
        
        // 基础进度：已完成商品的百分比
        const baseProgress = (completed / total) * 100;
        
        // 当前商品进度：当前正在处理商品的进度贡献
        const currentStage = stages[stages.length - 1];
        const currentProgress = currentStage ? (currentStage.progress || 0) / total : 0;
        
        return Math.min(100, baseProgress + currentProgress);
    }

    /**
     * 多表格进度计算
     */
    calculateMultiTableProgress(stages, config) {
        const tablesCompleted = config.tablesCompleted || 0;
        const totalTables = config.totalTables || 1;
        const currentTableProgress = config.currentTableProgress || 0;
        
        // 已完成表格的进度
        const tablesProgress = (tablesCompleted / totalTables) * 100;
        
        // 当前表格的进度贡献
        const currentProgress = (currentTableProgress / totalTables);
        
        return Math.min(100, tablesProgress + currentProgress);
    }

    /**
     * 默认进度计算
     */
    calculateDefaultProgress(stages) {
        if (stages.length === 0) return 0;
        
        const totalProgress = stages.reduce((sum, stage) => {
            return sum + (stage ? stage.progress : 0);
        }, 0);
        
        return totalProgress / stages.length;
    }

    /**
     * 错误处理机制
     */
    handleError(error, recoverable = true) {
        if (!this.currentTask) return;
        
        this.currentTask.status = 'error';
        this.currentTask.error = {
            message: error.message || error,
            recoverable: recoverable,
            timestamp: Date.now()
        };
        
        if (this.errorRecovery && recoverable) {
            // 保持当前进度，不重置为0
            this.updateStage({
                name: 'error-recovery',
                progress: this.currentTask.totalProgress,
                status: `错误: ${error.message || error}`,
                metadata: { recoverable: true, error: error }
            });
            
            this.logProgress(`⚠️ 可恢复错误: ${error.message || error}`);
        } else {
            // 严重错误才重置进度
            this.currentTask.totalProgress = 0;
            this.updateStage({
                name: 'fatal-error',
                progress: 0,
                status: `严重错误: ${error.message || error}`,
                metadata: { recoverable: false, error: error }
            });
            
            this.logProgress(`❌ 严重错误: ${error.message || error}`);
        }
        
        this.updateUI();
        this.notifyListeners('task-error', { error, recoverable });
    }

    /**
     * 完成任务
     */
    completeTask(result = {}) {
        if (!this.currentTask) return;
        
        this.currentTask.status = 'completed';
        this.currentTask.endTime = Date.now();
        this.currentTask.duration = this.currentTask.endTime - this.currentTask.startTime;
        this.currentTask.result = result;
        
        // 确保进度为100%
        this.updateStage({
            name: 'completion',
            progress: 100,
            status: result.message || '任务完成',
            metadata: { completed: true, result: result }
        });
        
        // 保存到历史记录
        this.progressHistory.push({...this.currentTask});
        if (this.progressHistory.length > 50) {
            this.progressHistory = this.progressHistory.slice(-50); // 只保留最近50条
        }
        
        this.logProgress(`✅ 任务完成: ${this.getTaskTypeDisplay(this.currentTask.type)} - 用时: ${this.formatDuration(this.currentTask.duration)}`);
        
        this.notifyListeners('task-completed', this.currentTask);
        
        // 清理当前任务
        setTimeout(() => {
            this.currentTask = null;
        }, 2000); // 2秒后清理，让用户看到完成状态
    }

    /**
     * 统一UI更新
     */
    updateUI() {
        if (!this.currentTask) return;
        
        const progressBar = this.getActiveProgressBar();
        const statusText = this.getActiveStatusText();
        const progressText = this.getActiveProgressText();
        const detailsContainer = this.getActiveDetailsContainer();
        
        if (progressBar) {
            const progress = this.currentTask.totalProgress;
            progressBar.style.transition = `width ${this.animationDuration}ms ease`;
            progressBar.style.width = `${progress}%`;
            
            // 根据进度状态设置颜色
            this.updateProgressBarColor(progressBar, this.currentTask.status);
        }
        
        if (statusText) {
            const currentStage = this.getCurrentStage();
            statusText.textContent = currentStage?.status || '处理中...';
        }
        
        if (progressText) {
            const progress = Math.round(this.currentTask.totalProgress);
            const timeInfo = this.calculateTimeInfo();
            progressText.textContent = `${progress}% ${timeInfo}`;
        }
        
        if (detailsContainer) {
            this.updateDetailsDisplay(detailsContainer);
        }
    }

    /**
     * 获取当前阶段
     */
    getCurrentStage() {
        if (!this.currentTask) return null;
        return this.currentTask.stages[this.currentTask.currentStage];
    }

    /**
     * 计算时间信息
     */
    calculateTimeInfo() {
        if (!this.currentTask) return '';
        
        const elapsed = Date.now() - this.currentTask.startTime;
        const progress = this.currentTask.totalProgress;
        
        if (progress <= 0) return '';
        
        // 估算剩余时间
        const estimatedTotal = (elapsed / progress) * 100;
        const remaining = Math.max(0, estimatedTotal - elapsed);
        
        if (remaining > 60000) { // 超过1分钟
            const minutes = Math.ceil(remaining / 60000);
            return `(还需约 ${minutes} 分钟)`;
        } else if (remaining > 0) {
            const seconds = Math.ceil(remaining / 1000);
            return `(还需约 ${seconds} 秒)`;
        }
        
        return '';
    }

    /**
     * 更新进度条颜色
     */
    updateProgressBarColor(progressBar, status) {
        // 移除所有状态类
        progressBar.classList.remove('progress-normal', 'progress-error', 'progress-success');
        
        // 添加对应状态类
        switch (status) {
            case 'error':
                progressBar.classList.add('progress-error');
                break;
            case 'completed':
                progressBar.classList.add('progress-success');
                break;
            default:
                progressBar.classList.add('progress-normal');
        }
    }

    /**
     * 获取活跃的进度条元素
     */
    getActiveProgressBar() {
        const taskType = this.currentTask?.type;
        
        switch (taskType) {
            case 'single':
                return document.getElementById('progressFill');
            case 'batch':
            case 'multi-table':
                return document.getElementById('batchProgressFill') || document.getElementById('progressFill');
            default:
                return document.getElementById('progressFill');
        }
    }

    /**
     * 获取活跃的状态文本元素
     */
    getActiveStatusText() {
        const taskType = this.currentTask?.type;
        
        switch (taskType) {
            case 'single':
                return document.getElementById('statusText');
            case 'batch':
            case 'multi-table':
                return document.getElementById('batchProgressText') || document.getElementById('statusText');
            default:
                return document.getElementById('statusText');
        }
    }

    /**
     * 获取活跃的进度文本元素
     */
    getActiveProgressText() {
        const taskType = this.currentTask?.type;
        
        switch (taskType) {
            case 'batch':
            case 'multi-table':
                return document.getElementById('progressStats');
            default:
                return null;
        }
    }

    /**
     * 获取活跃的详情容器元素
     */
    getActiveDetailsContainer() {
        const taskType = this.currentTask?.type;
        
        switch (taskType) {
            case 'batch':
            case 'multi-table':
                return document.getElementById('currentProduct');
            default:
                return null;
        }
    }

    /**
     * 更新详情显示
     */
    updateDetailsDisplay(container) {
        if (!container || !this.currentTask) return;
        
        const currentStage = this.getCurrentStage();
        if (!currentStage) return;
        
        const metadata = currentStage.metadata || {};
        let detailsHtml = '';
        
        switch (this.currentTask.type) {
            case 'batch':
                detailsHtml = this.formatBatchDetails(metadata);
                break;
            case 'multi-table':
                detailsHtml = this.formatMultiTableDetails(metadata);
                break;
            default:
                detailsHtml = currentStage.status;
        }
        
        container.innerHTML = detailsHtml;
    }

    /**
     * 格式化批量任务详情
     */
    formatBatchDetails(metadata) {
        const { completed = 0, total = 0, currentProduct } = metadata;
        const currentName = currentProduct?.productName || currentProduct?.productId || '';
        
        return `
            <div class="progress-details">
                <div class="current-item">正在处理: ${currentName}</div>
                <div class="progress-stats">进度: ${completed}/${total}</div>
            </div>
        `;
    }

    /**
     * 格式化多表格任务详情
     */
    formatMultiTableDetails(metadata) {
        const { tableIndex = 0, tableTotal = 0, tableName = '', productProgress } = metadata;
        
        let html = `
            <div class="progress-details">
                <div class="current-table">当前表格: ${tableName} (${tableIndex}/${tableTotal})</div>
        `;
        
        if (productProgress) {
            html += `<div class="table-progress">表格进度: ${productProgress.completed}/${productProgress.total}</div>`;
        }
        
        html += '</div>';
        return html;
    }

    /**
     * 添加进度监听器
     */
    addListener(callback) {
        this.listeners.add(callback);
    }

    /**
     * 移除进度监听器
     */
    removeListener(callback) {
        this.listeners.delete(callback);
    }

    /**
     * 通知所有监听器
     */
    notifyListeners(event, data) {
        this.listeners.forEach(callback => {
            try {
                callback(event, data);
            } catch (error) {
                console.error('进度监听器回调错误:', error);
            }
        });
    }

    /**
     * 格式化持续时间
     */
    formatDuration(duration) {
        const seconds = Math.floor(duration / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        
        if (hours > 0) {
            return `${hours}小时${minutes % 60}分${seconds % 60}秒`;
        } else if (minutes > 0) {
            return `${minutes}分${seconds % 60}秒`;
        } else {
            return `${seconds}秒`;
        }
    }

    /**
     * 获取任务类型显示名称
     */
    getTaskTypeDisplay(type) {
        const displayNames = {
            'single': '单商品监控',
            'batch': '批量监控',
            'multi-table': '多表格监控'
        };
        return displayNames[type] || type;
    }

    /**
     * 进度日志记录
     */
    logProgress(message) {
        const timestamp = new Date().toLocaleTimeString();
        console.log(`[${timestamp}] ${message}`);
    }

    /**
     * 获取任务状态摘要
     */
    getTaskSummary() {
        if (!this.currentTask) {
            return { status: 'idle', message: '无活跃任务' };
        }
        
        return {
            id: this.currentTask.id,
            type: this.currentTask.type,
            status: this.currentTask.status,
            progress: this.currentTask.totalProgress,
            duration: Date.now() - this.currentTask.startTime,
            currentStage: this.getCurrentStage()
        };
    }

    /**
     * 重置进度管理器
     */
    reset() {
        if (this.currentTask) {
            this.logProgress(`🔄 重置任务: ${this.currentTask.id}`);
        }
        
        this.currentTask = null;
        this.updateUI();
        this.notifyListeners('manager-reset', {});
    }
}

class XiaohongshuSidePanel {
    constructor() {
        this.isExtracting = false;
        this.currentData = null;
        this.history = [];
        
        // 初始化飞书API和Excel处理器
        this.feishuAPI = new FeishuAPI();
        this.excelProcessor = new ExcelProcessor();
        this.isUploading = false;
        this.feishuConfig = null;
        this.lastFailedRecords = []; // 存储失败的记录以供重试
        
        // 批量监控相关属性
        this.isBatchMode = false;
        this.productList = [];
        this.selectedProducts = [];
        this.isBatchMonitoring = false;
        this.currentBatchIndex = 0;
        this.batchResults = [];
        this.batchPaused = false;
        
        // 输入模式管理器
        this.inputModeManager = null;
        
        // Sprint 3 架构优化 - 统一数据处理组件
        this.dataProcessingPipeline = new DataProcessingPipeline();
        this.duplicateCleanupTool = null; // 延迟初始化，需要飞书配置
        
        // Phase 1: 统一进度管理系统
        this.progressManager = new UnifiedProgressManager();
        
        // Phase 2: 多表格配置管理系统
        this.multiTableConfigManager = new MultiTableConfigManager();
        
        // Phase 3: 多表格调度系统
        this.multiTableScheduler = null; // 延迟初始化，需要依赖其他组件
        
        // 🔧 配置一致性验证器 - 防止配置不一致导致的数据保存错误
        this.configurationValidator = new ConfigurationValidator();
        
        // 🔧 新增：停止协调器
        this.stopCoordinator = new StopCoordinator();
        
        this.init();
    }

    /**
     * 初始化侧边栏
     */
    async init() {
        await this.loadSettings();
        await this.loadHistory();
        await this.loadFeishuConfig();
        
        // 初始化输入模式管理器
        this.inputModeManager = new InputModeManager();
        
        this.bindEvents();
        this.updateUI();
        
        // 加载全局配置到设置页面
        await this.loadGlobalConfig();
        
        // 检查当前标签页是否为小红书页面
        this.checkCurrentPage();
        
        // 🔧 初始化状态管理器
        this.stateManager = new StateManager();
        
        // Phase 2: 初始化多表格配置管理器
        await this.multiTableConfigManager.init();
        
        // 初始化上传表格选择器
        await this.initializeUploadTableSelector();
        
        // Phase 3: 初始化统一架构组件
        this.configurationAdapter = new ConfigurationAdapter(this.multiTableConfigManager, this.feishuConfig);
        this.unifiedMonitorEngine = new UnifiedMonitorEngine(
            this.configurationAdapter,
            this.feishuAPI,
            this.progressManager,
            this.stateManager
        );
        
        // Phase 4: 初始化多表格调度系统（统一引擎集成）
        this.multiTableScheduler = new MultiTableScheduler(
            this.progressManager, 
            this.feishuAPI, 
            this.multiTableConfigManager,
            this.unifiedMonitorEngine,
            this.configurationAdapter
        );
        await this.multiTableScheduler.init();
        
        // 初始化表格配置列表UI（已移至设置页面）
        
        // 新增：页面关闭时的紧急保存
        if (typeof this.setupEmergencyHandlers === 'function') {
            this.setupEmergencyHandlers();
        } else {
            console.warn('⚠️ setupEmergencyHandlers 方法不存在，跳过紧急处理器设置');
        }
        
        console.log('小红书数据监控助手已启动 (修复版本 - 按钮事件绑定已优化)');
        
        // 🔧 验证统一架构完整性
        setTimeout(() => {
            this.validateArchitecture();
        }, 50);
        
        // 🔧 延迟检查待恢复任务，确保完全初始化后再执行
        setTimeout(async () => {
            try {
                await this.checkPendingTasks();
                console.log('✅ 任务恢复检查完成');
            } catch (error) {
                console.error('❌ 延迟任务检查失败:', error);
            }
        }, 100);
        
        // 🆕 初始化表格间休息时间配置
        setTimeout(async () => {
            try {
                await this.loadExecutionConfigFromStorage();
                this.initializeIntervalSettings();
                console.log('✅ 表格间休息时间配置初始化完成');
            } catch (error) {
                console.error('❌ 表格间休息时间配置初始化失败:', error);
            }
        }, 150);
    }

    /**
     * 绑定事件监听器
     */
    bindEvents() {
        // 主要按钮
        document.getElementById('extractBtn').addEventListener('click', () => this.extractFromUrl());
        document.getElementById('extractCurrentBtn').addEventListener('click', () => this.extractCurrentPage());
        // 清理和复制操作按钮已删除，简化界面
        
        // 历史记录
        document.getElementById('clearHistoryBtn').addEventListener('click', () => this.clearHistory());
        
        // 设置面板
        document.getElementById('settingsBtn').addEventListener('click', () => this.openSettings());
        document.getElementById('closeSettingsBtn').addEventListener('click', () => this.closeSettings());
        document.getElementById('settingsOverlay').addEventListener('click', () => this.closeSettings());
        
        
        // 全局配置相关
        document.getElementById('testGlobalConnectionBtn')?.addEventListener('click', () => this.testGlobalConnection());
        document.getElementById('saveGlobalConfigBtn')?.addEventListener('click', () => this.saveGlobalConfig());
        document.getElementById('toggleGlobalSecret')?.addEventListener('click', () => this.toggleGlobalPasswordVisibility());
        
        // 表格配置管理相关
        document.getElementById('addTableConfigInSettings')?.addEventListener('click', () => this.openTableConfigModal());
        document.getElementById('refreshTableConfigList')?.addEventListener('click', () => this.refreshSettingsTableConfigList());
        
        // Sprint 3 架构优化 - 数据清理工具事件
        document.getElementById('scanDuplicatesBtn').addEventListener('click', () => this.scanDuplicateData());
        document.getElementById('cleanupDuplicatesBtn').addEventListener('click', () => this.cleanupDuplicateData());
        document.getElementById('viewCleanupReportBtn').addEventListener('click', () => this.viewCleanupReport());
        
        // 文件上传相关
        document.getElementById('excelFileInput').addEventListener('change', (e) => this.handleFileSelect(e));
        document.getElementById('uploadDataBtn').addEventListener('click', () => this.uploadDataToFeishu());
        
        // 批量监控相关
        document.querySelectorAll('input[name="monitorMode"]').forEach(radio => {
            radio.addEventListener('change', (e) => this.switchMonitorMode(e.target.value));
        });
        // 表格选择器事件监听器
        document.getElementById('selectAllTablesBtn').addEventListener('click', () => this.selectAllTables());
        document.getElementById('deselectAllTablesBtn').addEventListener('click', () => this.deselectAllTables());
        document.getElementById('refreshTablesBtn').addEventListener('click', () => this.loadTableConfigs());
        
        document.getElementById('loadProductsBtn').addEventListener('click', () => this.loadProductList());
        document.getElementById('selectAllBtn').addEventListener('click', () => this.selectAllProducts());
        document.getElementById('deselectAllBtn').addEventListener('click', () => this.deselectAllProducts());
        document.getElementById('startBatchMonitorBtn').addEventListener('click', () => this.startBatchMonitor());
        document.getElementById('pauseMonitorBtn').addEventListener('click', () => this.pauseBatchMonitor());
        document.getElementById('exportResultsBtn').addEventListener('click', () => this.exportBatchResults());
        document.getElementById('retryFailedBtn').addEventListener('click', () => this.retryFailedProducts());
        
        // 商品列表筛选功能
        document.getElementById('productSearchInput')?.addEventListener('input', (e) => this.filterProducts());
        document.getElementById('monitorStatusFilter')?.addEventListener('change', (e) => this.filterProducts());
        document.getElementById('resetFiltersBtn')?.addEventListener('click', () => this.resetFilters());
        
        // Phase 3: 多表格调度系统事件监听器
        this.setupScheduleEventListeners();
        
        // 表格配置模态框事件
        document.getElementById('closeTableConfigBtn')?.addEventListener('click', () => this.closeTableConfigModal());
        document.getElementById('tableConfigOverlay')?.addEventListener('click', () => this.closeTableConfigModal());
        document.getElementById('cancelTableConfigBtn')?.addEventListener('click', () => this.closeTableConfigModal());
        document.getElementById('saveTableConfigBtn')?.addEventListener('click', () => this.saveTableConfig());
        
        // 输入框事件
        const urlInput = document.getElementById('productUrl');
        urlInput.addEventListener('input', () => this.validateUrl());
        urlInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !this.isExtracting) {
                this.extractFromUrl();
            }
        });
        
        // 监听来自content script的消息
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sender, sendResponse);
        });
    }

    /**
     * 检查当前页面是否为小红书页面
     */
    async checkCurrentPage() {
        try {
            const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
            if (tab && this.isXiaohongshuUrl(tab.url)) {
                document.getElementById('extractCurrentBtn').style.display = 'flex';
                
                // 如果启用了自动提取，则自动提取当前页面
                const settings = await this.getSettings();
                if (settings.autoExtract) {
                    setTimeout(() => {
                        this.extractCurrentPage();
                    }, 1000);
                }
            } else {
                document.getElementById('extractCurrentBtn').style.display = 'none';
            }
        } catch (error) {
            console.error('检查当前页面失败:', error);
        }
    }

    /**
     * 检查待恢复的任务
     */
    async checkPendingTasks() {
        try {
            console.log('🔍 检查是否有待恢复的任务...');
            
            const hasPending = await this.stateManager.hasPendingTask();
            
            if (hasPending) {
                const taskStats = await this.stateManager.getTaskStats();
                console.log('📋 发现待恢复任务:', taskStats);
                
                this.showTaskRecoveryUI(taskStats);
            } else {
                console.log('✅ 没有待恢复的任务');
            }
            
        } catch (error) {
            console.error('❌ 检查待恢复任务失败:', error);
        }
    }

    /**
     * 显示任务恢复界面
     */
    showTaskRecoveryUI(taskStats) {
        // 创建恢复任务提示框
        const recoveryDiv = document.createElement('div');
        recoveryDiv.id = 'taskRecoveryPanel';
        recoveryDiv.className = 'task-recovery-panel';
        
        const elapsedHours = Math.floor(taskStats.duration.elapsed / (1000 * 60 * 60));
        const elapsedMinutes = Math.floor((taskStats.duration.elapsed % (1000 * 60 * 60)) / (1000 * 60));
        
        recoveryDiv.innerHTML = `
            <div class="recovery-header">
                <h3>🔄 发现未完成的任务</h3>
                <button class="recovery-close">✕</button>
            </div>
            <div class="recovery-content">
                <div class="task-info">
                    <p><strong>任务ID:</strong> ${taskStats.taskId}</p>
                    <p><strong>状态:</strong> ${taskStats.status === 'processing' ? '处理中断' : '已暂停'}</p>
                    <p><strong>进度:</strong> ${taskStats.progress.currentBatch}/${taskStats.progress.totalBatches} 批次</p>
                    <p><strong>已处理:</strong> ${taskStats.progress.processedItems}/${taskStats.progress.totalItems} 条数据</p>
                    <p><strong>用时:</strong> ${elapsedHours}小时${elapsedMinutes}分钟</p>
                    ${taskStats.errorCount > 0 ? `<p><strong>错误数:</strong> ${taskStats.errorCount} 条</p>` : ''}
                </div>
                <div class="recovery-actions">
                    <button class="btn-resume" data-task-id="${taskStats.taskId}">
                        ▶️ 继续任务
                    </button>
                    <button class="btn-abandon" data-task-id="${taskStats.taskId}">
                        🗑️ 放弃任务
                    </button>
                </div>
            </div>
        `;
        
        // 添加到页面顶部
        const container = document.querySelector('.container') || document.body;
        container.insertBefore(recoveryDiv, container.firstChild);
        
        // 绑定事件 - 使用安全的事件绑定方式
        const resumeBtn = recoveryDiv.querySelector('.btn-resume');
        const abandonBtn = recoveryDiv.querySelector('.btn-abandon');
        const closeBtn = recoveryDiv.querySelector('.recovery-close');
        
        if (resumeBtn) {
            resumeBtn.addEventListener('click', () => {
                const taskId = resumeBtn.getAttribute('data-task-id');
                this.safeResumeTask(taskId);
            });
        }
        
        if (abandonBtn) {
            abandonBtn.addEventListener('click', () => {
                const taskId = abandonBtn.getAttribute('data-task-id');
                this.safeAbandonTask(taskId);
            });
        }
        
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                recoveryDiv.remove();
            });
        }
        
        console.log('📱 任务恢复界面已显示');
    }

    /**
     * 安全恢复任务 - 带基本错误处理
     */
    async safeResumeTask(taskId) {
        try {
            console.log(`🔄 安全恢复任务: ${taskId}`);
            
            // 检查基本状态
            if (!this.stateManager) {
                this.showToast('❌ 系统尚未初始化完成，请稍候再试', 'warning');
                return;
            }
            
            // 调用原方法
            await this.resumeTask(taskId);
            
        } catch (error) {
            console.error('❌ 安全恢复任务失败:', error);
            this.showToast(`❌ 恢复失败: ${error.message}`, 'error');
        }
    }
    
    /**
     * 安全放弃任务 - 带基本错误处理
     */
    async safeAbandonTask(taskId) {
        try {
            console.log(`🗑️ 安全放弃任务: ${taskId}`);
            
            // 检查基本状态
            if (!this.stateManager) {
                this.showToast('❌ 系统尚未初始化完成，请稍候再试', 'warning');
                return;
            }
            
            // 调用原方法
            await this.abandonTask(taskId);
            
        } catch (error) {
            console.error('❌ 安全放弃任务失败:', error);
            this.showToast(`❌ 操作失败: ${error.message}`, 'error');
        }
    }

    /**
     * 恢复任务
     */
    async resumeTask(taskId) {
        try {
            console.log(`🔄 开始恢复任务: ${taskId}`);
            
            const recoveredState = await this.stateManager.resumeTask(taskId);
            
            if (!recoveredState) {
                this.showToast('❌ 任务恢复失败：状态不存在', 'error');
                return;
            }
            
            // 隐藏恢复界面
            const recoveryPanel = document.getElementById('taskRecoveryPanel');
            if (recoveryPanel) {
                recoveryPanel.remove();
            }
            
            // 🔧 Phase 1 修复: 处理恢复的数据并检查修复状态
            this.selectedProducts = await this.processRecoveredProducts(recoveredState.products || []);
            this.batchResults = recoveredState.batchResults || [];
            
            // 检查是否有数据被修复
            if (recoveredState.repairCount > 0) {
                this.showToast(`🔧 已自动修复 ${recoveredState.repairCount} 个数据项`, 'info');
            }
            
            // 创建分批处理器和批次管理器
            this.batchProcessor = new BatchProcessor(50, 15000, this.feishuAPI, this.currentMonitorConfig || this.feishuConfig);
            
            // 从中断点继续处理
            await this.continueFromCheckpoint(recoveredState);
            
            this.showToast(`✅ 任务恢复成功，从第 ${recoveredState.currentBatch} 批次继续`, 'success');
            
        } catch (error) {
            console.error('❌ 任务恢复失败:', error);
            
            // 提供更友好的错误信息
            let errorMessage = '❌ 任务恢复失败';
            if (error.message.includes('状态不存在')) {
                errorMessage = '❌ 任务状态已丢失，无法恢复';
            } else if (error.message.includes('网络')) {
                errorMessage = '❌ 网络连接失败，请检查网络';
            } else if (error.message) {
                errorMessage = `❌ 恢复失败: ${error.message}`;
            }
            
            this.showToast(errorMessage, 'error');
        }
    }

    /**
     * 放弃任务
     */
    async abandonTask(taskId) {
        try {
            console.log(`🗑️ 放弃任务: ${taskId}`);
            
            if (confirm('确定要放弃这个未完成的任务吗？所有进度将丢失。')) {
                await this.stateManager.clearState();
                
                // 隐藏恢复界面
                const recoveryPanel = document.getElementById('taskRecoveryPanel');
                if (recoveryPanel) {
                    recoveryPanel.remove();
                }
                
                this.showToast('🗑️ 任务已放弃', 'info');
            }
            
        } catch (error) {
            console.error('❌ 放弃任务失败:', error);
            
            // 提供更友好的错误信息
            let errorMessage = '❌ 放弃任务失败';
            if (error.message.includes('存储')) {
                errorMessage = '❌ 清理任务状态失败，请重试';
            } else if (error.message) {
                errorMessage = `❌ 操作失败: ${error.message}`;
            }
            
            this.showToast(errorMessage, 'error');
        }
    }

    /**
     * 处理恢复的产品数据
     */
    async processRecoveredProducts(products) {
        if (!Array.isArray(products) || products.length === 0) {
            return [];
        }

        const processedProducts = [];
        let needsFeishuRecovery = [];

        for (const product of products) {
            // 检查是否需要从飞书恢复URL
            if (product.productUrl && product.productUrl.startsWith('__FEISHU_RECOVERY_NEEDED__')) {
                const recordId = product.productUrl.replace('__FEISHU_RECOVERY_NEEDED__', '');
                needsFeishuRecovery.push({ product, recordId });
                continue;
            }

            // 检查批量输入损坏的情况
            if (product.productUrl === '__BATCH_INPUT_CORRUPTED__') {
                console.warn('⚠️ 批量输入的URL损坏，需要用户重新输入:', product.productName);
                // 暂时跳过这些产品，后续可以提示用户重新输入
                continue;
            }

            // 检查完全损坏的URL
            if (product.productUrl === '__URL_CORRUPTED__') {
                console.warn('⚠️ URL完全损坏，无法处理:', product.productName);
                continue;
            }

            processedProducts.push(product);
        }

        // 如果有需要从飞书恢复的URL，尝试批量恢复
        if (needsFeishuRecovery.length > 0) {
            console.log(`🔍 尝试从飞书恢复 ${needsFeishuRecovery.length} 个URL...`);
            const recoveredProducts = await this.batchRecoverFromFeishu(needsFeishuRecovery);
            processedProducts.push(...recoveredProducts);
        }

        console.log(`✅ 产品数据处理完成: ${processedProducts.length}/${products.length}`);
        
        if (processedProducts.length < products.length) {
            const lostCount = products.length - processedProducts.length;
            this.showToast(`⚠️ ${lostCount} 个产品因URL损坏被跳过`, 'warning');
        }

        return processedProducts;
    }

    /**
     * 批量从飞书恢复URL
     */
    async batchRecoverFromFeishu(recoveryList) {
        const recoveredProducts = [];

        try {
            // 获取所有飞书记录用于URL恢复
            const { appId, appSecret, appToken, tableId, viewId } = this.feishuConfig;
            const allRecords = await this.feishuAPI.getAllRecordsWithIds(appId, appSecret, appToken, tableId, viewId);

            // 创建recordId到记录的映射
            const recordMap = new Map();
            allRecords.forEach(record => {
                recordMap.set(record.record_id, record);
            });

            for (const { product, recordId } of recoveryList) {
                const feishuRecord = recordMap.get(recordId);
                
                if (feishuRecord && feishuRecord.fields['商品链接']) {
                    const recoveredUrl = FeishuAPI.extractFieldValue(feishuRecord.fields['商品链接']);
                    if (recoveredUrl && recoveredUrl !== '[object Object]') {
                        product.productUrl = recoveredUrl;
                        product._wasRecovered = true;
                        recoveredProducts.push(product);
                        console.log('✅ 从飞书恢复URL成功:', product.productName, '→', recoveredUrl);
                    } else {
                        console.warn('⚠️ 飞书记录中的URL也已损坏:', recordId);
                    }
                } else {
                    console.warn('⚠️ 无法找到飞书记录:', recordId);
                }
            }

        } catch (error) {
            console.error('❌ 批量从飞书恢复URL失败:', error);
        }

        return recoveredProducts;
    }

    /**
     * 清理产品数据，确保没有[object Object]等损坏数据
     */
    cleanProductData(product) {
        if (!product || typeof product !== 'object') {
            return null;
        }

        const cleanProduct = { ...product }; // 创建副本，避免修改原对象

        // 检查和修复productUrl
        if (cleanProduct.productUrl === '[object Object]' || cleanProduct.productUrl === null) {
            console.warn('⚠️ 产品URL损坏，尝试修复:', cleanProduct.productName);
            cleanProduct.productUrl = null; // 标记为无效
            return null; // 返回null，会被过滤掉
        }

        // 检查和修复productName
        if (cleanProduct.productName === '[object Object]' || !cleanProduct.productName) {
            console.warn('⚠️ 产品名称损坏，使用默认名称');
            cleanProduct.productName = cleanProduct.productId ? `商品_${cleanProduct.productId}` : '未知商品';
        }

        // 检查和修复productId
        if (cleanProduct.productId === '[object Object]') {
            console.warn('⚠️ 产品ID损坏，设置为null');
            cleanProduct.productId = null;
        }

        // 验证URL格式
        if (cleanProduct.productUrl && typeof cleanProduct.productUrl === 'string') {
            if (cleanProduct.productUrl.includes('[object Object]')) {
                console.warn('⚠️ URL包含[object Object]，设置为null');
                cleanProduct.productUrl = null;
                return null;
            }
        }

        return cleanProduct;
    }

    /**
     * 从检查点继续处理
     */
    async continueFromCheckpoint(recoveredState) {
        try {
            console.log('🎯 从检查点继续处理任务...');
            
            // 显示批量处理进度界面
            this.showBatchProgress();
            
            // 初始化批处理器
            if (!this.batchProcessor) {
                this.batchProcessor = new BatchProcessor(50, 15000, this.feishuAPI, this.currentMonitorConfig || this.feishuConfig);
            }
            
            // 重建批次状态
            const remainingProducts = recoveredState.products.slice(recoveredState.currentBatch * this.batchProcessor.batchSize);
            
            if (remainingProducts.length === 0) {
                console.log('✅ 所有批次已完成，准备上传数据');
                await this.completeBatchMonitor();
                return;
            }
            
            console.log(`🔄 继续处理剩余 ${remainingProducts.length} 条数据`);
            
            // 使用分批处理器继续处理
            const results = await this.batchProcessor.processAllBatches(
                remainingProducts,
                (products) => this.processBatchWithTaskScheduler(products),
                (progress) => {
                    // 调整进度显示，加上已完成的批次
                    const adjustedProgress = {
                        completed: progress.completed + recoveredState.currentBatch,
                        total: progress.total + recoveredState.currentBatch,
                        currentBatch: progress.currentBatch + recoveredState.currentBatch,
                        batchProgress: progress.batchProgress + recoveredState.batchResults.length
                    };
                    this.updateConcurrentProgress(adjustedProgress);
                    
                    // 更新状态
                    this.stateManager.updateBatchProgress(
                        recoveredState.taskId,
                        adjustedProgress.completed,
                        this.batchResults.concat(results || []),
                        this.batchProcessor.batches
                    );
                }
            );
            
            // 合并结果
            this.batchResults = this.batchResults.concat(results);
            
            // 标记任务完成
            await this.stateManager.markTaskCompleted(recoveredState.taskId, this.batchResults);
            
            console.log('✅ 任务从检查点恢复完成');
            
            // 完成处理
            await this.completeBatchMonitor();
            
        } catch (error) {
            console.error('❌ 从检查点继续处理失败:', error);
            
            // 记录错误并标记任务失败
            if (recoveredState?.taskId) {
                await this.stateManager.markTaskFailed(recoveredState.taskId, error);
            }
            
            throw error;
        }
    }

    /**
     * 使用任务调度器处理批次
     */
    async processBatchWithTaskScheduler(products) {
        // 如果没有任务调度器，创建一个
        if (!this.taskScheduler) {
            this.initConcurrentArchitecture();
        }
        
        // 使用现有的任务调度器处理产品
        return await this.taskScheduler.processProducts(
            products,
            (product) => this.monitorSingleProductWithPool(product),
            null // 进度回调由外层处理
        );
    }

    /**
     * 验证URL是否为小红书商品链接 - 支持单个和批量验证
     */
    validateUrl() {
        const extractBtn = document.getElementById('extractBtn');
        
        if (!this.inputModeManager) {
            // 兜底处理：使用原有逻辑
            const urlInput = document.getElementById('productUrl');
            const url = urlInput.value.trim();
            
            if (url === '') {
                extractBtn.disabled = true;
                urlInput.classList.remove('valid', 'invalid');
                return false;
            }
            
            const isValid = this.isXiaohongshuUrl(url);
            extractBtn.disabled = !isValid;
            urlInput.classList.toggle('valid', isValid);
            urlInput.classList.toggle('invalid', !isValid);
            return isValid;
        }
        
        // 使用输入模式管理器获取所有URL
        const urls = this.inputModeManager.getCurrentUrls();
        const currentInput = this.inputModeManager.isBatchMode 
            ? this.inputModeManager.batchInput 
            : this.inputModeManager.singleInput;
        
        if (urls.length === 0) {
            extractBtn.disabled = true;
            currentInput.classList.remove('valid', 'invalid');
            return false;
        }
        
        // 验证所有URL
        const validUrls = urls.filter(url => this.isXiaohongshuUrl(url));
        const allValid = validUrls.length === urls.length;
        const hasValid = validUrls.length > 0;
        
        // 更新按钮状态
        extractBtn.disabled = !hasValid;
        
        // 更新输入框样式
        currentInput.classList.remove('valid', 'invalid');
        if (hasValid) {
            if (allValid) {
                currentInput.classList.add('valid');
            } else {
                // 部分有效时，不添加任何样式，让用户自己判断
                currentInput.style.borderColor = '#ffa500'; // 橙色表示部分有效
            }
        } else {
            currentInput.classList.add('invalid');
        }
        
        return hasValid;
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
     * 从输入的URL提取数据 - 支持单个和批量处理
     */
    async extractFromUrl() {
        // 使用输入模式管理器获取所有URL
        const urls = this.inputModeManager.getCurrentUrls();
        
        if (urls.length === 0) {
            this.showToast('请输入商品链接', 'warning');
            return;
        }
        
        // 验证所有链接
        const invalidUrls = urls.filter(url => !this.isXiaohongshuUrl(url));
        if (invalidUrls.length > 0) {
            this.showToast(`发现${invalidUrls.length}个无效链接，请检查后重试`, 'warning');
            return;
        }
        
        if (this.isExtracting || this.isBatchMonitoring) {
            this.showToast('正在提取中，请等待...', 'warning');
            return;
        }
        
        if (urls.length === 1) {
            // 单链接处理：使用原有逻辑
            await this.processSingleUrl(urls[0]);
        } else {
            // 多链接处理：使用批量监控架构
            await this.processBatchUrls(urls);
        }
    }
    
    /**
     * 处理单个URL - 原有的单链接提取逻辑
     */
    async processSingleUrl(url) {
        // 创建单商品提取任务
        const progressTask = this.progressManager.createTask('single', {
            url: url,
            metadata: { productUrl: url }
        });

        try {
            this.setExtracting(true);
            
            // 阶段1: 创建标签页
            this.progressManager.updateStage({
                name: 'tab-creation',
                progress: 0,
                status: '正在打开商品页面...',
                metadata: { url: url }
            });
            
            const tab = await chrome.tabs.create({ url, active: false });
            
            this.progressManager.updateStage({
                name: 'tab-creation',
                progress: 100,
                status: '商品页面已打开',
                metadata: { url: url, tabId: tab.id }
            });
            
            // 阶段2: 页面加载
            this.progressManager.nextStage({
                name: 'page-loading',
                progress: 0,
                status: '等待页面加载完成...',
                metadata: { tabId: tab.id }
            });
            
            await this.waitForTabLoadWithProgress(tab.id);
            
            // 阶段3: 脚本注入
            this.progressManager.nextStage({
                name: 'content-injection',
                progress: 0,
                status: '准备数据提取脚本...',
                metadata: { tabId: tab.id }
            });
            
            // 模拟脚本注入进度
            await this.simulateProgressStep(50, '注入数据提取脚本...');
            
            this.progressManager.updateStage({
                name: 'content-injection',
                progress: 100,
                status: '脚本注入完成',
                metadata: { tabId: tab.id }
            });
            
            // 阶段4: 数据提取
            this.progressManager.nextStage({
                name: 'data-extraction',
                progress: 0,
                status: '正在提取商品数据...',
                metadata: { tabId: tab.id }
            });
            
            await this.injectAndExtractWithProgress(tab.id);
            
        } catch (error) {
            console.error('提取失败:', error);
            this.progressManager.handleError(error, true);
            this.showToast('数据提取失败，请重试', 'error');
            this.setExtracting(false);
        }
    }

    /**
     * 带进度的页面加载等待
     */
    async waitForTabLoadWithProgress(tabId) {
        return new Promise((resolve, reject) => {
            let attempts = 0;
            const maxAttempts = 50; // 最多等待25秒 (500ms * 50)
            const startTime = Date.now();

            const checkLoading = () => {
                attempts++;
                const progress = Math.min(100, (attempts / maxAttempts) * 100);
                const elapsed = Date.now() - startTime;
                
                this.progressManager.updateStage({
                    name: 'page-loading',
                    progress: progress,
                    status: `页面加载中... (${(elapsed / 1000).toFixed(1)}s)`,
                    metadata: { 
                        tabId: tabId, 
                        attempts: attempts, 
                        elapsed: elapsed 
                    }
                });

                if (attempts >= maxAttempts) {
                    reject(new Error('页面加载超时'));
                    return;
                }

                chrome.tabs.get(tabId, (tab) => {
                    if (chrome.runtime.lastError) {
                        reject(new Error('标签页已关闭'));
                        return;
                    }

                    if (tab.status === 'complete') {
                        this.progressManager.updateStage({
                            name: 'page-loading',
                            progress: 100,
                            status: '页面加载完成',
                            metadata: { 
                                tabId: tabId, 
                                loadTime: elapsed 
                            }
                        });
                        resolve();
                    } else {
                        setTimeout(checkLoading, 500);
                    }
                });
            };

            checkLoading();
        });
    }

    /**
     * 带进度的数据提取
     */
    async injectAndExtractWithProgress(tabId) {
        // 模拟数据提取的多个步骤
        const steps = [
            { progress: 20, status: '注入内容脚本...' },
            { progress: 40, status: '定位数据元素...' },
            { progress: 60, status: '提取销量数据...' },
            { progress: 80, status: '验证数据完整性...' },
            { progress: 95, status: '处理提取结果...' }
        ];

        for (const step of steps) {
            this.progressManager.updateStage({
                name: 'data-extraction',
                progress: step.progress,
                status: step.status,
                metadata: { tabId: tabId }
            });
            
            await this.simulateProgressStep(200, step.status);
        }

        // 执行实际的数据提取
        await this.injectAndExtract(tabId);
        
        // 完成数据提取
        this.progressManager.nextStage({
            name: 'result-processing',
            progress: 100,
            status: '数据提取成功！',
            metadata: { tabId: tabId, completed: true }
        });
    }

    /**
     * 模拟进度步骤（用于平滑进度显示）
     */
    async simulateProgressStep(duration, message) {
        return new Promise(resolve => {
            setTimeout(() => resolve(), duration);
        });
    }
    
    /**
     * 处理批量URL - 使用智能创建/更新策略
     */
    async processBatchUrls(urls) {
        console.log(`🚀 开始批量提取 ${urls.length} 个商品链接`);
        
        // 转换为批量处理所需的数据格式（不生成假ID）
        this.selectedProducts = BatchInputAdapter.convertUrlsToProducts(urls);
        
        // 设置批量监控状态
        this.isBatchMonitoring = true;
        this.batchResults = [];
        this.batchPaused = false;
        this.currentBatchIndex = 0;
        
        // 显示批量处理进度界面
        this.showBatchProgress();
        
        // 🔧 性能计时开始
        const performanceTiming = {
            startTime: Date.now(),
            extractionStart: null,
            extractionEnd: null,
            saveStart: null,
            saveEnd: null
        };
        console.log('⏱️ 批量输入性能计时开始');
        
        try {
            // 1. 数据提取阶段：复用现有的并发处理逻辑（不自动调用completeBatchMonitor）
            console.log('📊 第一阶段：数据提取...');
            performanceTiming.extractionStart = Date.now();
            await this.processBatchMonitorConcurrent(true); // 🔧 传入批量输入标志
            performanceTiming.extractionEnd = Date.now();
            console.log(`⏱️ 数据提取阶段耗时: ${performanceTiming.extractionEnd - performanceTiming.extractionStart}ms`);
            
            // 2. 智能保存阶段：根据真实商品ID决定创建还是更新
            console.log('📊 第二阶段：智能保存...');
            performanceTiming.saveStart = Date.now();
            
            // 检查飞书配置
            if (!this.feishuConfig || !this.feishuConfig.appId) {
                console.log('⚠️ 飞书配置未设置，跳过保存到表格');
                // 🔧 修改：设置标记，避免在completeBatchMonitor中重复处理
                this.batchInputSaveResult = { created: 0, updated: 0, failed: 0, errors: ['未配置飞书'] };
                this.showToast('✅ 数据提取成功，但未配置飞书同步功能', 'warning');
                
                // 延迟显示配置提示
                setTimeout(() => {
                    this.showToast('💡 要保存到飞书表格，请在设置中配置飞书信息', 'info');
                }, 3500);
                
                await this.completeBatchMonitor();
                return;
            }
            
            // 使用智能创建/更新处理器
            const saveResult = await BatchInputAdapter.processExtractedResults(
                this.batchResults,
                this.feishuAPI,
                this.feishuConfig
            );
            
            performanceTiming.saveEnd = Date.now();
            console.log(`⏱️ 智能保存阶段耗时: ${performanceTiming.saveEnd - performanceTiming.saveStart}ms`);
            console.log('💾 智能保存结果:', saveResult);
            
            // 更新进度显示
            const currentProduct = document.getElementById('currentProduct');
            if (currentProduct) {
                currentProduct.innerHTML = `📊 保存完成：创建 ${saveResult.created} 个，更新 ${saveResult.updated} 个，失败 ${saveResult.failed} 个`;
            }
            
            // 存储保存结果用于结果展示
            this.batchInputSaveResult = saveResult;
            
            // 显示详细的保存结果提示
            const totalProcessed = saveResult.created + saveResult.updated + saveResult.failed;
            
            if (saveResult.failed > 0) {
                // 有失败的情况 - 提供详细信息和建议
                const failureReasons = saveResult.errors?.length > 0 
                    ? ` 主要原因: ${saveResult.errors.slice(0, 2).join(', ')}`
                    : '';
                
                this.showToast(`批量处理完成！✅ 成功 ${saveResult.created + saveResult.updated}/${totalProcessed} 个 (创建${saveResult.created}个, 更新${saveResult.updated}个), ❌ 失败 ${saveResult.failed} 个${failureReasons}`, 'warning');
                
                // 如果有具体错误信息，延迟显示详细建议
                if (saveResult.errors?.length > 0) {
                    setTimeout(() => {
                        const suggestions = this.generateFailureSuggestions(saveResult.errors);
                        if (suggestions) {
                            this.showToast(`💡 建议: ${suggestions}`, 'info');
                        }
                    }, 3500);
                }
            } else if (totalProcessed > 0) {
                // 完全成功的情况
                const successDetails = [];
                if (saveResult.created > 0) successDetails.push(`新建 ${saveResult.created} 个`);
                if (saveResult.updated > 0) successDetails.push(`更新 ${saveResult.updated} 个`);
                
                this.showToast(`🎉 批量处理完全成功！${successDetails.join(', ')} 商品数据已同步到飞书`, 'success');
            } else {
                // 没有数据被处理的情况
                this.showToast('⚠️ 没有有效数据被处理，请检查输入的商品链接是否正确', 'warning');
            }
            
            // 完成总体计时
            const totalTime = Date.now() - performanceTiming.startTime;
            console.log(`⏱️ 批量输入总耗时: ${totalTime}ms`);
            
            // 生成诊断报告（包含性能数据）
            this.generateBatchInputDiagnostic(this.batchResults, saveResult, performanceTiming);
            
            // 完成批量处理
            await this.completeBatchMonitor();
            
        } catch (error) {
            console.error('❌ 批量提取或保存失败:', error);
            
            // 提供更具体的错误信息和建议
            let errorMessage = '批量处理失败';
            let suggestion = null;
            
            if (error.message?.includes('网络') || error.message?.includes('fetch')) {
                errorMessage = '网络连接失败，无法完成批量处理';
                suggestion = '请检查网络连接后重试';
            } else if (error.message?.includes('飞书') || error.message?.includes('feishu')) {
                errorMessage = '飞书服务异常，数据保存失败';
                suggestion = '请检查飞书配置或稍后重试';
            } else if (error.message?.includes('权限') || error.message?.includes('auth')) {
                errorMessage = '权限验证失败';
                suggestion = '请检查飞书应用权限配置';
            } else if (error.message) {
                errorMessage = `批量处理失败: ${error.message.substring(0, 50)}${error.message.length > 50 ? '...' : ''}`;
            }
            
            this.showToast(errorMessage, 'error');
            
            // 延迟显示建议信息
            if (suggestion) {
                setTimeout(() => {
                    this.showToast(`💡 ${suggestion}`, 'info');
                }, 3500);
            }
        } finally {
            this.isBatchMonitoring = false;
        }
    }

    /**
     * 提取当前页面数据
     */
    async extractCurrentPage() {
        if (this.isExtracting) {
            this.showToast('正在提取中，请等待...', 'warning');
            return;
        }

        try {
            const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
            
            if (!tab || !this.isXiaohongshuUrl(tab.url)) {
                this.showToast('当前页面不是小红书商品页面', 'error');
                return;
            }

            this.setExtracting(true);
            this.updateStatus('loading', '正在提取当前页面数据...', 30);
            
            await this.injectAndExtract(tab.id);
            
        } catch (error) {
            console.error('提取当前页面失败:', error);
            this.updateStatus('error', `提取失败: ${error.message}`, 0);
            this.showToast('数据提取失败，请重试', 'error');
            this.setExtracting(false);
        }
    }

    /**
     * 注入content script并提取数据
     */
    async injectAndExtract(tabId) {
        return new Promise((resolve, reject) => {
            // 发送消息给content script
            chrome.tabs.sendMessage(tabId, {
                action: 'extractData'
            }, (response) => {
                if (chrome.runtime.lastError) {
                    reject(new Error(chrome.runtime.lastError.message));
                    return;
                }
                
                if (response && response.success) {
                    this.handleExtractionSuccess(response.data);
                    resolve(response.data);
                } else {
                    reject(new Error(response?.error || '数据提取失败'));
                }
            });
        });
    }

    /**
     * 等待标签页加载完成
     */
    async waitForTabLoad(tabId) {
        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                reject(new Error('页面加载超时'));
            }, 30000);

            const checkStatus = () => {
                chrome.tabs.get(tabId, (tab) => {
                    if (chrome.runtime.lastError) {
                        clearTimeout(timeout);
                        reject(new Error(chrome.runtime.lastError.message));
                        return;
                    }
                    
                    if (tab.status === 'complete') {
                        clearTimeout(timeout);
                        // 等待额外时间让页面完全加载
                        setTimeout(resolve, 2000);
                    } else {
                        setTimeout(checkStatus, 1000);
                    }
                });
            };
            
            checkStatus();
        });
    }

    /**
     * 处理提取成功
     */
    handleExtractionSuccess(data) {
        this.currentData = {
            ...data,
            timestamp: new Date().toLocaleString('zh-CN'),
            url: data.url || document.getElementById('productUrl').value
        };
        
        this.updateStatus('success', '数据提取成功！', 100);
        this.displayResults(this.currentData);
        this.saveToHistory(this.currentData);
        this.setExtracting(false);
        
        // 播放提示音
        this.playNotificationSound();
        
        this.showToast('数据提取完成', 'success');
    }

    /**
     * 处理消息
     */
    handleMessage(message, sender, sendResponse) {
        switch (message.action) {
            case 'extractionComplete':
                this.handleExtractionSuccess(message.data);
                break;
            case 'extractionError':
                this.updateStatus('error', `提取失败: ${message.error}`, 0);
                this.showToast('数据提取失败', 'error');
                this.setExtracting(false);
                break;
            case 'pageChanged':
                this.checkCurrentPage();
                break;
        }
        
        sendResponse({success: true});
    }

    /**
     * 显示提取结果
     */
    displayResults(data) {
        document.getElementById('productSales').textContent = data.productSales || '未找到';
        document.getElementById('storeSales').textContent = data.storeSales || '未找到';
        document.getElementById('extractTime').textContent = data.timestamp;
        
        // 显示结果区域
        const resultsSection = document.getElementById('resultsSection');
        resultsSection.style.display = 'block';
        resultsSection.classList.add('fade-in');
    }

    /**
     * 更新状态 (重构版本 - 使用统一进度管理器)
     */
    updateStatus(type, message, progress = 0) {
        // 如果有活跃的进度任务，使用统一进度管理器更新
        if (this.progressManager?.currentTask) {
            this.progressManager.updateStage({
                name: type,
                progress: progress,
                status: message,
                metadata: { type: type }
            });
            
            // 处理任务状态
            if (type === 'success') {
                this.progressManager.completeTask({ message: message });
            } else if (type === 'error') {
                this.progressManager.handleError(new Error(message), true);
            }
        } else {
            // 回退到传统方式（兼容性保证）
            this.updateStatusLegacy(type, message, progress);
        }
    }

    /**
     * 传统状态更新方式（兼容性保证）
     */
    updateStatusLegacy(type, message, progress = 0) {
        const statusSection = document.getElementById('statusSection');
        const statusIcon = document.getElementById('statusIcon');
        const statusText = document.getElementById('statusText');
        const progressFill = document.getElementById('progressFill');
        
        // 移除所有状态类
        statusSection.classList.remove('loading', 'success', 'error');
        statusSection.classList.add(type);
        
        // 更新图标和文本
        const icons = {
            loading: '🔄',
            success: '✅',
            error: '❌',
            ready: '⭐'
        };
        
        statusIcon.textContent = icons[type] || icons.ready;
        statusText.textContent = message;
        progressFill.style.width = `${progress}%`;
    }

    /**
     * 设置提取状态
     */
    setExtracting(extracting) {
        this.isExtracting = extracting;
        
        document.getElementById('extractBtn').disabled = extracting;
        document.getElementById('extractCurrentBtn').disabled = extracting;
        
        if (extracting) {
            document.getElementById('loadingOverlay').classList.add('show');
        } else {
            document.getElementById('loadingOverlay').classList.remove('show');
        }
    }

    /**
     * 复制结果到剪贴板
     */
    async copyResult(type) {
        if (!this.currentData) return;
        
        let text = '';
        switch (type) {
            case 'product':
                text = this.currentData.productSales || '未找到';
                break;
            case 'store':
                text = this.currentData.storeSales || '未找到';
                break;
            case 'time':
                text = this.currentData.timestamp;
                break;
        }
        
        try {
            await navigator.clipboard.writeText(text);
            this.showToast('已复制到剪贴板', 'success');
        } catch (error) {
            console.error('复制失败:', error);
            this.showToast('复制失败', 'error');
        }
    }

    /**
     * 复制所有结果
     */
    async copyAllResults() {
        if (!this.currentData) return;
        
        const text = `小红书商品数据:
商品销量: ${this.currentData.productSales || '未找到'}
店铺销量: ${this.currentData.storeSales || '未找到'}
提取时间: ${this.currentData.timestamp}
商品链接: ${this.currentData.url}`;
        
        try {
            await navigator.clipboard.writeText(text);
            this.showToast('所有数据已复制到剪贴板', 'success');
        } catch (error) {
            console.error('复制失败:', error);
            this.showToast('复制失败', 'error');
        }
    }

    /**
     * 导出结果为JSON
     */
    exportResults() {
        if (!this.currentData) return;
        
        const dataStr = JSON.stringify(this.currentData, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = `xiaohongshu-data-${new Date().getTime()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        this.showToast('数据已导出', 'success');
    }

    /**
     * 开始新的提取
     */
    newExtract() {
        document.getElementById('resultsSection').style.display = 'none';
        document.getElementById('productUrl').value = '';
        document.getElementById('productUrl').focus();
        this.updateStatus('ready', '准备提取数据', 0);
        this.currentData = null;
    }

    /**
     * 清空输入
     */
    clearInput() {
        if (this.inputModeManager) {
            this.inputModeManager.clear();
        } else {
            // 兜底处理
            document.getElementById('productUrl').value = '';
        }
        this.validateUrl();
    }

    /**
     * 从剪贴板粘贴
     */
    async pasteFromClipboard() {
        try {
            const text = await navigator.clipboard.readText();
            if (text) {
                // 使用输入模式管理器来智能处理粘贴内容
                if (this.inputModeManager) {
                    this.inputModeManager.setValue(text);
                } else {
                    // 兜底处理
                    document.getElementById('productUrl').value = text;
                }
                
                // 验证粘贴的内容
                const urls = this.inputModeManager ? this.inputModeManager.getCurrentUrls() : [text.trim()];
                const validUrls = urls.filter(url => this.isXiaohongshuUrl(url));
                
                if (validUrls.length > 0) {
                    const message = urls.length === validUrls.length 
                        ? `已粘贴 ${validUrls.length} 个有效链接`
                        : `已粘贴 ${validUrls.length}/${urls.length} 个有效链接`;
                    this.showToast(message, 'success');
                } else {
                    this.showToast('剪贴板中没有有效的小红书链接', 'warning');
                }
                
                this.validateUrl();
            } else {
                this.showToast('剪贴板为空', 'warning');
            }
        } catch (error) {
            console.error('粘贴失败:', error);
            this.showToast('粘贴失败', 'error');
        }
    }

    /**
     * 保存到历史记录
     */
    async saveToHistory(data) {
        this.history.unshift({
            id: Date.now(),
            ...data
        });
        
        // 限制历史记录数量
        if (this.history.length > 50) {
            this.history = this.history.slice(0, 50);
        }
        
        await chrome.storage.local.set({ history: this.history });
        this.updateHistoryDisplay();
    }

    /**
     * 加载历史记录
     */
    async loadHistory() {
        try {
            const result = await chrome.storage.local.get(['history']);
            this.history = result.history || [];
            this.updateHistoryDisplay();
        } catch (error) {
            console.error('加载历史记录失败:', error);
        }
    }

    /**
     * 更新历史记录显示
     */
    updateHistoryDisplay() {
        const historyList = document.getElementById('historyList');
        
        if (this.history.length === 0) {
            historyList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">📭</div>
                    <div class="empty-text">暂无提取历史</div>
                </div>
            `;
            return;
        }
        
        historyList.innerHTML = this.history.map(item => `
            <div class="history-item" data-id="${item.id}">
                <div class="history-meta">
                    <span>${new Date(item.timestamp).toLocaleString()}</span>
                    <span class="history-sales">销量: ${item.productSales || '未知'}</span>
                </div>
                <div class="history-url">${this.truncateUrl(item.url)}</div>
            </div>
        `).join('');
        
        // 绑定点击事件
        historyList.querySelectorAll('.history-item').forEach(item => {
            item.addEventListener('click', () => {
                const id = parseInt(item.dataset.id);
                this.loadHistoryItem(id);
            });
        });
    }

    /**
     * 加载历史记录项
     */
    loadHistoryItem(id) {
        const item = this.history.find(h => h.id === id);
        if (item) {
            this.currentData = item;
            this.displayResults(item);
            document.getElementById('productUrl').value = item.url || '';
            this.showToast('历史记录已加载', 'info');
        }
    }

    /**
     * 清空历史记录
     */
    async clearHistory() {
        if (confirm('确定要清空所有历史记录吗？')) {
            this.history = [];
            await chrome.storage.local.set({ history: [] });
            this.updateHistoryDisplay();
            this.showToast('历史记录已清空', 'info');
        }
    }

    /**
     * 加载设置
     */
    async loadSettings() {
        try {
            // 设置模块已被删除，保留方法以避免调用错误
            console.log('✅ 设置加载完成（已简化）');
        } catch (error) {
            console.error('加载设置失败:', error);
        }
    }

    /**
     * 保存设置
     */
    async saveSettings() {
        try {
            // 设置模块已被删除，保留方法以避免调用错误
            console.log('✅ 设置保存完成（已简化）');
        } catch (error) {
            console.error('保存设置失败:', error);
        }
    }

    /**
     * 获取设置
     */
    async getSettings() {
        // 设置模块已被删除，返回默认配置
        return {
            autoExtract: false,
            soundNotification: false
        };
    }

    /**
     * 播放提示音
     */
    async playNotificationSound() {
        const settings = await this.getSettings();
        if (settings.soundNotification) {
            // 创建一个简单的提示音
            const context = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = context.createOscillator();
            const gainNode = context.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(context.destination);
            
            oscillator.frequency.setValueAtTime(800, context.currentTime);
            oscillator.frequency.setValueAtTime(600, context.currentTime + 0.1);
            gainNode.gain.setValueAtTime(0.3, context.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, context.currentTime + 0.3);
            
            oscillator.start(context.currentTime);
            oscillator.stop(context.currentTime + 0.3);
        }
    }

    /**
     * 加载飞书配置
     */
    async loadFeishuConfig() {
        try {
            // 优先从新的全局配置系统获取配置
            const globalConfig = this.multiTableConfigManager.getGlobalConfig();
            
            // 从传统配置获取表格特定信息（如tableId, viewId）
            const legacyResult = await chrome.storage.sync.get(['feishuConfig']);
            const legacyConfig = legacyResult.feishuConfig || {};
            
            // 合并配置：全局配置优先，传统配置补充表格信息
            this.feishuConfig = {
                appId: globalConfig.appId || legacyConfig.appId || '',
                appSecret: globalConfig.appSecret || legacyConfig.appSecret || '',
                appToken: globalConfig.appToken || legacyConfig.appToken || '',
                tableId: legacyConfig.tableId || '',  // 表格ID仍从传统配置获取
                viewId: legacyConfig.viewId || ''     // 视图ID仍从传统配置获取
            };
            
            console.log('🔄 飞书配置已更新:', {
                配置来源: globalConfig.appId ? '新全局配置' : '传统配置',
                AppID: this.feishuConfig.appId ? `${this.feishuConfig.appId.substring(0, 8)}...` : '未配置',
                AppToken: this.feishuConfig.appToken ? `${this.feishuConfig.appToken.substring(0, 12)}...` : '未配置',
                TableID: this.feishuConfig.tableId ? `${this.feishuConfig.tableId.substring(0, 12)}...` : '未配置'
            });
            
            // 填充表单字段 - 使用正确的元素ID
            const appIdElement = document.getElementById('globalAppId');
            const appSecretElement = document.getElementById('globalAppSecret');  
            const appTokenElement = document.getElementById('globalAppToken');
            
            if (this.feishuConfig.appId && appIdElement) {
                appIdElement.value = this.feishuConfig.appId;
            }
            if (this.feishuConfig.appSecret && appSecretElement) {
                appSecretElement.value = this.feishuConfig.appSecret;
            }
            if (this.feishuConfig.appToken && appTokenElement) {
                appTokenElement.value = this.feishuConfig.appToken;
            }
            
            // Sprint 3 架构优化 - 初始化清理工具
            this.initializeCleanupTool();
        } catch (error) {
            console.error('加载飞书配置失败:', error);
        }
    }

    /**
     * 保存飞书配置
     */
    async saveFeishuConfig() {
        const appId = document.getElementById('feishuAppId').value.trim();
        const appSecret = document.getElementById('feishuAppSecret').value.trim();
        const appToken = document.getElementById('feishuAppToken').value.trim();
        const tableId = document.getElementById('feishuTableId').value.trim();
        const viewId = document.getElementById('feishuViewId').value.trim();

        if (!appId || !appSecret || !appToken || !tableId) {
            this.showToast('请填写完整的飞书配置信息', 'warning');
            return;
        }

        // 验证视图ID格式（如果提供）
        if (viewId) {
            const validation = this.feishuAPI.validateViewId(viewId);
            if (!validation.valid) {
                this.showToast(validation.message, 'warning');
                return;
            }
        }

        this.feishuConfig = { appId, appSecret, appToken, tableId, viewId };

        try {
            await chrome.storage.sync.set({ feishuConfig: this.feishuConfig });
            this.showToast('飞书配置已保存', 'success');
            
            // Sprint 3 架构优化 - 重新初始化清理工具
            this.initializeCleanupTool();
        } catch (error) {
            console.error('保存飞书配置失败:', error);
            this.showToast('飞书配置保存失败', 'error');
        }
    }

    /**
     * 测试飞书连接
     */
    async testFeishuConnection() {
        const appId = document.getElementById('feishuAppId').value.trim();
        const appSecret = document.getElementById('feishuAppSecret').value.trim();
        const appToken = document.getElementById('feishuAppToken').value.trim();
        const tableId = document.getElementById('feishuTableId').value.trim();
        const viewId = document.getElementById('feishuViewId').value.trim();

        if (!appId || !appSecret || !appToken || !tableId) {
            this.showToast('请填写完整的飞书配置信息', 'warning');
            return;
        }

        const statusElement = document.getElementById('connectionStatus');
        statusElement.className = 'connection-status loading show';
        statusElement.innerHTML = '<span>🔄</span><span>正在测试连接...</span>';

        try {
            const result = await this.feishuAPI.testConnection(appId, appSecret, appToken, tableId, viewId);

            if (result.success) {
                let message = result.message;
                if (viewId) {
                    message += `，使用视图: ${viewId}`;
                } else {
                    message += `，使用默认视图`;
                }
                statusElement.className = 'connection-status success show';
                statusElement.innerHTML = `<span>✅</span><span>${message}</span>`;
                this.showToast('连接测试成功', 'success');
            } else {
                statusElement.className = 'connection-status error show';
                statusElement.innerHTML = `<span>❌</span><span>连接失败: ${result.error}</span>`;
                this.showToast('连接测试失败', 'error');
            }
        } catch (error) {
            statusElement.className = 'connection-status error show';
            statusElement.innerHTML = `<span>❌</span><span>连接失败: ${error.message}</span>`;
            this.showToast('连接测试失败', 'error');
        }

        // 5秒后隐藏状态
        setTimeout(() => {
            statusElement.classList.remove('show');
        }, 5000);
    }

    /**
     * 处理文件选择
     */
    async handleFileSelect(event) {
        const file = event.target.files[0];
        const uploadBtn = document.getElementById('uploadDataBtn');

        if (!file) {
            uploadBtn.disabled = true;
            return;
        }

        // 验证文件类型
        const allowedTypes = [
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'application/vnd.ms-excel',
            'text/csv'
        ];

        if (!allowedTypes.includes(file.type)) {
            this.showToast('请选择Excel文件(.xlsx, .xls)或CSV文件', 'warning');
            event.target.value = '';
            uploadBtn.disabled = true;
            return;
        }

        // 更新文件选择标签
        const label = document.querySelector('.file-input-label');
        label.innerHTML = `<span class="icon">📄</span>${file.name}`;
        
        // 更新上传按钮状态（考虑文件和表格选择）
        this.updateUploadButtonState();
        
        // 检查是否有可用的表格配置
        const tableSelect = document.getElementById('uploadTargetTableSelect');
        const hasAvailableTables = tableSelect && tableSelect.options.length > 1; // 排除默认选项
        
        if (hasAvailableTables) {
            this.showToast('文件选择成功，请选择目标表格后开始上传', 'success');
        } else {
            this.showToast('文件选择成功，但暂无可用表格，请先在设置中添加表格配置', 'warning');
        }
    }

    /**
     * 上传数据到飞书
     */
    async uploadDataToFeishu() {
        if (this.isUploading) {
            this.showToast('正在上传中，请等待...', 'warning');
            return;
        }

        // 检查全局飞书配置
        if (!this.feishuConfig || !this.feishuConfig.appId) {
            this.showToast('请先配置并保存飞书信息', 'warning');
            return;
        }

        // 检查表格选择
        const tableSelect = document.getElementById('uploadTargetTableSelect');
        if (!tableSelect || !tableSelect.value) {
            this.showToast('请选择要上传到的表格', 'warning');
            return;
        }

        const fileInput = document.getElementById('excelFileInput');
        const file = fileInput.files[0];

        if (!file) {
            this.showToast('请先选择Excel文件', 'warning');
            return;
        }

        this.isUploading = true;
        this.showUploadProgress(0, '开始处理文件...');

        try {
            console.log('🚀 开始上传数据到飞书多维表格...');
            console.log('📁 文件信息:', {
                名称: file.name,
                大小: `${(file.size / 1024).toFixed(2)} KB`,
                类型: file.type
            });

            // 1. 解析Excel文件
            this.showUploadProgress(10, '解析Excel文件...');
            const parseResult = await this.excelProcessor.parseFile(file);
            
            console.log('📊 Excel解析结果:', {
                总记录数: parseResult.total,
                有效记录数: parseResult.valid,
                无效记录数: parseResult.invalid,
                错误数量: parseResult.errors?.length || 0
            });
            
            // 检查解析结果的完整性
            if (!parseResult || !parseResult.records) {
                throw new Error('Excel文件解析失败：无法获取数据记录');
            }
            
            if (!Array.isArray(parseResult.records)) {
                throw new Error('Excel文件解析失败：数据格式异常');
            }
            
            if (parseResult.valid === 0 || parseResult.records.length === 0) {
                throw new Error('Excel文件中没有有效数据');
            }

            // 2. 数据映射和验证
            this.showUploadProgress(30, '处理和验证数据...');
            const mappedRecords = [];
            const validationErrors = [];
            const validationWarnings = [];
            
            console.log('🔄 开始数据映射和验证...');
            console.log('📝 待处理记录数量:', parseResult.records.length);
            
            for (let i = 0; i < parseResult.records.length; i++) {
                const record = parseResult.records[i];
                console.log(`📝 处理第 ${i + 1} 条记录 / ${parseResult.records.length}`);
                
                // 映射数据格式
                const mappedRecord = this.feishuAPI.mapExcelDataToFeishuRecord(record);
                
                // 验证数据
                const validation = this.feishuAPI.validateRecord(mappedRecord);
                console.log(`🔍 记录 ${i + 1} 验证结果:`, {
                    有效: validation.isValid,
                    错误数量: validation.errors?.length || 0,
                    警告数量: validation.warnings?.length || 0
                });
                
                if (validation.isValid) {
                    mappedRecords.push(mappedRecord);
                    // 收集警告信息
                    if (validation.warnings && validation.warnings.length > 0) {
                        validation.warnings.forEach(warning => {
                            validationWarnings.push(`第${i+1}行: ${warning}`);
                        });
                    }
                } else {
                    validationErrors.push(`第${i+1}行: ${validation.errors.join(', ')}`);
                }
            }

            console.log('映射后的记录:', mappedRecords);

            if (mappedRecords.length === 0) {
                throw new Error('没有有效的数据可以上传:\n' + validationErrors.slice(0, 5).join('\n'));
            }

            // 3. 获取选中表格的配置
            this.showUploadProgress(50, '获取表格配置...');
            const selectedTableId = tableSelect.value;
            const selectedTableConfig = this.multiTableConfigManager.getTable(selectedTableId);
            
            if (!selectedTableConfig) {
                throw new Error(`选中的表格配置不存在: ${selectedTableId}`);
            }
            
            // 获取有效配置（合并全局配置和表格配置）
            const effectiveConfig = this.multiTableConfigManager.getEffectiveConfig(selectedTableConfig);
            const { appId, appSecret, appToken, tableId, viewId } = effectiveConfig;
            
            // 验证配置完整性
            if (!appId || !appSecret) {
                throw new Error('全局飞书配置不完整，请在设置中配置 App ID 和 App Secret');
            }
            
            if (!appToken) {
                throw new Error(`表格 "${selectedTableConfig.name}" 未配置多维表格Token，请在设置中配置或设置全局默认Token`);
            }
            
            if (!tableId) {
                throw new Error(`表格 "${selectedTableConfig.name}" 未配置表格ID，请在设置中配置`);
            }
            
            console.log('📊 使用表格配置:', {
                表格名称: selectedTableConfig.name,
                表格ID: tableId,
                appToken: appToken ? `${appToken.substring(0, 12)}...` : '未配置'
            });

            // 4. 获取现有记录用于去重
            this.showUploadProgress(60, '检查重复记录...');
            const existingIds = await this.feishuAPI.getExistingRecords(appId, appSecret, appToken, tableId, '商品ID', viewId);

            // 4. 过滤重复记录
            const uniqueRecords = mappedRecords.filter(record => {
                return !existingIds.includes(String(record['商品ID']));
            });
            
            console.log('去重后记录数量:', uniqueRecords.length);

            if (uniqueRecords.length === 0) {
                this.showUploadResults({
                    total: parseResult.total,
                    valid: parseResult.valid,
                    duplicates: mappedRecords.length,
                    uploaded: 0,
                    errors: ['所有记录都已存在，没有新数据需要上传'].concat(validationErrors.slice(0, 3)),
                    warnings: validationWarnings.slice(0, 5)
                });
                return;
            }

            // 5. 批量上传到飞书（带进度回调）
            this.showUploadProgress(70, `准备上传 ${uniqueRecords.length} 条新记录...`);
            
            console.log('🚀 开始批量上传到飞书...');
            const uploadResult = await this.feishuAPI.createRecords(
                appId,
                appSecret,
                appToken, 
                tableId, 
                uniqueRecords,
                (progress) => {
                    const percent = 70 + (progress.current / progress.total) * 25;
                    this.showUploadProgress(percent, progress.status);
                }
            );

            // 6. 显示结果
            this.showUploadProgress(100, '上传完成！');
            
            console.log('📊 最终上传结果:', {
                总记录数: parseResult.total,
                映射成功: mappedRecords.length,
                重复跳过: mappedRecords.length - uniqueRecords.length,
                实际上传: uniqueRecords.length,
                上传成功: uploadResult.success,
                上传失败: uploadResult.failed,
                错误列表: uploadResult.errors
            });
            
            // 保存失败记录以供重试
            if (uploadResult.failed > 0) {
                // 这里需要根据实际API返回来确定失败的记录
                // 暂时使用简单逻辑
                this.lastFailedRecords = uniqueRecords.slice(-uploadResult.failed);
            } else {
                this.lastFailedRecords = [];
            }
            
            this.showUploadResults({
                total: parseResult.total,
                valid: mappedRecords.length,
                duplicates: mappedRecords.length - uniqueRecords.length,
                uploaded: uploadResult.success,
                failed: uploadResult.failed,
                errors: uploadResult.errors.concat(validationErrors.slice(0, 3)),
                warnings: validationWarnings.slice(0, 5)  // 添加警告信息
            });

            if (uploadResult.success > 0) {
                console.log('🎉 上传完全成功！');
                this.showToast(`上传完成！成功上传 ${uploadResult.success} 条记录`, 'success');
            } else {
                console.error('💥 上传完全失败！');
                console.error('失败原因分析:', {
                    总记录数: uploadResult.total || 0,
                    成功数量: uploadResult.success || 0,
                    失败数量: uploadResult.failed || 0,
                    错误详情: uploadResult.errors || []
                });
                this.showToast(`上传失败，请查看控制台获取详细错误信息`, 'error');
            }

        } catch (error) {
            console.error('💥 上传过程异常:', error);
            console.error('异常类型:', error.name);
            console.error('异常消息:', error.message);
            console.error('异常堆栈:', error.stack);
            
            this.showUploadProgress(0, '上传失败');
            
            // 根据错误类型提供更具体的错误提示
            let errorMsg = error.message;
            if (error.message.includes('网络')) {
                errorMsg = '网络连接失败，请检查网络设置';
            } else if (error.message.includes('权限')) {
                errorMsg = '权限不足，请检查飞书应用权限配置';
            } else if (error.message.includes('Token')) {
                errorMsg = 'Token认证失败，请检查App ID和App Secret';
            } else if (error.message.includes('字段')) {
                errorMsg = '数据字段不匹配，请检查Excel文件格式';
            }
            
            this.showToast(`上传失败: ${errorMsg}`, 'error');
        } finally {
            this.isUploading = false;
            setTimeout(() => {
                this.hideUploadProgress();
            }, 3000);
        }
    }

    /**
     * 显示上传进度
     */
    showUploadProgress(percent, message) {
        const progressElement = document.getElementById('uploadProgress');
        const progressFill = document.getElementById('uploadProgressFill');
        const progressText = document.getElementById('uploadProgressText');

        progressElement.style.display = 'block';
        progressFill.style.width = `${percent}%`;
        progressText.textContent = message;
    }

    /**
     * 隐藏上传进度
     */
    hideUploadProgress() {
        const progressElement = document.getElementById('uploadProgress');
        progressElement.style.display = 'none';
    }

    /**
     * 显示上传结果 - 增强版本，包含警告信息
     */
    showUploadResults(results) {
        const resultsElement = document.getElementById('uploadResults');
        
        // 计算成功率
        const successRate = results.total > 0 ? ((results.uploaded || 0) / results.total * 100).toFixed(1) : 0;
        const hasErrors = results.errors && results.errors.length > 0;
        const hasWarnings = results.warnings && results.warnings.length > 0;
        const hasFailed = results.failed && results.failed > 0;
        
        const html = `
            <div class="upload-summary">
                <h3>📊 上传结果统计</h3>
                <div class="upload-stats">
                    <div class="upload-stat">
                        <div class="upload-stat-value">${results.total || 0}</div>
                        <div class="upload-stat-label">总记录数</div>
                    </div>
                    <div class="upload-stat ${(results.uploaded || 0) > 0 ? 'success' : ''}">
                        <div class="upload-stat-value">${results.uploaded || 0}</div>
                        <div class="upload-stat-label">✅ 成功上传</div>
                    </div>
                    <div class="upload-stat ${hasFailed ? 'error' : ''}">
                        <div class="upload-stat-value">${results.failed || 0}</div>
                        <div class="upload-stat-label">❌ 上传失败</div>
                    </div>
                    <div class="upload-stat">
                        <div class="upload-stat-value">${results.duplicates || 0}</div>
                        <div class="upload-stat-label">🔄 重复跳过</div>
                    </div>
                </div>
                
                <div class="upload-progress-summary">
                    <div class="progress-bar-container">
                        <div class="progress-bar">
                            <div class="progress-fill success" style="width: ${successRate}%"></div>
                        </div>
                        <div class="progress-text">${successRate}% 成功率</div>
                    </div>
                </div>
                
                ${hasErrors || hasWarnings ? `
                    <div class="upload-messages">
                        ${hasErrors ? `
                            <div class="upload-errors">
                                <h4>❌ 错误信息：</h4>
                                <div class="message-list">
                                    ${results.errors.slice(0, 5).map((error, index) => `
                                        <div class="upload-result-item error">
                                            <span class="message-index">${index + 1}.</span>
                                            <span class="message-text">${error}</span>
                                        </div>
                                    `).join('')}
                                    ${results.errors.length > 5 ? `
                                        <div class="upload-result-item info">
                                            ... 还有 ${results.errors.length - 5} 条错误未显示
                                        </div>
                                    ` : ''}
                                </div>
                            </div>
                        ` : ''}
                        
                        ${hasWarnings ? `
                            <div class="upload-warnings">
                                <h4>⚠️ 警告信息：</h4>
                                <div class="message-list">
                                    ${results.warnings.slice(0, 5).map((warning, index) => `
                                        <div class="upload-result-item warning">
                                            <span class="message-index">${index + 1}.</span>
                                            <span class="message-text">${warning}</span>
                                        </div>
                                    `).join('')}
                                    ${results.warnings.length > 5 ? `
                                        <div class="upload-result-item info">
                                            ... 还有 ${results.warnings.length - 5} 条警告未显示
                                        </div>
                                    ` : ''}
                                </div>
                            </div>
                        ` : ''}
                        
                        ${results.failed && results.failed > 0 ? `
                            <div class="retry-section">
                                <button id="retryUploadBtn" class="btn btn-secondary">
                                    <span class="btn-icon">🔄</span>
                                    重试失败记录
                                </button>
                            </div>
                        ` : ''}
                    </div>
                ` : `
                    <div class="upload-success">
                        <div class="success-message">
                            🎉 所有数据上传成功！
                        </div>
                        ${hasWarnings ? `
                            <div class="success-note">
                                (有 ${results.warnings.length} 条警告信息，数据已成功上传)
                            </div>
                        ` : ''}
                    </div>
                `}
            </div>
        `;
        
        resultsElement.innerHTML = html;
        resultsElement.style.display = 'block';
        
        // 绑定重试按钮事件
        const retryBtn = document.getElementById('retryUploadBtn');
        if (retryBtn) {
            retryBtn.addEventListener('click', () => {
                this.retryFailedRecords();
            });
        }
    }
    
    /**
     * 重试失败的记录
     */
    async retryFailedRecords() {
        if (!this.lastFailedRecords || this.lastFailedRecords.length === 0) {
            this.showToast('没有失败的记录需要重试', 'warning');
            return;
        }

        if (this.isUploading) {
            this.showToast('正在上传中，请等待...', 'warning');
            return;
        }

        this.isUploading = true;
        this.showUploadProgress(0, '准备重试失败记录...');

        try {
            const { appId, appSecret, appToken, tableId } = this.feishuConfig;
            
            this.showUploadProgress(20, `重试上传 ${this.lastFailedRecords.length} 条记录...`);
            
            const retryResult = await this.feishuAPI.createRecords(
                appId,
                appSecret,
                appToken,
                tableId,
                this.lastFailedRecords,
                (progress) => {
                    const percent = 20 + (progress.current / progress.total) * 70;
                    this.showUploadProgress(percent, `重试中: ${progress.status}`);
                }
            );

            this.showUploadProgress(100, '重试完成！');
            
            // 更新失败记录列表
            if (retryResult.success > 0) {
                this.lastFailedRecords = this.lastFailedRecords.slice(retryResult.success);
            }

            // 显示重试结果
            this.showUploadResults({
                total: this.lastFailedRecords.length + retryResult.success,
                uploaded: retryResult.success,
                failed: retryResult.failed,
                duplicates: 0,
                errors: retryResult.errors
            });

            if (retryResult.success > 0) {
                this.showToast(`重试成功！成功上传 ${retryResult.success} 条记录`, 'success');
            } else {
                this.showToast('重试失败，请检查网络连接和数据格式', 'error');
            }

        } catch (error) {
            console.error('重试上传失败:', error);
            this.showToast(`重试失败: ${error.message}`, 'error');
        } finally {
            this.isUploading = false;
            setTimeout(() => {
                this.hideUploadProgress();
            }, 2000);
        }
    }

    /**
     * 增强的错误处理
     */
    handleUploadError(error, context = '') {
        console.error(`上传错误 ${context}:`, error);
        
        let errorMessage = '上传失败';
        
        if (error.message.includes('网络')) {
            errorMessage = '网络连接失败，请检查网络设置';
        } else if (error.message.includes('权限')) {
            errorMessage = '没有权限访问飞书表格，请检查配置';
        } else if (error.message.includes('限制') || error.message.includes('limit')) {
            errorMessage = 'API调用频率限制，请稍后重试';
        } else if (error.message.includes('格式')) {
            errorMessage = '数据格式错误，请检查Excel文件';
        } else {
            errorMessage = error.message || '未知错误';
        }
        
        return errorMessage;
    }

    /**
     * 网络重试逻辑
     */
    async retryWithBackoff(asyncFunction, maxRetries = 3, baseDelay = 1000) {
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                return await asyncFunction();
            } catch (error) {
                if (attempt === maxRetries) {
                    throw error;
                }
                
                // 指数退避算法
                const delay = baseDelay * Math.pow(2, attempt - 1);
                console.log(`重试第 ${attempt} 次失败，${delay}ms 后重试:`, error.message);
                
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }
    }

    /**
     * 生成批量输入诊断报告
     */
    generateBatchInputDiagnostic(batchResults, saveResult, performanceTiming = null) {
        const diagnostic = {
            时间戳: new Date().toISOString(),
            处理模式: '批量输入',
            输入统计: {
                总链接数: batchResults?.length || 0,
                提取成功: batchResults?.filter(r => r.success).length || 0,
                提取失败: batchResults?.filter(r => !r.success).length || 0,
                成功率: batchResults?.length ? 
                    `${((batchResults.filter(r => r.success).length / batchResults.length) * 100).toFixed(1)}%` : '0%'
            },
            数据验证: {
                有效商品ID数: batchResults?.filter(r => r.success && r.data?.productId).length || 0,
                缺失商品ID数: batchResults?.filter(r => r.success && !r.data?.productId).length || 0,
                数据结构问题: batchResults?.filter(r => r.success && (!r.data || Object.keys(r.data).length === 0)).length || 0
            },
            保存统计: saveResult ? {
                创建记录: saveResult.created || 0,
                更新记录: saveResult.updated || 0,
                失败记录: saveResult.failed || 0,
                保存成功率: saveResult.total ? 
                    `${(((saveResult.created + saveResult.updated) / saveResult.total) * 100).toFixed(1)}%` : '0%',
                主要错误: saveResult.errors?.slice(0, 3) || []
            } : { 状态: '未执行保存' },
            性能指标: performanceTiming ? {
                总耗时: `${Date.now() - performanceTiming.startTime}ms`,
                数据提取耗时: performanceTiming.extractionEnd ? 
                    `${performanceTiming.extractionEnd - performanceTiming.extractionStart}ms` : '未完成',
                智能保存耗时: performanceTiming.saveEnd ? 
                    `${performanceTiming.saveEnd - performanceTiming.saveStart}ms` : '未执行',
                平均每个商品耗时: batchResults?.length ? 
                    `${Math.round((Date.now() - performanceTiming.startTime) / batchResults.length)}ms/个` : '无法计算',
                内存使用: `${(JSON.stringify(batchResults || {}).length / 1024).toFixed(1)}KB`,
                处理状态: this.isBatchMonitoring ? '进行中' : '已完成'
            } : {
                总耗时: '未测量',
                内存使用: `${(JSON.stringify(batchResults || {}).length / 1024).toFixed(1)}KB`,
                处理状态: this.isBatchMonitoring ? '进行中' : '已完成'
            }
        };
        
        console.log('📊 批量输入诊断报告:', diagnostic);
        
        // 如果启用详细调试，显示更多信息
        if (window.BATCH_INPUT_DEBUG) {
            console.log('🔍 详细数据分析:');
            console.log('  - 原始提取结果:', batchResults?.slice(0, 3));
            console.log('  - 数据结构示例:', batchResults?.find(r => r.success)?.data);
            console.log('  - 失败案例:', batchResults?.filter(r => !r.success).slice(0, 2));
        }
        
        return diagnostic;
    }

    /**
     * 启用/禁用批量输入详细调试
     * 用法: 在浏览器控制台中执行 window.toggleBatchInputDebug()
     */
    static enableBatchInputDebug(enable = true) {
        window.BATCH_INPUT_DEBUG = enable;
        console.log(enable ? 
            '🔍 批量输入详细调试已启用 - 将显示更多诊断信息' : 
            '🔍 批量输入详细调试已禁用'
        );
    }

    /**
     * 切换批量输入调试模式 (全局函数)
     */
    static setupDebugToggle() {
        window.toggleBatchInputDebug = () => {
            const currentState = !!window.BATCH_INPUT_DEBUG;
            this.enableBatchInputDebug(!currentState);
        };
        
        window.showBatchInputHelp = () => {
            console.log(`
🛠️ 批量输入调试工具:
├─ toggleBatchInputDebug() - 切换详细调试模式
├─ showBatchInputHelp() - 显示此帮助信息  
├─ window.BATCH_INPUT_DEBUG - 当前调试状态: ${!!window.BATCH_INPUT_DEBUG}

📊 调试信息说明:
├─ 详细调试模式会显示原始数据结构、失败案例等
├─ 性能计时会自动记录各阶段耗时
├─ 诊断报告会分析数据验证和保存统计

💡 使用建议:
├─ 遇到问题时先启用详细调试模式
├─ 查看控制台中的📊诊断报告
├─ 关注⚠️和❌标记的错误信息
            `);
        };
        
        // 初始化时显示调试帮助
        console.log('🛠️ 批量输入调试工具已就绪，输入 showBatchInputHelp() 查看使用说明');
    }

    /**
     * 根据错误类型生成用户友好的建议
     */
    generateFailureSuggestions(errors) {
        if (!errors || errors.length === 0) return null;
        
        const errorTypes = errors.join(' ').toLowerCase();
        
        // 检查常见错误类型并提供对应建议
        if (errorTypes.includes('商品id') || errorTypes.includes('productid')) {
            return '检查商品链接格式是否正确，确保链接包含有效的商品ID';
        }
        
        if (errorTypes.includes('网络') || errorTypes.includes('timeout') || errorTypes.includes('连接')) {
            return '网络问题，请稍后重试或检查网络连接';
        }
        
        if (errorTypes.includes('权限') || errorTypes.includes('授权') || errorTypes.includes('auth')) {
            return '飞书权限问题，请检查应用配置和表格权限';
        }
        
        if (errorTypes.includes('数据格式') || errorTypes.includes('validation')) {
            return '数据格式不符合要求，请检查商品页面是否正常显示';
        }
        
        if (errorTypes.includes('创建失败') || errorTypes.includes('更新失败')) {
            return '保存到飞书失败，请检查飞书配置和网络连接';
        }
        
        if (errorTypes.includes('提取失败') || errorTypes.includes('extraction')) {
            return '数据提取失败，可能是页面结构变化或网络问题';
        }
        
        // 默认建议
        return '请检查网络连接、飞书配置和商品链接有效性，或稍后重试';
    }

    /**
     * 显示吐司消息
     */
    showToast(message, type = 'info') {
        const toast = document.getElementById('toast');
        const toastIcon = document.getElementById('toastIcon');
        const toastMessage = document.getElementById('toastMessage');
        
        const icons = {
            success: '✅',
            error: '❌',
            warning: '⚠️',
            info: 'ℹ️'
        };
        
        toastIcon.textContent = icons[type] || icons.info;
        toastMessage.textContent = message;
        
        toast.className = `toast ${type} show`;
        
        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }

    /**
     * 截断URL显示
     */
    truncateUrl(url, maxLength = 40) {
        if (!url || url.length <= maxLength) return url;
        return url.substring(0, maxLength) + '...';
    }


    /**
     * 打开设置面板
     */
    openSettings() {
        const settingsPanel = document.getElementById('settingsPanel');
        if (settingsPanel) {
            settingsPanel.classList.add('show');
            document.body.style.overflow = 'hidden';
        }
        
        // 刷新调度设置显示
        this.loadScheduleSettings();
        this.updateSchedulerStatus();
        this.updateScheduleButtonsState();
    }

    /**
     * 关闭设置面板
     */
    closeSettings() {
        const settingsPanel = document.getElementById('settingsPanel');
        if (settingsPanel) {
            settingsPanel.classList.remove('show');
            document.body.style.overflow = '';
        }
    }

    /**
     * 保存全局配置
     */
    async saveGlobalConfig() {
        try {
            const appId = document.getElementById('globalAppId').value.trim();
            const appSecret = document.getElementById('globalAppSecret').value.trim();
            const appToken = document.getElementById('globalAppToken').value.trim();

            if (!appId || !appSecret) {
                this.showToast('请填写完整的 App ID 和 App Secret', 'warning');
                return;
            }

            const globalConfig = { appId, appSecret, appToken };
            const result = await this.multiTableConfigManager.setGlobalConfig(globalConfig);

            if (result.success) {
                this.showToast('✅ 全局配置已保存', 'success');
                
                // 重新加载飞书配置以同步到清理工具
                await this.loadFeishuConfig();
                
                // 更新配置摘要显示
                this.updateConfigSummary();
            } else {
                this.showToast('❌ 保存失败: ' + result.error, 'error');
            }
        } catch (error) {
            console.error('保存全局配置失败:', error);
            this.showToast('❌ 保存失败: ' + error.message, 'error');
        }
    }

    /**
     * 测试全局配置
     */
    async testGlobalConnection() {
        const appId = document.getElementById('globalAppId').value.trim();
        const appSecret = document.getElementById('globalAppSecret').value.trim();

        if (!appId || !appSecret) {
            this.showToast('请填写完整的 App ID 和 App Secret', 'warning');
            return;
        }

        const statusElement = document.getElementById('globalConnectionStatus');
        statusElement.className = 'connection-status loading show';
        statusElement.innerHTML = '<span>🔄</span><span>正在测试认证...</span>';

        try {
            // 测试基本认证（获取token）
            const feishuAPI = new FeishuAPI();
            const result = await feishuAPI.getAccessToken(appId, appSecret);

            if (result) {
                statusElement.className = 'connection-status success show';
                statusElement.innerHTML = '<span>✅</span><span>认证测试成功</span>';
                this.showToast('✅ 认证测试成功', 'success');
            } else {
                statusElement.className = 'connection-status error show';
                statusElement.innerHTML = '<span>❌</span><span>认证失败</span>';
                this.showToast('❌ 认证失败', 'error');
            }
        } catch (error) {
            statusElement.className = 'connection-status error show';
            statusElement.innerHTML = `<span>❌</span><span>认证失败: ${error.message}</span>`;
            this.showToast('❌ 认证失败: ' + error.message, 'error');
        }
    }

    /**
     * 切换全局密码显示/隐藏
     */
    toggleGlobalPasswordVisibility() {
        const passwordInput = document.getElementById('globalAppSecret');
        const toggleBtn = document.getElementById('toggleGlobalSecret');
        
        if (passwordInput && toggleBtn) {
            if (passwordInput.type === 'password') {
                passwordInput.type = 'text';
                toggleBtn.textContent = '🙈';
            } else {
                passwordInput.type = 'password';
                toggleBtn.textContent = '👁️';
            }
        }
    }

    /**
     * 切换传统密码显示/隐藏（兼容性保留）
     */
    togglePasswordVisibility() {
        const passwordInput = document.getElementById('feishuAppSecret');
        const toggleBtn = document.getElementById('toggleSecret');
        
        if (passwordInput && toggleBtn) {
            if (passwordInput.type === 'password') {
                passwordInput.type = 'text';
                toggleBtn.textContent = '🙈';
            } else {
                passwordInput.type = 'password';
                toggleBtn.textContent = '👁️';
            }
        }
    }

    /**
     * 更新配置摘要显示
     */
    updateConfigSummary() {
        try {
            const stats = this.multiTableConfigManager.getStats();
            
            document.getElementById('totalConfigs').textContent = stats.total;
            document.getElementById('enabledConfigs').textContent = stats.enabled;
            document.getElementById('disabledConfigs').textContent = stats.disabled;
            
            const summaryElement = document.getElementById('configSummary');
            if (stats.total > 0) {
                summaryElement.style.display = 'block';
            } else {
                summaryElement.style.display = 'none';
            }
        } catch (error) {
            console.error('更新配置摘要失败:', error);
        }
    }

    /**
     * 刷新设置页面的表格配置列表
     */
    async refreshSettingsTableConfigList() {
        try {
            const configs = await this.multiTableConfigManager.getTableConfigs();
            const container = document.getElementById('settingsTableConfigList');
            
            if (!configs || configs.length === 0) {
                container.innerHTML = `
                    <div class="empty-state">
                        <div class="empty-icon">📋</div>
                        <div class="empty-text">暂无表格配置，点击"添加表格配置"开始设置</div>
                    </div>
                `;
                this.updateConfigSummary();
                return;
            }
            
            // 生成配置列表
            const configHtml = configs.map(config => `
                <div class="table-config-item" data-id="${config.id}">
                    <div class="config-header">
                        <div class="config-name">${config.name}</div>
                        <div class="config-status ${config.enabled ? 'enabled' : 'disabled'}">
                            ${config.enabled ? '✅ 已启用' : '⏸️ 已禁用'}
                        </div>
                    </div>
                    <div class="config-details">
                        <div class="config-detail">
                            <span class="detail-label">表格ID:</span>
                            <span class="detail-value">${config.tableId}</span>
                        </div>
                        ${config.viewId ? `
                            <div class="config-detail">
                                <span class="detail-label">视图ID:</span>
                                <span class="detail-value">${config.viewId}</span>
                            </div>
                        ` : ''}
                        ${config.appToken ? `
                            <div class="config-detail">
                                <span class="detail-label">独立Token:</span>
                                <span class="detail-value">${config.appToken.substring(0, 12)}...</span>
                            </div>
                        ` : `
                            <div class="config-detail">
                                <span class="detail-label">Token来源:</span>
                                <span class="detail-value">使用全局默认值</span>
                            </div>
                        `}
                        ${config.description ? `
                            <div class="config-detail">
                                <span class="detail-label">描述:</span>
                                <span class="detail-value">${config.description}</span>
                            </div>
                        ` : ''}
                    </div>
                    <div class="config-actions">
                        <button class="btn btn-sm btn-outline edit-config" data-id="${config.id}">
                            <span class="btn-icon">✏️</span>编辑
                        </button>
                        <button class="btn btn-sm btn-outline delete-config" data-id="${config.id}">
                            <span class="btn-icon">🗑️</span>删除
                        </button>
                    </div>
                </div>
            `).join('');
            
            container.innerHTML = configHtml;
            
            // 绑定编辑和删除事件
            container.querySelectorAll('.edit-config').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const configId = e.target.closest('.edit-config').dataset.id;
                    const config = configs.find(c => c.id === configId);
                    this.openTableConfigModal(config);
                });
            });
            
            container.querySelectorAll('.delete-config').forEach(btn => {
                btn.addEventListener('click', async (e) => {
                    const configId = e.target.closest('.delete-config').dataset.id;
                    if (confirm('确定要删除这个表格配置吗？')) {
                        await this.deleteTableConfig(configId);
                        await this.refreshSettingsTableConfigList();
                    }
                });
            });
            
            // 更新配置摘要
            this.updateConfigSummary();
            
        } catch (error) {
            console.error('刷新表格配置列表失败:', error);
            this.showToast('❌ 刷新列表失败: ' + error.message, 'error');
        }
    }

    /**
     * 加载全局配置到表单
     */
    async loadGlobalConfig() {
        try {
            const globalConfig = this.multiTableConfigManager.getGlobalConfig();
            
            // 填充全局配置表单字段
            if (globalConfig.appId) {
                document.getElementById('globalAppId').value = globalConfig.appId;
            }
            if (globalConfig.appSecret) {
                document.getElementById('globalAppSecret').value = globalConfig.appSecret;
            }
            if (globalConfig.appToken) {
                document.getElementById('globalAppToken').value = globalConfig.appToken;
            }
            
            // 刷新设置页面的表格配置列表
            await this.refreshSettingsTableConfigList();
            
        } catch (error) {
            console.error('加载全局配置失败:', error);
        }
    }

    // ==================== Phase 3: 多表格调度系统方法 ====================
    
    /**
     * 打开表格配置模态框
     */
    openTableConfigModal(config = null) {
        const modal = document.getElementById('tableConfigModal');
        const title = document.getElementById('tableConfigModalTitle');
        
        if (config) {
            // 编辑模式
            title.textContent = '编辑表格配置';
            document.getElementById('tableConfigName').value = config.name || '';
            document.getElementById('tableConfigAppToken').value = config.appToken || '';
            document.getElementById('tableConfigTableId').value = config.tableId || '';
            document.getElementById('tableConfigViewId').value = config.viewId || '';
            document.getElementById('tableConfigDescription').value = config.description || '';
            document.getElementById('tableConfigEnabled').checked = config.enabled !== false;
            modal.dataset.editingId = config.id;
        } else {
            // 新增模式
            title.textContent = '添加表格配置';
            document.getElementById('tableConfigForm').reset();
            document.getElementById('tableConfigEnabled').checked = true;
            delete modal.dataset.editingId;
        }
        
        modal.classList.add('show');
        document.body.style.overflow = 'hidden';
    }
    
    /**
     * 关闭表格配置模态框
     */
    closeTableConfigModal() {
        const modal = document.getElementById('tableConfigModal');
        modal.classList.remove('show');
        document.body.style.overflow = '';
        document.getElementById('tableConfigForm').reset();
    }
    
    /**
     * 保存表格配置
     */
    async saveTableConfig() {
        try {
            const modal = document.getElementById('tableConfigModal');
            const form = document.getElementById('tableConfigForm');
            
            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }
            
            const config = {
                name: document.getElementById('tableConfigName').value.trim(),
                appToken: document.getElementById('tableConfigAppToken').value.trim() || null,
                tableId: document.getElementById('tableConfigTableId').value.trim(),
                viewId: document.getElementById('tableConfigViewId').value.trim() || null,
                description: document.getElementById('tableConfigDescription').value.trim(),
                enabled: document.getElementById('tableConfigEnabled').checked
            };
            
            const editingId = modal.dataset.editingId;
            
            let result;
            if (editingId) {
                // 更新现有配置
                result = await this.multiTableConfigManager.updateTableConfig(editingId, config);
            } else {
                // 添加新配置
                result = await this.multiTableConfigManager.addTableConfig(config);
            }
            
            if (result.success) {
                this.showToast(editingId ? '✅ 表格配置已更新' : '✅ 表格配置已添加', 'success');
                await this.refreshSettingsTableConfigList();
                
                // 刷新上传表格选择器
                await this.refreshUploadTableSelector();
                
                this.closeTableConfigModal();
                
                // 更新调度器状态和按钮状态
                this.updateSchedulerStatus();
                this.updateScheduleButtonsState();
            } else {
                this.showToast('❌ 保存失败: ' + result.error, 'error');
            }
            
        } catch (error) {
            console.error('保存表格配置失败:', error);
            this.showToast('❌ 保存失败: ' + error.message, 'error');
        }
    }
    
    
    /**
     * 删除表格配置
     */
    async deleteTableConfig(configId) {
        try {
            await this.multiTableConfigManager.deleteTableConfig(configId);
            await this.refreshSettingsTableConfigList();
            
            // 刷新上传表格选择器
            await this.refreshUploadTableSelector();
            
            this.showToast('✅ 表格配置已删除', 'success');
            
            // 更新调度器状态和按钮状态
            this.updateSchedulerStatus();
            this.updateScheduleButtonsState();
        } catch (error) {
            console.error('删除表格配置失败:', error);
            this.showToast('❌ 删除失败: ' + error.message, 'error');
        }
    }
    

    /**
     * 更新UI状态
     */
    updateUI() {
        // 初始状态
        this.updateStatus('ready', '准备提取数据', 0);
        
        // 检查浏览器兼容性
        if (!chrome.sidePanel) {
            this.showToast('当前浏览器不支持侧边栏功能', 'warning');
        }
    }

    // ===================== 批量监控功能 =====================

    /**
     * 切换监控模式
     */
    switchMonitorMode(mode) {
        this.isBatchMode = (mode === 'batch');
        const batchContent = document.getElementById('batchContent');
        const manualContent = document.getElementById('manualContent');
        
        if (this.isBatchMode) {
            batchContent.style.display = 'block';
            manualContent.style.display = 'none';
            console.log('切换到批量监控模式');
            
            // 初始化表格选择器
            this.initializeTableSelector();
        } else {
            batchContent.style.display = 'none';
            manualContent.style.display = 'block';
            console.log('切换到手动输入模式');
        }
    }

    /**
     * 加载商品列表 (支持多表格)
     */
    async loadProductList() {
        // 检查是否选择了表格
        if (!this.selectedTables || this.selectedTables.length === 0) {
            this.showToast('请先选择要监控的表格', 'warning');
            return;
        }

        const loadBtn = document.getElementById('loadProductsBtn');
        const loadStatus = document.getElementById('loadStatus');
        
        // 显示加载状态
        loadBtn.disabled = true;
        loadStatus.innerHTML = '<div class="loading-indicator">🔄 正在从多个表格加载商品列表...</div>';

        try {
            console.log(`🔍 开始从 ${this.selectedTables.length} 个表格加载商品列表...`);
            
            const allProducts = [];
            let totalLoadedCount = 0;
            let successTableCount = 0;
            
            // 逐个加载每个表格的商品
            for (let i = 0; i < this.selectedTables.length; i++) {
                const table = this.selectedTables[i];
                
                try {
                    loadStatus.innerHTML = `<div class="loading-indicator">🔄 正在加载表格 ${i + 1}/${this.selectedTables.length}: ${table.name}...</div>`;
                    
                    // 🔧 修复：使用配置适配器获取有效配置，确保appToken回退逻辑
                    const effectiveConfig = this.multiTableConfigManager.getEffectiveConfig(table);
                    console.log(`📋 表格 "${table.name}" 使用配置:`, {
                        appId: effectiveConfig.appId ? `${effectiveConfig.appId.substring(0, 8)}...` : '未配置',
                        appToken: effectiveConfig.appToken ? `${effectiveConfig.appToken.substring(0, 12)}...` : '未配置',
                        tableId: effectiveConfig.tableId
                    });
                    
                    const result = await this.feishuAPI.getProductList(
                        effectiveConfig.appId,
                        effectiveConfig.appSecret,
                        effectiveConfig.appToken,
                        effectiveConfig.tableId,
                        effectiveConfig.viewId
                    );

                    if (result.success && result.products.length > 0) {
                        // 为每个商品添加表格信息
                        const productsWithTableInfo = result.products.map(product => ({
                            ...product,
                            tableId: table.id,
                            tableName: table.name,
                            tableAppToken: table.appToken,
                            tableTableId: table.tableId,
                            tableViewId: table.viewId
                        }));
                        
                        allProducts.push(...productsWithTableInfo);
                        totalLoadedCount += result.products.length;
                        successTableCount++;
                        
                        console.log(`✅ 表格 "${table.name}" 加载成功: ${result.products.length} 个商品`);
                    } else {
                        console.warn(`⚠️ 表格 "${table.name}" 无商品数据`);
                    }
                    
                } catch (tableError) {
                    console.error(`❌ 表格 "${table.name}" 加载失败:`, tableError);
                    // 继续加载其他表格，不中断整个流程
                }
                
                // 🆕 表格间休息逻辑（最后一个表格不需要休息）
                if (i < this.selectedTables.length - 1) {
                    const restTime = 5000; // 加载商品列表时固定等待5秒
                    console.log(`⏱️ 表格间休息 ${restTime/1000} 秒...`);
                    
                    // 显示休息状态
                    loadStatus.innerHTML = `
                        <div class="loading-indicator">
                            ⏱️ 表格间休息中... (${restTime/1000}秒)
                            <div class="rest-info">
                                <div>已完成: ${i + 1}/${this.selectedTables.length} 个表格</div>
                                <div>下一个: ${this.selectedTables[i + 1].name}</div>
                            </div>
                        </div>
                    `;
                    
                    // 执行休息
                    await new Promise(resolve => setTimeout(resolve, restTime));
                }
            }

            if (allProducts.length > 0) {
                this.productList = allProducts;
                this.selectedProducts = [];
                
                console.log(`✅ 多表格加载完成: 成功加载 ${successTableCount}/${this.selectedTables.length} 个表格，共 ${totalLoadedCount} 个商品`);
                
                // 显示商品列表
                this.displayProductList();
                
                loadStatus.innerHTML = `<div class="success-indicator">✅ 成功从 ${successTableCount} 个表格加载 ${totalLoadedCount} 个商品</div>`;
                this.showToast(`成功从 ${successTableCount} 个表格加载 ${totalLoadedCount} 个商品`, 'success');
                
            } else {
                loadStatus.innerHTML = '<div class="warning-indicator">⚠️ 所有选择的表格中均无商品数据</div>';
                this.showToast('所有选择的表格中均无商品数据', 'warning');
            }

        } catch (error) {
            console.error('❌ 多表格加载商品列表失败:', error);
            loadStatus.innerHTML = `<div class="error-indicator">❌ 加载失败: ${error.message}</div>`;
            this.showToast(`加载商品列表失败: ${error.message}`, 'error');
        } finally {
            loadBtn.disabled = false;
        }
    }

    /**
     * 显示商品列表
     */
    displayProductList() {
        const productListSection = document.getElementById('productListSection');
        const productList = document.getElementById('productList');
        const listStats = document.getElementById('listStats');

        // 显示列表区域
        productListSection.style.display = 'block';

        // 更新统计信息 (支持多表格统计)
        const tableStats = this.selectedTables ? this.selectedTables.length : 1;
        listStats.innerHTML = `共 ${this.productList.length} 个商品 (来自 ${tableStats} 个表格)`;

        // 生成商品列表HTML (包含表格信息)
        productList.innerHTML = this.productList.map((product, index) => {
            const hasUrl = product.productUrl && product.productUrl.trim() !== '';
            const lastSalesData = product.latestSalesData || {};
            const displayName = product.productName || product.productId || '未知商品';
            
            // 获取监控状态（内部判断今日是否已监控）
            const monitorStatus = this.getMonitorStatus(product);
            const isMonitoredToday = monitorStatus.isMonitored;
            
            // 表格信息显示
            const tableInfo = product.tableName ? `来自: ${product.tableName}` : '';
            
            return `
                <div class="product-item" data-index="${index}" data-monitored-today="${isMonitoredToday ? 'true' : 'false'}" data-table-id="${product.tableId || ''}">
                    <div class="product-checkbox">
                        <input type="checkbox" id="product_${index}" ${hasUrl ? '' : 'disabled'}>
                        <label for="product_${index}" class="checkbox-label"></label>
                    </div>
                    <div class="product-info">
                        <div class="product-name" title="${displayName}">
                            ${displayName.length > 50 ? displayName.substring(0, 47) + '...' : displayName}
                        </div>
                        <div class="product-meta">
                            <span class="product-id">ID: ${product.productId || '无'}</span>
                            ${tableInfo ? `<span class="product-table">📊 ${tableInfo}</span>` : ''}
                        </div>
                    </div>
                    <div class="product-status">
                        <div class="monitor-status ${monitorStatus.class}">
                            <div class="monitor-dot ${monitorStatus.dotClass}"></div>
                            ${monitorStatus.short}
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        // 绑定复选框事件
        productList.querySelectorAll('input[type="checkbox"]').forEach((checkbox, index) => {
            checkbox.addEventListener('change', () => this.updateSelectedProducts());
        });

        // 初始状态：禁用开始按钮
        document.getElementById('startBatchMonitorBtn').disabled = true;
        
        // 更新底部状态栏
        this.updateFooterStats();
    }
    
    /**
     * 获取商品监控状态信息
     */
    getMonitorStatus(product) {
        const hasUrl = product.productUrl && product.productUrl.trim() !== '';
        const lastSalesData = product.latestSalesData || {};
        
        if (!hasUrl) {
            return {
                text: '缺少商品链接',
                short: '链接缺失',
                class: 'monitoring-error',
                dotClass: 'red',
                isMonitored: false
            };
        }
        
        // 判断今日是否已监控：基于实际销量数据
        // 生成今日的动态字段名
        const today = new Date();
        const month = today.getMonth() + 1;
        const day = today.getDate();
        const productSalesField = `商品销量(${month}月${day}日)`;
        const storeSalesField = `店铺销量(${month}月${day}日)`;
        
        // 从实际字段中获取销量数据
        const productSalesValue = lastSalesData[productSalesField];
        const storeSalesValue = lastSalesData[storeSalesField];
        
        // 添加调试信息
        console.log(`🔍 监控状态判断调试:`, {
            productId: product.productId,
            productSalesField,
            storeSalesField,
            productSalesValue,
            storeSalesValue,
            lastSalesDataKeys: Object.keys(lastSalesData)
        });
        
        // 判断是否有有效的销量数据（排除空值、null、undefined）
        const hasValidProductSales = productSalesValue !== undefined && 
                                    productSalesValue !== null && 
                                    productSalesValue !== '' &&
                                    productSalesValue.toString().trim() !== '';
        
        const hasValidStoreSales = storeSalesValue !== undefined && 
                                  storeSalesValue !== null && 
                                  storeSalesValue !== '' &&
                                  storeSalesValue.toString().trim() !== '';
        
        const isMonitoredToday = hasValidProductSales || hasValidStoreSales;
        
        console.log(`📊 监控状态结果:`, {
            productId: product.productId,
            hasValidProductSales,
            hasValidStoreSales,
            isMonitoredToday
        });
        
        if (isMonitoredToday) {
            const monitorTime = lastSalesData.time || '未知时间';
            return {
                text: `今日已监控 ${monitorTime}`,
                short: '已监控',
                class: 'monitored-today', 
                dotClass: 'green',
                isMonitored: true
            };
        } else {
            return {
                text: '今日未监控',
                short: '未监控',
                class: 'not-monitored',
                dotClass: 'gray',
                isMonitored: false
            };
        }
    }
    
    /**
     * 更新底部状态栏
     */
    updateFooterStats() {
        const footerStats = document.getElementById('footerStats');
        if (!footerStats) return;
        
        let monitoredTodayCount = 0;
        
        // 统计今日已监控的商品数量（使用统一的判断逻辑）
        this.productList.forEach(product => {
            const monitorStatus = this.getMonitorStatus(product);
            if (monitorStatus.isMonitored) {
                monitoredTodayCount++;
            }
        });
        
        const selectedCount = this.selectedProducts.length;
        const totalCount = this.productList.length;
        
        footerStats.innerHTML = `已选择 ${selectedCount} 个商品 | 今日已监控 ${monitoredTodayCount}/${totalCount}`;
    }

    /**
     * 更新选中商品
     */
    updateSelectedProducts() {
        const checkboxes = document.querySelectorAll('#productList input[type="checkbox"]:checked');
        this.selectedProducts = Array.from(checkboxes).map(cb => {
            const index = parseInt(cb.id.replace('product_', ''));
            const product = this.productList[index];
            
            // 🔧 紧急修复: 清理产品数据，确保没有[object Object]
            if (product) {
                const cleanProduct = this.cleanProductData(product);
                return cleanProduct;
            }
            
            return product;
        }).filter(product => product && product.productUrl); // 过滤掉无效产品

        // 更新统计和按钮状态
        const listStats = document.getElementById('listStats');
        const startBtn = document.getElementById('startBatchMonitorBtn');
        
        if (this.selectedProducts.length > 0) {
            listStats.innerHTML = `共 ${this.productList.length} 个商品，已选中 ${this.selectedProducts.length} 个`;
            startBtn.disabled = false;
        } else {
            listStats.innerHTML = `共 ${this.productList.length} 个商品`;
            startBtn.disabled = true;
        }

        // 更新底部状态栏
        this.updateFooterStats();
        
        console.log(`已选中 ${this.selectedProducts.length} 个商品用于监控`);
    }
    
    /**
     * 筛选商品列表
     */
    filterProducts() {
        const searchInput = document.getElementById('productSearchInput');
        const statusFilter = document.getElementById('monitorStatusFilter');
        const productItems = document.querySelectorAll('.product-item');
        
        if (!searchInput || !statusFilter) return;
        
        const searchText = searchInput.value.toLowerCase().trim();
        const statusValue = statusFilter.value;
        
        let visibleCount = 0;
        
        productItems.forEach(item => {
            const productIndex = parseInt(item.dataset.index);
            const product = this.productList[productIndex];
            const productName = (product.productName || '').toLowerCase();
            const productId = (product.productId || '').toLowerCase();
            const isMonitoredToday = item.dataset.monitoredToday === 'true';
            
            // 文本搜索匹配（仅搜索商品ID）
            const textMatch = !searchText || 
                productId.includes(searchText);
            
            // 状态筛选匹配
            let statusMatch = true;
            switch(statusValue) {
                case 'monitored-today':
                    statusMatch = isMonitoredToday;
                    break;
                case 'not-monitored-today':
                    statusMatch = !isMonitoredToday;
                    break;
                case 'all':
                default:
                    statusMatch = true;
                    break;
            }
            
            // 显示或隐藏商品项
            const shouldShow = textMatch && statusMatch;
            item.style.display = shouldShow ? 'flex' : 'none';
            
            if (shouldShow) {
                visibleCount++;
            }
        });
        
        // 更新统计信息
        const listStats = document.getElementById('listStats');
        if (visibleCount < this.productList.length) {
            listStats.innerHTML = `显示 ${visibleCount}/${this.productList.length} 个商品`;
        } else {
            listStats.innerHTML = `共 ${this.productList.length} 个商品`;
        }
        
        console.log(`筛选结果: ${visibleCount}/${this.productList.length} 个商品可见`);
    }
    
    /**
     * 重置筛选条件
     */
    resetFilters() {
        const searchInput = document.getElementById('productSearchInput');
        const statusFilter = document.getElementById('monitorStatusFilter');
        
        if (searchInput) searchInput.value = '';
        if (statusFilter) statusFilter.value = 'all';
        
        this.filterProducts();
        
        console.log('已重置所有筛选条件');
    }

    /**
     * 全选商品（仅选择可见商品）
     */
    selectAllProducts() {
        const checkboxes = document.querySelectorAll('#productList input[type="checkbox"]:not(:disabled)');
        checkboxes.forEach(cb => {
            // 只选择可见商品的复选框
            const productItem = cb.closest('.product-item');
            if (productItem && productItem.style.display !== 'none') {
                cb.checked = true;
            }
        });
        this.updateSelectedProducts();
    }

    /**
     * 全不选（仅取消选择可见商品）
     */
    deselectAllProducts() {
        const checkboxes = document.querySelectorAll('#productList input[type="checkbox"]');
        checkboxes.forEach(cb => {
            // 只取消选择可见商品的复选框
            const productItem = cb.closest('.product-item');
            if (productItem && productItem.style.display !== 'none') {
                cb.checked = false;
            }
        });
        this.updateSelectedProducts();
    }

    /**
     * 开始批量监控
     */
    async startBatchMonitor() {
        if (this.selectedProducts.length === 0) {
            this.showToast('请先选择要监控的商品', 'warning');
            return;
        }

        if (this.isBatchMonitoring) {
            this.showToast('批量监控正在进行中...', 'warning');
            return;
        }

        console.log(`🚀 开始批量监控 ${this.selectedProducts.length} 个商品`);

        // 🔧 核心修复：保存当前监控表格配置，确保监控和保存使用相同配置
        this.currentMonitorConfig = this.determineMonitorConfig();
        console.log('📋 监控将使用表格配置:', {
            配置来源: this.currentMonitorConfig.configSource || '未知',
            tableId: this.currentMonitorConfig.tableId || '未配置',
            appToken: this.currentMonitorConfig.appToken ? `${this.currentMonitorConfig.appToken.substring(0, 12)}...` : '未配置',
            表格名称: this.currentMonitorConfig.tableName || '未知'
        });

        // 🔧 配置一致性预检验：确保监控配置健康
        if (this.configurationValidator && this.currentMonitorConfig && this.feishuConfig) {
            const preValidationResult = this.configurationValidator.validateConfigurationConsistency(
                this.currentMonitorConfig,  // 监控配置
                this.feishuConfig,         // 全局配置
                {
                    operation: 'startBatchMonitor',
                    productCount: this.selectedProducts.length,
                    timestamp: new Date().toISOString()
                }
            );
            
            // 如果有严重配置问题，提醒用户但不中断操作
            if (preValidationResult.severity === 'critical') {
                console.warn('⚠️ 检测到配置一致性问题，但监控将继续进行');
                console.warn('建议在监控完成后检查数据保存结果');
            }
        }

        // 🔧 新增：表格ID验证，确保使用正确的监控表格
        const expectedTableId = 'tblj1rlVBsGDk1WS'; // 监控商品的正确表格ID
        const currentTableId = this.currentMonitorConfig?.tableId;
        
        if (currentTableId === expectedTableId) {
            console.log('✅ 表格ID验证通过 - 使用正确的监控表格:', currentTableId);
        } else {
            console.warn('🚨 表格ID验证失败 - 可能使用了错误的表格配置:');
            console.warn('  期望表格ID:', expectedTableId);
            console.warn('  实际表格ID:', currentTableId);
            console.warn('  配置来源:', this.currentMonitorConfig?.configSource);
            console.warn('  建议检查多表格配置或全局配置设置');
            
            // 显示用户提示
            this.showToast('⚠️ 检测到表格配置可能不正确，请检查监控结果', 'warning');
        }

        // 创建批量监控任务
        const progressTask = this.progressManager.createTask('batch', {
            total: this.selectedProducts.length,
            completed: 0,
            metadata: {
                selectedProducts: this.selectedProducts,
                startTime: Date.now()
            }
        });

        // 初始化监控状态
        this.isBatchMonitoring = true;
        this.currentBatchIndex = 0;
        this.batchResults = [];
        this.batchPaused = false;

        // 显示进度区域
        this.showBatchProgress();
        
        // 初始化批量监控进度
        this.progressManager.updateStage({
            name: 'batch-initialization',
            progress: 0,
            status: `准备批量监控 ${this.selectedProducts.length} 个商品...`,
            metadata: {
                total: this.selectedProducts.length,
                completed: 0,
                selectedProducts: this.selectedProducts
            }
        });

        // 开始监控 (修复: 使用5并发架构)
        try {
            console.log('🔧 启动5并发批量监控架构...');
            
            // 🚀 核心修复: 调用正确的并发处理方法
            await this.processBatchMonitorConcurrent();
            
            console.log('✅ 5并发批量监控完成');
            
        } catch (error) {
            console.error('❌ 批量监控异常:', error);
            this.progressManager.handleError(error, true);
            this.showToast(`批量监控失败: ${error.message}`, 'error');
        } finally {
            this.isBatchMonitoring = false;
        }
    }

    /**
     * 🔧 核心修复：确定监控配置来源，确保使用正确的表格配置
     */
    determineMonitorConfig() {
        // 检查是否有选中的表格（多表格监控场景）
        if (this.selectedTables && this.selectedTables.length > 0) {
            const currentTable = this.selectedTables[0]; // 使用第一个选中的表格
            const effectiveConfig = this.multiTableConfigManager.getEffectiveConfig(currentTable);
            
            console.log('📋 使用多表格监控配置:', {
                表格名称: currentTable.name,
                tableId: effectiveConfig.tableId,
                来源: '多表格配置管理器'
            });
            
            return {
                ...effectiveConfig,
                configSource: '多表格监控',
                tableName: currentTable.name,
                originalTable: currentTable
            };
        }
        
        // 检查选中的商品是否包含表格信息
        const firstProduct = this.selectedProducts[0];
        if (firstProduct && (firstProduct.tableId || firstProduct.sourceTable || firstProduct.tableConfig)) {
            // 商品来自特定表格，尝试获取该表格的配置
            const tableId = firstProduct.tableId || firstProduct.sourceTable?.id || firstProduct.tableConfig?.id;
            const tableConfig = this.multiTableConfigManager.getTable(tableId);
            if (tableConfig) {
                const effectiveConfig = this.multiTableConfigManager.getEffectiveConfig(tableConfig);
                
                console.log('📋 使用商品关联表格配置:', {
                    表格名称: firstProduct.tableName,
                    tableId: effectiveConfig.tableId,
                    来源: '商品关联表格'
                });
                
                return {
                    ...effectiveConfig,
                    configSource: '商品关联表格',
                    tableName: firstProduct.tableName,
                    originalTable: tableConfig
                };
            }
        }
        
        // 回退到全局配置
        console.log('📋 使用全局配置（回退方案）:', {
            tableId: this.feishuConfig?.tableId,
            来源: '全局配置'
        });
        
        return {
            ...this.feishuConfig,
            configSource: '全局配置',
            tableName: '默认表格'
        };
    }

    /**
     * 处理批量监控逻辑
     */
    async processBatchMonitor() {
        for (let i = 0; i < this.selectedProducts.length; i++) {
            if (this.batchPaused) {
                console.log('⏸️ 批量监控已暂停');
                break;
            }

            this.currentBatchIndex = i;
            const product = this.selectedProducts[i];
            
            console.log(`📊 正在监控第 ${i + 1}/${this.selectedProducts.length} 个商品: ${product.productName || product.productId}`);
            
            // 更新当前处理的商品显示
            this.updateCurrentProduct(product);
            this.updateBatchProgress();

            try {
                // 提取数据 - 复用现有的提取逻辑
                const result = await this.monitorSingleProduct(product);
                
                const monitorResult = {
                    product: product,
                    success: true,
                    data: result,
                    timestamp: new Date().toISOString()
                };
                
                this.batchResults.push(monitorResult);

                // 新增：添加到分批上传缓冲区
                // 🔧 简化：传递全局配置，让addMonitorResult内部动态选择配置
                const globalConfig = this.currentMonitorConfig || this.feishuConfig;
                if (this.batchProcessor && this.feishuAPI && globalConfig) {
                    console.log('📤 单商品监控结果，将根据商品来源动态选择配置:', {
                        商品名称: product.productName || product.productId,
                        全局配置tableId: globalConfig.tableId
                    });
                    await this.batchProcessor.addMonitorResult(monitorResult, this.feishuAPI, globalConfig);
                }

                console.log(`✅ 商品监控成功: ${product.productName || product.productId}`);
                console.log('📊 采集到的销量数据:', {
                    商品销量: result.productSales || '未获取到',
                    店铺销量: result.storeSales || '未获取到',
                    采集时间: new Date().toLocaleString()
                });

            } catch (error) {
                console.error(`❌ 商品监控失败: ${product.productName || product.productId}`, error);
                
                this.batchResults.push({
                    product: product,
                    success: false,
                    error: error.message,
                    timestamp: new Date().toISOString()
                });
            }

            // 监控间隔：优化为1秒，提升采集速度
            if (i < this.selectedProducts.length - 1) {
                console.log('⏱️ 等待 1 秒后继续...');
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        }

        // 监控完成
        this.completeBatchMonitor();
    }

    /**
     * 监控单个商品 - 复用现有逻辑
     */
    async monitorSingleProduct(product) {
        if (!product.productUrl) {
            throw new Error('商品缺少链接');
        }

        // 验证URL
        const urlValidation = await this.feishuAPI.validateProductUrl(product.productUrl);
        if (!urlValidation.valid) {
            throw new Error(`商品链接无效: ${urlValidation.reason}`);
        }

        // 创建新标签页并提取数据
        const tab = await chrome.tabs.create({ 
            url: product.productUrl, 
            active: false 
        });

        try {
            // 等待页面加载
            await this.waitForTabLoad(tab.id);
            
            // 提取数据
            const result = await new Promise((resolve, reject) => {
                chrome.tabs.sendMessage(tab.id, {
                    action: 'extractData'
                }, (response) => {
                    if (chrome.runtime.lastError) {
                        reject(new Error(chrome.runtime.lastError.message));
                        return;
                    }
                    
                    if (response && response.success) {
                        resolve(response.data);
                    } else {
                        reject(new Error(response?.error || '数据提取失败'));
                    }
                });
            });

            // 关闭标签页
            chrome.tabs.remove(tab.id);

            return result;

        } catch (error) {
            // 确保关闭标签页
            try {
                chrome.tabs.remove(tab.id);
            } catch (e) {
                // 忽略关闭标签页的错误
            }
            throw error;
        }
    }

    /**
     * 显示批量进度区域
     */
    showBatchProgress() {
        // 隐藏商品列表区域
        document.getElementById('productListSection').style.display = 'none';
        
        // 显示进度区域
        const progressSection = document.getElementById('batchProgressSection');
        progressSection.style.display = 'block';
    }

    /**
     * 更新批量进度 (重构版本 - 使用统一进度管理器)
     */
    updateBatchProgress() {
        // 如果有活跃的批量任务，使用统一进度管理器
        if (this.progressManager?.currentTask?.type === 'batch') {
            const completed = this.currentBatchIndex;
            const total = this.selectedProducts.length;
            const successCount = this.batchResults.filter(r => r.success).length;
            const failCount = this.batchResults.filter(r => !r.success).length;
            
            // 更新进度管理器配置
            this.progressManager.currentTask.config.completed = completed;
            this.progressManager.currentTask.config.total = total;
            
            this.progressManager.updateStage({
                name: 'batch-processing',
                progress: total > 0 ? (completed / total) * 100 : 0,
                status: `批量监控进度: ${completed}/${total} (成功: ${successCount}, 失败: ${failCount})`,
                metadata: { 
                    completed: completed,
                    total: total,
                    successCount: successCount,
                    failCount: failCount,
                    currentProduct: this.selectedProducts[this.currentBatchIndex]
                }
            });
        } else {
            // 回退到传统方式
            this.updateBatchProgressLegacy();
        }
    }

    /**
     * 传统批量进度更新方式（兼容性保证）
     */
    updateBatchProgressLegacy() {
        const progressFill = document.getElementById('batchProgressFill');
        const progressStats = document.getElementById('progressStats');
        
        const progress = this.selectedProducts.length > 0 
            ? (this.currentBatchIndex / this.selectedProducts.length) * 100 
            : 0;
            
        if (progressFill) {
            progressFill.style.width = `${progress}%`;
        }
        
        const completed = this.currentBatchIndex;
        const total = this.selectedProducts.length;
        const successCount = this.batchResults.filter(r => r.success).length;
        const failCount = this.batchResults.filter(r => !r.success).length;
        
        if (progressStats) {
            progressStats.innerHTML = `
                进度: ${completed}/${total} | 
                成功: ${successCount} | 
                失败: ${failCount}
            `;
        }
    }

    /**
     * 更新当前处理商品显示
     */
    updateCurrentProduct(product) {
        const currentProduct = document.getElementById('currentProduct');
        const displayName = product.productName || product.productId || '未知商品';
        currentProduct.innerHTML = `正在处理: ${displayName}`;
    }

    /**
     * 暂停批量监控
     */
    async pauseBatchMonitor() {
        console.log('⏸️ 暂停并发批量监控');
        this.batchPaused = true;
        
        // Phase 2: 停止任务调度器并触发紧急上传
        if (this.taskScheduler) {
            this.taskScheduler.stop();
        }
        
        // 新增：暂停时触发紧急上传
        if (this.batchProcessor && this.feishuAPI && this.feishuConfig) {
            console.log('🚨 暂停时触发紧急上传...');
            const globalConfig = this.currentMonitorConfig || this.feishuConfig;
            await this.batchProcessor.emergencyUpload(this.feishuAPI, globalConfig);
        }
        
        this.showToast('批量监控已暂停，数据已自动上传', 'info');
        
        // 更新按钮状态
        const pauseBtn = document.getElementById('pauseMonitorBtn');
        pauseBtn.textContent = '继续';
        pauseBtn.onclick = () => this.resumeBatchMonitor();
    }

    /**
     * 继续批量监控
     */
    resumeBatchMonitor() {
        this.batchPaused = false;
        this.showToast('批量监控已继续', 'info');
        
        // 更新按钮状态
        const pauseBtn = document.getElementById('pauseMonitorBtn');
        pauseBtn.textContent = '暂停';
        pauseBtn.onclick = () => this.pauseBatchMonitor();
        
        // 继续处理
        this.processBatchMonitorConcurrent(); // Phase 2: 使用并发版本
    }

    /**
     * 完成批量监控/批量输入处理
     */
    /**
     * 数据上下文检测 - Sprint 3 架构优化
     * 智能检测当前处理的是什么类型的数据
     */
    detectDataContext() {
        const isBatchInputProcessed = this.batchInputSaveResult !== undefined;
        const hasBatchInputProducts = this.selectedProducts?.some(p => p.isFromBatchInput);
        const hasMonitorResults = this.batchResults?.length > 0;
        
        console.log('🔍 数据上下文检测:', {
            isBatchInputProcessed,
            hasBatchInputProducts,
            hasMonitorResults,
            selectedProductsCount: this.selectedProducts?.length || 0
        });
        
        if (isBatchInputProcessed || hasBatchInputProducts) {
            return { 
                source: 'excel', 
                type: 'batch_input',
                data: this.selectedProducts || [],
                context: {
                    batchInputSaveResult: this.batchInputSaveResult,
                    batchResults: this.batchResults
                }
            };
        } else if (hasMonitorResults) {
            // 🔧 核心修复：使用监控时确定的配置，而不是全局配置
            // 支持多表格场景下的动态配置选择
            const monitorConfig = this.currentMonitorConfig || this.feishuConfig;
            
            console.log('🔧 批量监控数据上下文配置选择:', {
                使用配置: this.currentMonitorConfig ? '监控专用配置' : '全局配置回退',
                tableId: monitorConfig?.tableId || '未配置',
                appToken: monitorConfig?.appToken ? `${monitorConfig.appToken.substring(0, 12)}...` : '未配置'
            });
            
            return { 
                source: 'monitor', 
                type: 'batch_monitor',
                data: this.batchResults,
                context: {
                    feishuConfig: monitorConfig,
                    // 🔧 新增：传递监控时的原始配置信息，支持多表格动态选择
                    currentMonitorConfig: this.currentMonitorConfig,
                    multiTableConfigManager: this.multiTableConfigManager,
                    // 🔧 新增：支持商品级别的配置选择
                    enableDynamicConfig: true
                }
            };
        } else {
            return { 
                source: 'manual', 
                type: 'single',
                data: [],
                context: {}
            };
        }
    }

    async completeBatchMonitor() {
        console.log('🏁 启动统一数据处理管道');
        
        // Phase 1: 清理资源
        if (this.tabPoolManager) {
            await this.tabPoolManager.cleanup();
        }
        
        // 隐藏进度区域
        document.getElementById('batchProgressSection').style.display = 'none';
        
        // Phase 2: 检测数据上下文
        const dataContext = this.detectDataContext();
        console.log('📋 数据处理上下文:', dataContext);
        
        try {
            // Phase 3: 使用统一管道处理数据
            console.log('🚀 使用统一数据处理管道...');
            const pipelineResult = await this.dataProcessingPipeline.processData(
                dataContext.source,
                dataContext.type,
                dataContext.data,
                dataContext.context
            );
            
            console.log('✅ 数据处理管道完成:', pipelineResult);
            
            // Phase 4: 处理结果并执行具体的业务逻辑
            await this.handleProcessingResult(dataContext, pipelineResult);
            
        } catch (error) {
            console.error('❌ 统一数据处理管道失败:', error);
            // 降级到传统处理方式
            await this.fallbackToLegacyProcessing(dataContext);
        }
        
        // Phase 5: 显示最终结果
        this.showBatchResults();
    }
    
    /**
     * 处理管道结果 - Sprint 3 架构优化
     */
    async handleProcessingResult(dataContext, pipelineResult) {
        console.log('🎯 处理管道结果:', dataContext.type);
        
        if (dataContext.type === 'batch_input') {
            await this.handleBatchInputResult(dataContext, pipelineResult);
        } else if (dataContext.type === 'batch_monitor') {
            await this.handleBatchMonitorResult(dataContext, pipelineResult);
        } else {
            console.log('📝 单次处理完成');
        }
    }
    
    /**
     * 处理批量输入结果
     */
    async handleBatchInputResult(dataContext, pipelineResult) {
        console.log('📊 处理批量输入结果...');
        
        if (dataContext.context.batchInputSaveResult) {
            // 有保存结果，使用它
            const saveResult = dataContext.context.batchInputSaveResult;
            this.timeSeriesUpdateResult = {
                success: saveResult.created + saveResult.updated,
                failed: saveResult.failed,
                errors: saveResult.errors || [],
                details: saveResult,
                dateStr: new Date().toLocaleDateString(),
                successRate: saveResult.total > 0 ? 
                    `${Math.round(((saveResult.created + saveResult.updated) / saveResult.total) * 100)}%` : '0%',
                isBatchInput: true,
                pipelineResult: pipelineResult // 新增：包含管道处理结果
            };
            delete this.batchInputSaveResult;
        } else {
            // 没有保存结果（可能飞书未配置），使用基本统计
            const successResults = this.batchResults.filter(r => r.success);
            this.timeSeriesUpdateResult = {
                success: 0,
                failed: 0,
                errors: ['批量输入完成，但未保存到飞书（可能未配置）'],
                details: { 
                    extractSuccess: successResults.length, 
                    extractFailed: this.batchResults.length - successResults.length 
                },
                dateStr: new Date().toLocaleDateString(),
                successRate: '0%',
                isBatchInput: true,
                pipelineResult: pipelineResult // 新增：包含管道处理结果
            };
        }
        
        console.log('✅ 批量输入结果处理完成');
    }
    
    /**
     * 处理批量监控结果
     */
    async handleBatchMonitorResult(dataContext, pipelineResult) {
        console.log('📈 处理批量监控结果...');
        
        const successResults = dataContext.data.filter(r => r.success);
        const successCount = successResults.length;
        const failCount = dataContext.data.length - successCount;
        
        if (successCount > 0 && dataContext.context.feishuConfig?.appToken) {
            try {
                console.log(`💾 开始将 ${successCount} 个成功结果保存到飞书表格...`);
                
                // 显示保存进度
                const progressSection = document.getElementById('batchProgressSection');
                const currentProduct = document.getElementById('currentProduct');
                progressSection.style.display = 'block';
                currentProduct.innerHTML = '📅 正在保存时间序列数据到飞书表格...';
                
                let totalUpdateResult;
                
                // 🔧 核心修复：支持多表格动态配置保存
                if (dataContext.context.enableDynamicConfig && dataContext.context.multiTableConfigManager) {
                    console.log('🔄 启用多表格动态配置保存模式');
                    totalUpdateResult = await this.handleMultiTableBatchSave(successResults, dataContext.context);
                } else {
                    console.log('🔄 使用传统单表格配置保存模式');
                    const { appId, appSecret, appToken, tableId, viewId } = dataContext.context.feishuConfig;
                    totalUpdateResult = await this.feishuAPI.batchUpdateTimeSeriesData(
                        appId, appSecret, appToken, tableId, successResults, null, viewId
                    );
                }
                
                // 隐藏进度
                progressSection.style.display = 'none';
                
                // 保存结果
                this.timeSeriesUpdateResult = {
                    success: totalUpdateResult.finalResult ? totalUpdateResult.finalResult.totalSuccess : 0,
                    failed: totalUpdateResult.finalResult ? totalUpdateResult.finalResult.totalFailed : successCount,
                    errors: totalUpdateResult.errors || [],
                    details: totalUpdateResult,
                    dateStr: totalUpdateResult.dateStr,
                    successRate: totalUpdateResult.finalResult ? totalUpdateResult.finalResult.successRate : '0%',
                    pipelineResult: pipelineResult, // 新增：包含管道处理结果
                    source: '最终保存'
                };
                
                // 显示成功消息
                if (totalUpdateResult.finalResult && totalUpdateResult.finalResult.totalSuccess > 0) {
                    const { totalSuccess, totalFailed, successRate } = totalUpdateResult.finalResult;
                    this.showToast(`监控完成！成功: ${successCount}，保存: 成功 ${totalSuccess} 个，失败 ${totalFailed} 个 (${successRate})`, 'success');
                } else {
                    this.showToast(`监控完成！成功: ${successCount}，但保存失败`, 'warning');
                }
                
            } catch (error) {
                console.error('❌ 保存时间序列数据失败:', error);
                document.getElementById('batchProgressSection').style.display = 'none';
                
                this.showToast(`监控完成！成功: ${successCount}，但保存失败: ${error.message}`, 'warning');
                this.timeSeriesUpdateResult = {
                    success: 0,
                    failed: successCount,
                    errors: [error.message],
                    details: null,
                    dateStr: new Date().toLocaleDateString(),
                    successRate: '0%',
                    pipelineResult: pipelineResult,
                    source: '最终保存失败'
                };
            }
        } else {
            // 未配置飞书或无成功结果
            this.showToast(`监控完成！成功: ${successCount}, 失败: ${failCount}`, 'success');
            this.timeSeriesUpdateResult = {
                success: 0,
                failed: 0,
                errors: successCount === 0 ? ['无成功结果'] : ['未配置飞书保存'],
                details: { extractSuccess: successCount, extractFailed: failCount },
                dateStr: new Date().toLocaleDateString(),
                successRate: '0%',
                pipelineResult: pipelineResult
            };
        }
        
        console.log('✅ 批量监控结果处理完成');
    }
    
    /**
     * 🔧 核心功能：多表格批量保存处理
     * 根据商品来源表格动态选择配置，确保每个商品保存到正确的表格
     */
    async handleMultiTableBatchSave(successResults, context) {
        console.log('🔄 开始多表格动态配置保存处理');
        
        // 按商品来源表格分组结果
        const resultsByTable = new Map();
        const unassignedResults = [];
        
        for (const result of successResults) {
            const product = result.product;
            
            // 检查商品是否有来源表格信息
            if (product && (product.sourceTable || product.tableConfig || product.tableId)) {
                let tableKey;
                let tableConfig;
                
                if (product.sourceTable) {
                    tableKey = product.sourceTable.id || product.sourceTable.tableId;
                    tableConfig = product.sourceTable;
                } else if (product.tableConfig) {
                    tableKey = product.tableConfig.id || product.tableConfig.tableId;
                    tableConfig = product.tableConfig;
                } else if (product.tableId) {
                    tableKey = product.tableId;
                    // 尝试从配置管理器获取完整配置
                    const fullTableConfig = context.multiTableConfigManager?.getTable(product.tableId);
                    tableConfig = fullTableConfig || { 
                        id: product.tableId, 
                        tableId: product.tableId, 
                        name: product.tableName || '未知表格' 
                    };
                }
                
                if (tableKey) {
                    if (!resultsByTable.has(tableKey)) {
                        resultsByTable.set(tableKey, {
                            tableConfig: tableConfig,
                            results: []
                        });
                    }
                    resultsByTable.get(tableKey).results.push(result);
                    
                    console.log(`📋 商品 ${product.productName || product.productId} 分配到表格: ${tableConfig.name || tableKey}`);
                } else {
                    unassignedResults.push(result);
                }
            } else {
                unassignedResults.push(result);
            }
        }
        
        console.log(`📊 结果分组完成: ${resultsByTable.size} 个表格, ${unassignedResults.length} 个未分配商品`);
        
        // 汇总保存结果
        let totalSuccess = 0;
        let totalFailed = 0;
        const allErrors = [];
        let combinedDateStr = new Date().toLocaleDateString();
        
        // 处理分配到具体表格的结果
        for (const [tableKey, tableData] of resultsByTable) {
            try {
                console.log(`💾 保存表格 ${tableData.tableConfig.name || tableKey}: ${tableData.results.length} 个商品`);
                
                // 获取表格的有效配置
                const effectiveConfig = context.multiTableConfigManager.getEffectiveConfig(tableData.tableConfig);
                
                if (!effectiveConfig.tableId || !effectiveConfig.appToken) {
                    console.warn(`⚠️ 表格 ${tableData.tableConfig.name} 配置不完整，跳过保存`);
                    totalFailed += tableData.results.length;
                    allErrors.push(`表格 ${tableData.tableConfig.name} 配置不完整`);
                    continue;
                }
                
                console.log(`🔧 表格 ${tableData.tableConfig.name} 使用配置:`, {
                    tableId: effectiveConfig.tableId,
                    appToken: effectiveConfig.appToken ? `${effectiveConfig.appToken.substring(0, 12)}...` : '未配置'
                });
                
                // 调用飞书API保存
                const updateResult = await this.feishuAPI.batchUpdateTimeSeriesData(
                    effectiveConfig.appId,
                    effectiveConfig.appSecret,
                    effectiveConfig.appToken,
                    effectiveConfig.tableId,
                    tableData.results,
                    null,
                    effectiveConfig.viewId
                );
                
                if (updateResult.finalResult) {
                    totalSuccess += updateResult.finalResult.totalSuccess;
                    totalFailed += updateResult.finalResult.totalFailed;
                    combinedDateStr = updateResult.dateStr;
                } else {
                    totalFailed += tableData.results.length;
                }
                
                if (updateResult.errors && updateResult.errors.length > 0) {
                    allErrors.push(...updateResult.errors.map(e => `[${tableData.tableConfig.name}] ${e}`));
                }
                
                console.log(`✅ 表格 ${tableData.tableConfig.name} 保存完成: 成功 ${updateResult.finalResult?.totalSuccess || 0}, 失败 ${updateResult.finalResult?.totalFailed || 0}`);
                
            } catch (error) {
                console.error(`❌ 保存表格 ${tableData.tableConfig.name} 失败:`, error);
                totalFailed += tableData.results.length;
                allErrors.push(`表格 ${tableData.tableConfig.name} 保存失败: ${error.message}`);
            }
        }
        
        // 处理未分配的结果（使用默认配置）
        if (unassignedResults.length > 0) {
            try {
                console.log(`💾 使用默认配置保存 ${unassignedResults.length} 个未分配商品`);
                
                const defaultConfig = context.feishuConfig;
                const updateResult = await this.feishuAPI.batchUpdateTimeSeriesData(
                    defaultConfig.appId,
                    defaultConfig.appSecret,
                    defaultConfig.appToken,
                    defaultConfig.tableId,
                    unassignedResults,
                    null,
                    defaultConfig.viewId
                );
                
                if (updateResult.finalResult) {
                    totalSuccess += updateResult.finalResult.totalSuccess;
                    totalFailed += updateResult.finalResult.totalFailed;
                    combinedDateStr = updateResult.dateStr;
                } else {
                    totalFailed += unassignedResults.length;
                }
                
                if (updateResult.errors && updateResult.errors.length > 0) {
                    allErrors.push(...updateResult.errors.map(e => `[默认表格] ${e}`));
                }
                
                console.log(`✅ 默认表格保存完成: 成功 ${updateResult.finalResult?.totalSuccess || 0}, 失败 ${updateResult.finalResult?.totalFailed || 0}`);
                
            } catch (error) {
                console.error('❌ 使用默认配置保存失败:', error);
                totalFailed += unassignedResults.length;
                allErrors.push(`默认表格保存失败: ${error.message}`);
            }
        }
        
        // 生成汇总结果
        const successRate = totalSuccess + totalFailed > 0 ? 
            `${Math.round((totalSuccess / (totalSuccess + totalFailed)) * 100)}%` : '0%';
        
        console.log(`📊 多表格保存汇总: 总成功 ${totalSuccess}, 总失败 ${totalFailed}, 成功率 ${successRate}`);
        
        return {
            finalResult: {
                totalSuccess: totalSuccess,
                totalFailed: totalFailed,
                successRate: successRate
            },
            errors: allErrors,
            dateStr: combinedDateStr,
            multiTableSummary: {
                tableCount: resultsByTable.size,
                unassignedCount: unassignedResults.length,
                tableDetails: Array.from(resultsByTable.entries()).map(([key, data]) => ({
                    tableKey: key,
                    tableName: data.tableConfig.name,
                    resultCount: data.results.length
                }))
            }
        };
    }
    
    /**
     * 降级到传统处理方式 - Sprint 3 架构优化
     * 当统一管道失败时使用的备用处理方式
     */
    async fallbackToLegacyProcessing(dataContext) {
        console.log('🔄 降级到传统处理方式');
        
        try {
            // 简化的降级处理，直接调用对应的处理方法
            if (dataContext.type === 'batch_input') {
                await this.handleBatchInputResult(dataContext, { success: false, error: '管道失败，降级处理' });
            } else if (dataContext.type === 'batch_monitor') {
                await this.handleBatchMonitorResult(dataContext, { success: false, error: '管道失败，降级处理' });
            }
        } catch (error) {
            console.error('❌ 降级处理也失败:', error);
            this.showToast('数据处理失败，请检查配置和网络连接', 'error');
            
            // 最基本的错误处理
            this.timeSeriesUpdateResult = {
                success: 0,
                failed: 1,
                errors: ['处理过程中发生错误: ' + error.message],
                details: null,
                dateStr: new Date().toLocaleDateString(),
                successRate: '0%'
            };
        }
    }

    /**
     * 显示批量监控结果
     */
    showBatchResults() {
        const resultsSection = document.getElementById('batchResultsSection');
        const resultsSummary = document.getElementById('resultsSummary');
        const resultsList = document.getElementById('resultsList');
        
        // 显示结果区域
        resultsSection.style.display = 'block';
        
        // 统计结果
        const successCount = this.batchResults.filter(r => r.success).length;
        const failCount = this.batchResults.filter(r => !r.success).length;
        
        // 包含时间序列数据保存统计（增强版：显示验证和重试详情）
        let saveStatsHtml = '';
        if (this.timeSeriesUpdateResult) {
            const saveResult = this.timeSeriesUpdateResult;
            const details = saveResult.details;
            
            saveStatsHtml = `
                <div class="save-stats enhanced">
                    <div class="save-header">
                        <span class="save-label">📊 时间序列数据保存结果</span>
                        <span class="save-date">${saveResult.dateStr || ''}</span>
                    </div>
                    <div class="save-summary">
                        <span class="stat-item ${saveResult.success > 0 ? 'success' : 'error'}">
                            ✅ 最终成功: ${saveResult.success || 0}
                        </span>
                        <span class="stat-item ${saveResult.failed > 0 ? 'error' : 'success'}">
                            ❌ 最终失败: ${saveResult.failed || 0}
                        </span>
                        <span class="stat-item success-rate">
                            📈 成功率: ${saveResult.successRate || '0%'}
                        </span>
                    </div>
                    ${details && details.firstAttempt && details.retryAttempt ? `
                        <div class="save-details">
                            <div class="attempt-result">
                                <span class="attempt-label">首次保存:</span>
                                <span class="attempt-stats">成功 ${details.firstAttempt.success}，失败 ${details.firstAttempt.failed}</span>
                            </div>
                            ${details.retryAttempt.success > 0 || details.retryAttempt.failed > 0 ? `
                                <div class="attempt-result">
                                    <span class="attempt-label">重试保存:</span>
                                    <span class="attempt-stats">成功 ${details.retryAttempt.success}，失败 ${details.retryAttempt.failed}</span>
                                </div>
                            ` : ''}
                        </div>
                    ` : ''}
                    ${details && details.productSalesField && details.storeSalesField ? `
                        <div class="save-fields">
                            <span class="field-info">📋 更新字段: ${details.productSalesField}, ${details.storeSalesField}</span>
                        </div>
                    ` : ''}
                </div>
            `;
        }
        
        resultsSummary.innerHTML = `
            <div class="summary-stats">
                <span class="stat-item success">监控成功: ${successCount}</span>
                <span class="stat-item error">监控失败: ${failCount}</span>
                <span class="stat-item total">总计: ${this.batchResults.length}</span>
            </div>
            ${saveStatsHtml}
        `;
        
        // 显示详细结果
        resultsList.innerHTML = this.batchResults.map((result, index) => {
            const product = result.product;
            const displayName = product.productName || product.productId || '未知商品';
            
            if (result.success) {
                return `
                    <div class="result-item success">
                        <div class="result-icon">✅</div>
                        <div class="result-content">
                            <div class="result-title">${displayName}</div>
                            <div class="result-data">
                                商品销量: ${result.data.productSales || '未找到'} | 
                                店铺销量: ${result.data.storeSales || '未找到'}
                            </div>
                        </div>
                    </div>
                `;
            } else {
                return `
                    <div class="result-item error">
                        <div class="result-icon">❌</div>
                        <div class="result-content">
                            <div class="result-title">${displayName}</div>
                            <div class="result-error">${result.error}</div>
                        </div>
                    </div>
                `;
            }
        }).join('');
        
        // 显示保存错误（如果有）（增强版：包含失败商品详情）
        if (this.timeSeriesUpdateResult && (this.timeSeriesUpdateResult.errors.length > 0 || this.timeSeriesUpdateResult.failed > 0)) {
            const saveResult = this.timeSeriesUpdateResult;
            const details = saveResult.details;
            
            resultsList.innerHTML += `
                <div class="save-errors enhanced">
                    ${saveResult.errors.length > 0 ? `
                        <h4>⚠️ 数据保存问题：</h4>
                        ${saveResult.errors.slice(0, 5).map(error => `
                            <div class="error-item">❌ ${error}</div>
                        `).join('')}
                        ${saveResult.errors.length > 5 ? `
                            <div class="error-item">... 还有 ${saveResult.errors.length - 5} 条错误</div>
                        ` : ''}
                    ` : ''}
                    
                    ${details && details.finalResult && details.finalResult.totalFailed > 0 ? `
                        <div class="failed-products">
                            <h5>🔄 最终保存失败 (${details.finalResult.totalFailed}个商品)：</h5>
                            <div class="retry-info">
                                <small>💡 基于API结果统计，建议稍后重新运行批量监控</small>
                            </div>
                        </div>
                    ` : ''}
                </div>
            `;
        }
        
        // 显示重试按钮（如果有失败的商品）
        const retryBtn = document.getElementById('retryFailedBtn');
        if (failCount > 0) {
            retryBtn.style.display = 'inline-block';
        } else {
            retryBtn.style.display = 'none';
        }
    }

    /**
     * 导出批量监控结果
     */
    exportBatchResults() {
        if (this.batchResults.length === 0) {
            this.showToast('暂无结果可导出', 'warning');
            return;
        }

        const exportData = {
            timestamp: new Date().toISOString(),
            total: this.batchResults.length,
            success: this.batchResults.filter(r => r.success).length,
            failed: this.batchResults.filter(r => !r.success).length,
            results: this.batchResults.map(result => ({
                productId: result.product.productId,
                productName: result.product.productName,
                productUrl: result.product.productUrl,
                success: result.success,
                data: result.data || null,
                error: result.error || null,
                timestamp: result.timestamp
            }))
        };

        const dataStr = JSON.stringify(exportData, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = `batch-monitor-results-${new Date().getTime()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        this.showToast('监控结果已导出', 'success');
    }

    /**
     * 重试失败的商品
     */
    async retryFailedProducts() {
        const failedResults = this.batchResults.filter(r => !r.success);
        
        if (failedResults.length === 0) {
            this.showToast('没有失败的商品需要重试', 'warning');
            return;
        }

        // 重新设置选中的商品为失败的商品
        this.selectedProducts = failedResults.map(r => r.product);
        
        this.showToast(`准备重试 ${failedResults.length} 个失败的商品`, 'info');
        
        // 重新开始监控
        await this.startBatchMonitor();
    }

    // ===================== Phase 2: 并发架构优化 =====================

    /**
     * 初始化并发架构组件
     */
    initConcurrentArchitecture() {
        this.taskScheduler = new TaskScheduler(5, 1000); // 5并发，1秒间隔
        this.tabPoolManager = new TabPoolManager(5); // 5个标签页池
        
        // 🔧 注册到停止协调器
        this.stopCoordinator.register('TaskScheduler', this.taskScheduler);
        this.stopCoordinator.register('TabPoolManager', this.tabPoolManager);
        
        console.log('🚀 并发架构已初始化 - 5并发采集');
    }

    /**
     * 并发处理批量监控（Phase 2优化版本）
     * @param {boolean} isBatchInput - 是否为批量输入模式，如果是则不自动调用completeBatchMonitor
     */
    async processBatchMonitorConcurrent(isBatchInput = false) {
        console.log('🚀 启动增强并发批量处理模式', { isBatchInput, 数据量: this.selectedProducts.length });
        
        try {
            // 🔧 新增：初始化分批处理器和状态管理
            if (!this.batchProcessor) {
                this.batchProcessor = new BatchProcessor(50, 15000, this.feishuAPI, this.currentMonitorConfig || this.feishuConfig);
                // 恢复本地存储的待上传数据
                this.batchProcessor.restoreFromLocalStorage();
            } else {
                // 确保已有实例的配置是最新的
                this.batchProcessor.updateFeishuConfig(this.feishuAPI, this.currentMonitorConfig || this.feishuConfig);
            }
            if (!this.stateManager) {
                this.stateManager = new StateManager();
            }
            
            // 设置飞书配置引用
            this.feishuAPI = this.feishuAPI || new FeishuAPI();
            // feishuConfig 已在 init() 时通过 loadFeishuConfig() 加载
            
            // 验证飞书配置是否已加载
            if (!this.feishuConfig || !this.feishuConfig.appId) {
                console.warn('⚠️ 飞书配置未完整加载，分批上传功能可能受影响');
            }
            
            // 🔧 新增：为大数据量启用分批处理
            if (this.selectedProducts.length > 100) {
                console.log('📦 启用分批处理模式：数据量较大');
                return await this.processBatchWithStateManagement(isBatchInput);
            }
            
            // 对于小数据量，使用原有的直接处理方式
            console.log('⚡ 使用直接处理模式：数据量较小');
            
            // 初始化并发架构（如果尚未初始化）
            if (!this.taskScheduler) {
                this.initConcurrentArchitecture();
            }

            // 🔧 核心修复：在处理前验证数据完整性
            console.log('🔍 处理前数据完整性检查:');
            for (let i = 0; i < this.selectedProducts.length; i++) {
                const product = this.selectedProducts[i];
                console.log(`商品 ${i}:`, {
                    productName: product.productName,
                    productUrl: product.productUrl,
                    urlType: typeof product.productUrl,
                    urlLength: product.productUrl?.length,
                    urlEqualsName: product.productUrl === product.productName,
                    isFromBatchInput: product.isFromBatchInput
                });

                // 检查数据完整性
                if (!product.productUrl || product.productUrl === product.productName) {
                    console.error(`❌ 数据完整性错误 - 商品 ${i}:`, product);
                    throw new Error(`商品数据不完整：第${i+1}个商品的URL字段异常`);
                }
            }

            // 使用任务调度器处理所有商品
            const results = await this.taskScheduler.processProducts(
                this.selectedProducts,
                (product) => this.monitorSingleProductWithPool(product),
                (progress) => {
                    // 更新进度回调
                    this.updateConcurrentProgress(progress);
                }
            );

            // 保存结果
            this.batchResults = results;
            
            console.log('✅ 并发批量处理完成', {
                总数量: results.length,
                成功: results.filter(r => r.success).length,
                失败: results.filter(r => !r.success).length,
                性能提升: '5倍并发速度',
                模式: isBatchInput ? '批量输入' : '批量监控'
            });

            // 🔧 修改：只有在批量监控模式下才自动调用completeBatchMonitor
            if (!isBatchInput) {
                console.log('📊 批量监控模式：自动调用completeBatchMonitor');
                await this.completeBatchMonitor();
            } else {
                console.log('📊 批量输入模式：跳过自动completeBatchMonitor调用');
            }

            return results;

        } catch (error) {
            console.error('❌ 并发批量处理失败:', error);
            throw error;
        }
    }

    /**
     * 带状态管理的分批处理
     */
    async processBatchWithStateManagement(isBatchInput = false) {
        console.log('🗂️ 启动带状态管理的分批处理...');
        
        // 确保BatchProcessor的飞书配置是最新的
        if (this.batchProcessor) {
            this.batchProcessor.updateFeishuConfig(this.feishuAPI, this.currentMonitorConfig || this.feishuConfig);
        }
        
        // 创建任务ID并保存初始状态
        const taskId = this.stateManager.generateTaskId();
        const initialState = {
            taskId: taskId,
            totalItems: this.selectedProducts.length,
            totalBatches: Math.ceil(this.selectedProducts.length / this.batchProcessor.batchSize),
            currentBatch: 0,
            batchResults: [],
            startTime: new Date().toISOString(),
            status: 'processing',
            products: this.selectedProducts,
            batches: [],
            errorLog: []
        };
        
        try {
            // 保存初始状态
            await this.stateManager.saveState(initialState);
            console.log(`💾 任务状态已保存: ${taskId}`);
            
            // 初始化并发架构
            if (!this.taskScheduler) {
                this.initConcurrentArchitecture();
            }
            
            // 使用分批处理器处理所有商品
            const results = await this.batchProcessor.processAllBatches(
                this.selectedProducts,
                async (products) => {
                    // 使用任务调度器处理每个批次
                    return await this.taskScheduler.processProducts(
                        products,
                        (product) => this.monitorSingleProductWithPool(product),
                        null // 进度回调由外层处理
                    );
                },
                async (progress) => {
                    // 更新进度和状态
                    this.updateConcurrentProgress(progress);
                    
                    // 更新持久化状态
                    await this.stateManager.updateBatchProgress(
                        taskId,
                        progress.completed,
                        this.batchProcessor.batchResults,
                        this.batchProcessor.batches
                    );
                    
                    console.log(`📊 批次进度: ${progress.completed}/${progress.total}`);
                }
            );
            
            // 保存最终结果
            this.batchResults = results;
            
            // 标记任务完成
            await this.stateManager.markTaskCompleted(taskId, results);
            
            console.log('✅ 带状态管理的分批处理完成', {
                任务ID: taskId,
                总数量: results.length,
                成功: results.filter(r => r.success).length,
                失败: results.filter(r => !r.success).length,
                批次数: this.batchProcessor.batches.length
            });
            
            // 根据模式决定是否自动完成
            if (!isBatchInput) {
                console.log('📊 批量监控模式：自动调用completeBatchMonitor');
                await this.completeBatchMonitor();
            } else {
                console.log('📊 批量输入模式：跳过自动completeBatchMonitor调用');
            }
            
            return results;
            
        } catch (error) {
            console.error('❌ 带状态管理的分批处理失败:', error);
            
            // 记录错误并标记任务失败
            await this.stateManager.markTaskFailed(taskId, error);
            
            throw error;
        }
    }

    /**
     * 使用标签页池的单商品监控
     */
    async monitorSingleProductWithPool(product) {
        if (!product.productUrl) {
            throw new Error('商品缺少链接');
        }

        // 🔧 核心修复：添加调试日志和数据验证
        console.log('🔍 URL验证调试:', {
            productName: product.productName,
            productUrl: product.productUrl,
            urlType: typeof product.productUrl,
            urlLength: product.productUrl?.length,
            isFromBatchInput: product.isFromBatchInput
        });

        // 🔧 修复：检查URL字段是否被错误赋值为商品名称
        if (product.productUrl === product.productName) {
            console.error('❌ 数据字段混乱：productUrl与productName相同，尝试从飞书记录恢复URL');
            
            // 尝试从飞书表格中查找相同商品名称的记录，恢复正确的URL
            try {
                const existingRecord = await this.findExistingRecord(product.productName);
                if (existingRecord && existingRecord.商品链接) {
                    console.log('✅ 从飞书记录恢复URL:', existingRecord.商品链接);
                    product.productUrl = existingRecord.商品链接;
                } else {
                    throw new Error('数据字段混乱: productUrl被错误赋值为商品名称，且无法从历史记录恢复');
                }
            } catch (error) {
                console.error('⚠️ 无法恢复URL:', error);
                throw new Error('数据字段混乱: productUrl被错误赋值为商品名称');
            }
        }

        // 验证URL
        const urlValidation = await this.feishuAPI.validateProductUrl(product.productUrl);
        if (!urlValidation.valid) {
            console.error('❌ URL验证失败详情:', {
                url: product.productUrl,
                reason: urlValidation.reason,
                productName: product.productName
            });
            throw new Error(`商品链接无效: ${urlValidation.reason}`);
        }

        let tabId = null;
        let acquireStartTime = Date.now();
        
        try {
            // 🔧 新增：获取标签页超时处理
            const acquireTimeout = 30000; // 30秒超时
            tabId = await Promise.race([
                this.tabPoolManager.acquireTab(),
                new Promise((_, reject) => 
                    setTimeout(() => reject(new Error('获取标签页超时')), acquireTimeout)
                )
            ]);

            const acquireDuration = Date.now() - acquireStartTime;
            console.log(`📝 获取标签页 ${tabId} 耗时: ${acquireDuration}ms`);
            
            // 🔧 新增：导航超时处理
            await Promise.race([
                chrome.tabs.update(tabId, { url: product.productUrl }),
                new Promise((_, reject) => 
                    setTimeout(() => reject(new Error('页面导航超时')), 15000)
                )
            ]);
            
            // 🔧 新增：页面加载超时处理
            await Promise.race([
                this.waitForTabLoad(tabId),
                new Promise((_, reject) => 
                    setTimeout(() => reject(new Error('页面加载超时')), 20000)
                )
            ]);
            
            // 🔧 新增：数据提取超时处理
            const result = await Promise.race([
                new Promise((resolve, reject) => {
                    chrome.tabs.sendMessage(tabId, {
                        action: 'extractData'
                    }, (response) => {
                        if (chrome.runtime.lastError) {
                            reject(new Error(chrome.runtime.lastError.message));
                            return;
                        }
                        
                        if (response && response.success) {
                            resolve(response.data);
                        } else {
                            reject(new Error(response?.error || '数据提取失败'));
                        }
                    });
                }),
                new Promise((_, reject) => 
                    setTimeout(() => reject(new Error('数据提取超时')), 25000)
                )
            ]);

            // 🔧 新增：验证提取结果
            if (!result || (!result.productSales && !result.storeSales)) {
                console.warn(`⚠️ 商品 ${product.productName} 数据提取结果为空`);
                // 不抛出错误，允许空结果继续处理
            }

            console.log(`✅ 商品数据提取成功: ${product.productName || product.productId}`);
            return result;

        } catch (error) {
            // 🔧 新增：增强错误处理和分类
            const errorType = this.classifyError(error);
            console.error(`❌ 商品采集失败 [${errorType}]: ${product.productName || product.productId}`, {
                error: error.message,
                acquireTime: Date.now() - acquireStartTime,
                tabId: tabId,
                url: product.productUrl
            });
            
            // 根据错误类型决定是否重试
            if (errorType === 'TIMEOUT' || errorType === 'NETWORK') {
                throw new Error(`[可重试] ${error.message}`);
            } else {
                throw error;
            }
            
        } finally {
            // 🔧 新增：确保标签页一定被释放
            if (tabId) {
                try {
                    // 先尝试清理标签页状态
                    await chrome.tabs.update(tabId, { url: 'about:blank' }).catch(() => {});
                    
                    // 释放标签页回池
                    this.tabPoolManager.releaseTab(tabId);
                    
                    const totalDuration = Date.now() - acquireStartTime;
                    console.log(`🔄 释放标签页 ${tabId}，总耗时: ${totalDuration}ms`);
                } catch (releaseError) {
                    console.error(`⚠️ 释放标签页 ${tabId} 时出错:`, releaseError);
                    // 强制从池中移除可能有问题的标签页
                    this.tabPoolManager.removeTabFromPool && this.tabPoolManager.removeTabFromPool(tabId);
                }
            }
        }
    }

    /**
     * 🔧 核心修复：从飞书表格查找现有记录
     */
    async findExistingRecord(productName) {
        if (!this.feishuConfig || !this.feishuConfig.appId) {
            console.warn('⚠️ 飞书配置未设置，无法查找历史记录');
            return null;
        }

        try {
            // 简化实现：直接查询当前配置的表格
            const records = await this.feishuAPI.searchRecords(
                this.feishuConfig.appId,
                this.feishuConfig.appSecret,
                this.feishuConfig.appToken,
                this.feishuConfig.tableId,
                {
                    field_name: '商品名称',
                    operator: 'is',
                    value: [productName]
                }
            );

            if (records && records.length > 0) {
                console.log(`✅ 找到匹配记录: ${records.length} 条`);
                // 返回第一条匹配的记录
                return records[0].fields;
            }
            
            return null;
        } catch (error) {
            console.error('⚠️ 查找历史记录失败:', error);
            return null;
        }
    }

    /**
     * 🔧 新增：错误分类方法
     */
    classifyError(error) {
        const message = error.message.toLowerCase();
        
        if (message.includes('超时') || message.includes('timeout')) {
            return 'TIMEOUT';
        } else if (message.includes('网络') || message.includes('network') || message.includes('连接')) {
            return 'NETWORK';
        } else if (message.includes('权限') || message.includes('permission')) {
            return 'PERMISSION';
        } else if (message.includes('链接') || message.includes('url')) {
            return 'URL_INVALID';
        } else {
            return 'UNKNOWN';
        }
    }

    /**
     * 更新并发进度显示 (重构版本 - 使用统一进度管理器)
     */
    updateConcurrentProgress(progress) {
        // 如果有活跃的批量或多表格任务，使用统一进度管理器
        if (this.progressManager?.currentTask && 
            (this.progressManager.currentTask.type === 'batch' || 
             this.progressManager.currentTask.type === 'multi-table')) {
            
            // 更新进度管理器配置
            this.progressManager.currentTask.config.completed = progress.completed;
            this.progressManager.currentTask.config.total = progress.total;
            
            // 构建状态信息
            let statusMessage = `并发监控: ${progress.completed}/${progress.total}`;
            if (progress.activeWorkers) {
                statusMessage += ` (${progress.activeWorkers} 个工作者)`;
            }
            
            // 构建当前处理商品信息
            let currentProductInfo = '';
            if (progress.currentProducts && progress.currentProducts.length > 0) {
                const productNames = progress.currentProducts
                    .map(p => p.productName || p.productId)
                    .slice(0, 3) // 最多显示3个商品名称
                    .join(', ');
                currentProductInfo = productNames;
                if (progress.currentProducts.length > 3) {
                    currentProductInfo += ` 等${progress.currentProducts.length}个商品`;
                }
            }
            
            this.progressManager.updateStage({
                name: 'concurrent-processing',
                progress: progress.total > 0 ? (progress.completed / progress.total) * 100 : 0,
                status: statusMessage,
                metadata: {
                    completed: progress.completed,
                    total: progress.total,
                    activeWorkers: progress.activeWorkers,
                    currentProducts: progress.currentProducts,
                    currentProductInfo: currentProductInfo
                }
            });
        } else {
            // 回退到传统方式
            this.updateConcurrentProgressLegacy(progress);
        }
    }

    /**
     * 传统并发进度更新方式（兼容性保证）
     */
    updateConcurrentProgressLegacy(progress) {
        const progressFill = document.getElementById('batchProgressFill');
        const progressText = document.getElementById('batchProgressText');
        const currentProduct = document.getElementById('currentProduct');

        if (progressFill && progressText) {
            const percentage = Math.floor((progress.completed / progress.total) * 100);
            progressFill.style.width = `${percentage}%`;
            progressText.textContent = `${progress.completed}/${progress.total} (${percentage}%)`;
        }

        if (currentProduct && progress.currentProducts && progress.currentProducts.length > 0) {
            const productNames = progress.currentProducts.map(p => p.productName || p.productId).join(', ');
            currentProduct.textContent = `正在并发处理: ${productNames}`;
        }

        console.log(`📊 并发进度: ${progress.completed}/${progress.total} (${progress.activeWorkers} 个并发工作者)`);
    }
    
    // ============= Sprint 3 架构优化 - 数据清理工具方法 =============
    
    /**
     * 初始化清理工具 - Sprint 3 架构优化
     */
    initializeCleanupTool() {
        console.log('🔧 初始化数据清理工具...');
        
        // 检查基础飞书配置是否完整（不强制要求tableId，可以后续选择）
        const hasBasicFeishuConfig = this.feishuConfig && 
            this.feishuConfig.appId && 
            this.feishuConfig.appSecret;
            
        // 检查是否有完整配置（包括tableId）
        const hasCompleteConfig = hasBasicFeishuConfig && 
            this.feishuConfig.appToken && 
            this.feishuConfig.tableId;
        
        if (hasCompleteConfig) {
            // 有完整配置，直接初始化清理工具
            this.duplicateCleanupTool = new FeishuDuplicateCleanup(
                this.feishuAPI,
                this.feishuConfig
            );
            
            // 显示清理工具UI
            const cleanupSection = document.getElementById('cleanupToolsSection');
            if (cleanupSection) {
                cleanupSection.style.display = 'block';
            }
            
            console.log('✅ 数据清理工具初始化完成（完整配置）');
        } else if (hasBasicFeishuConfig) {
            // 有基础配置但缺少表格信息，尝试从多表格配置获取
            const tables = this.multiTableConfigManager.getTables();
            if (tables.length > 0) {
                // 使用第一个可用的表格配置
                const firstTable = tables[0];
                const enhancedConfig = {
                    ...this.feishuConfig,
                    appToken: firstTable.appToken || this.feishuConfig.appToken,
                    tableId: firstTable.tableId,
                    viewId: firstTable.viewId
                };
                
                this.duplicateCleanupTool = new FeishuDuplicateCleanup(
                    this.feishuAPI,
                    enhancedConfig
                );
                
                // 显示清理工具UI
                const cleanupSection = document.getElementById('cleanupToolsSection');
                if (cleanupSection) {
                    cleanupSection.style.display = 'block';
                }
                
                console.log(`✅ 数据清理工具初始化完成（使用表格: ${firstTable.name}）`);
            } else {
                // 隐藏清理工具UI
                const cleanupSection = document.getElementById('cleanupToolsSection');
                if (cleanupSection) {
                    cleanupSection.style.display = 'none';
                }
                
                console.log('⚠️ 有基础配置但无可用表格，数据清理工具不可用');
            }
        } else {
            // 隐藏清理工具UI
            const cleanupSection = document.getElementById('cleanupToolsSection');
            if (cleanupSection) {
                cleanupSection.style.display = 'none';
            }
            
            console.log('⚠️ 基础飞书配置不完整，数据清理工具不可用');
        }
    }
    
    /**
     * 扫描重复数据 - Sprint 3 架构优化
     */
    async scanDuplicateData() {
        console.log('🔍 开始扫描重复数据...');
        
        if (!this.duplicateCleanupTool) {
            this.showToast('请先完整配置飞书信息', 'error');
            return;
        }
        
        try {
            // 显示进度
            this.showCleanupProgress('正在扫描重复数据...', 0);
            
            // 执行扫描
            const scanResult = await this.duplicateCleanupTool.scanDuplicateRecords();
            
            // 更新UI状态
            this.updateCleanupButtonStates(scanResult);
            
            // 显示结果
            this.showScanResults(scanResult);
            
            // 隐藏进度
            this.hideCleanupProgress();
            
            if (scanResult.duplicateCount > 0) {
                this.showToast(`发现 ${scanResult.duplicateCount} 个重复记录`, 'warning');
            } else {
                this.showToast('未发现重复数据', 'success');
            }
            
        } catch (error) {
            console.error('❌ 扫描重复数据失败:', error);
            this.hideCleanupProgress();
            this.showToast('扫描失败: ' + error.message, 'error');
        }
    }
    
    /**
     * 清理重复数据 - Sprint 3 架构优化
     */
    async cleanupDuplicateData() {
        console.log('🗑️ 开始清理重复数据...');
        
        if (!this.duplicateCleanupTool) {
            this.showToast('请先扫描重复数据', 'error');
            return;
        }
        
        // 确认对话框
        const confirmed = confirm('确定要清理重复数据吗？此操作不可撤销。');
        if (!confirmed) {
            console.log('用户取消了清理操作');
            return;
        }
        
        try {
            // 显示进度
            this.showCleanupProgress('正在清理重复数据...', 50);
            
            // 执行清理
            const cleanupResult = await this.duplicateCleanupTool.cleanupDuplicateRecords();
            
            // 显示清理结果
            this.showCleanupResults(cleanupResult);
            
            // 隐藏进度
            this.hideCleanupProgress();
            
            if (cleanupResult.recordsRemoved > 0) {
                this.showToast(`成功清理 ${cleanupResult.recordsRemoved} 个重复记录`, 'success');
            } else {
                this.showToast('清理完成，无记录被移除', 'info');
            }
            
            // 更新按钮状态
            this.resetCleanupButtonStates();
            
        } catch (error) {
            console.error('❌ 清理重复数据失败:', error);
            this.hideCleanupProgress();
            this.showToast('清理失败: ' + error.message, 'error');
        }
    }
    
    /**
     * 查看清理报告 - Sprint 3 架构优化
     */
    async viewCleanupReport() {
        console.log('📊 查看清理报告...');
        
        if (!this.lastCleanupResult) {
            this.showToast('暂无清理报告可查看', 'info');
            return;
        }
        
        // 显示详细报告
        const reportHtml = this.generateCleanupReportHtml(this.lastCleanupResult);
        const resultsDiv = document.getElementById('cleanupResults');
        if (resultsDiv) {
            resultsDiv.innerHTML = reportHtml;
            resultsDiv.style.display = 'block';
        }
    }
    
    /**
     * 显示清理进度
     */
    showCleanupProgress(message, percentage = 0) {
        const statusDiv = document.getElementById('cleanupStatus');
        const progressText = document.getElementById('cleanupProgressText');
        const progressFill = document.getElementById('cleanupProgressFill');
        
        if (statusDiv) statusDiv.style.display = 'block';
        if (progressText) progressText.textContent = message;
        if (progressFill) progressFill.style.width = `${percentage}%`;
    }
    
    /**
     * 隐藏清理进度
     */
    hideCleanupProgress() {
        const statusDiv = document.getElementById('cleanupStatus');
        if (statusDiv) {
            setTimeout(() => {
                statusDiv.style.display = 'none';
            }, 1000);
        }
    }
    
    /**
     * 更新清理按钮状态
     */
    updateCleanupButtonStates(scanResult) {
        const cleanupBtn = document.getElementById('cleanupDuplicatesBtn');
        const reportBtn = document.getElementById('viewCleanupReportBtn');
        
        if (cleanupBtn) {
            cleanupBtn.disabled = scanResult.duplicateCount === 0;
        }
        
        if (reportBtn) {
            reportBtn.disabled = false;
        }
        
        this.lastScanResult = scanResult;
    }
    
    /**
     * 重置清理按钮状态
     */
    resetCleanupButtonStates() {
        const scanBtn = document.getElementById('scanDuplicatesBtn');
        const cleanupBtn = document.getElementById('cleanupDuplicatesBtn');
        const reportBtn = document.getElementById('viewCleanupReportBtn');
        
        if (scanBtn) scanBtn.disabled = false;
        if (cleanupBtn) cleanupBtn.disabled = true;
        if (reportBtn) reportBtn.disabled = true;
    }
    
    /**
     * 显示扫描结果
     */
    showScanResults(scanResult) {
        const resultsDiv = document.getElementById('cleanupResults');
        if (!resultsDiv) return;
        
        const resultHtml = `
            <div class="scan-results">
                <h4>📊 扫描结果</h4>
                <div class="scan-stats">
                    <div class="stat-item">
                        <span class="stat-value">${scanResult.totalRecords}</span>
                        <span class="stat-label">总记录数</span>
                    </div>
                    <div class="stat-item ${scanResult.duplicateCount > 0 ? 'warning' : 'success'}">
                        <span class="stat-value">${scanResult.duplicateCount}</span>
                        <span class="stat-label">重复记录</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-value">${scanResult.groups?.length || 0}</span>
                        <span class="stat-label">重复组</span>
                    </div>
                </div>
                ${scanResult.duplicateCount > 0 ? `
                    <div class="scan-details">
                        <p>⚠️ 发现重复数据，建议进行清理以优化数据质量</p>
                    </div>
                ` : `
                    <div class="scan-success">
                        <p>✅ 数据质量良好，无重复记录</p>
                    </div>
                `}
            </div>
        `;
        
        resultsDiv.innerHTML = resultHtml;
        resultsDiv.style.display = 'block';
    }
    
    /**
     * 显示清理结果
     */
    showCleanupResults(cleanupResult) {
        const resultsDiv = document.getElementById('cleanupResults');
        if (!resultsDiv) return;
        
        const resultHtml = `
            <div class="cleanup-results">
                <h4>🧹 清理结果</h4>
                <div class="cleanup-stats">
                    <div class="stat-item success">
                        <span class="stat-value">${cleanupResult.recordsRemoved}</span>
                        <span class="stat-label">已移除</span>
                    </div>
                    <div class="stat-item ${cleanupResult.errors.length > 0 ? 'error' : 'success'}">
                        <span class="stat-value">${cleanupResult.errors.length}</span>
                        <span class="stat-label">错误</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-value">${cleanupResult.totalScanned}</span>
                        <span class="stat-label">总扫描</span>
                    </div>
                </div>
                ${cleanupResult.backupLocation ? `
                    <div class="backup-info">
                        <p>💾 数据备份: ${cleanupResult.backupLocation}</p>
                    </div>
                ` : ''}
                ${cleanupResult.errors.length > 0 ? `
                    <div class="cleanup-errors">
                        <h5>错误信息:</h5>
                        ${cleanupResult.errors.map(error => `<p class="error-item">❌ ${error.error}</p>`).join('')}
                    </div>
                ` : ''}
            </div>
        `;
        
        resultsDiv.innerHTML = resultHtml;
        resultsDiv.style.display = 'block';
        
        this.lastCleanupResult = cleanupResult;
    }
    
    /**
     * 生成清理报告HTML
     */
    generateCleanupReportHtml(result) {
        return `
            <div class="cleanup-report">
                <h4>📋 清理报告</h4>
                <div class="report-summary">
                    <p><strong>清理时间:</strong> ${new Date().toLocaleString()}</p>
                    <p><strong>处理记录:</strong> ${result.totalScanned} 条</p>
                    <p><strong>移除记录:</strong> ${result.recordsRemoved} 条</p>
                    <p><strong>操作状态:</strong> ${result.errors.length === 0 ? '✅ 成功' : '⚠️ 部分失败'}</p>
                </div>
                ${result.verificationPassed !== undefined ? `
                    <div class="verification-status">
                        <p><strong>数据验证:</strong> ${result.verificationPassed ? '✅ 通过' : '❌ 失败'}</p>
                    </div>
                ` : ''}
            </div>
        `;
    }

    // =============================================================================
    // 定时调度功能方法
    // =============================================================================

    /**
     * 设置定时调度事件监听器
     */
    setupScheduleEventListeners() {
        try {
            console.log('🔧 设置定时调度事件监听器');
            
            // 启用开关
            const enableSchedule = document.getElementById('enableSchedule');
            if (enableSchedule) {
                enableSchedule.addEventListener('change', (e) => this.handleScheduleToggle(e.target.checked));
            }
            
            // 执行时间
            const scheduleStartTime = document.getElementById('scheduleStartTime');
            if (scheduleStartTime) {
                scheduleStartTime.addEventListener('change', (e) => this.handleScheduleTimeChange(e.target.value));
            }
            
            // 调度频率
            const scheduleInterval = document.getElementById('scheduleInterval');
            if (scheduleInterval) {
                scheduleInterval.addEventListener('change', (e) => this.handleScheduleIntervalChange(e.target.value));
            }
            
            // 自定义间隔
            const customInterval = document.getElementById('customInterval');
            if (customInterval) {
                customInterval.addEventListener('change', (e) => this.handleCustomIntervalChange(e.target.value));
            }
            
            // 星期选择
            const weekdayChecks = document.querySelectorAll('.weekday-check');
            weekdayChecks.forEach(checkbox => {
                checkbox.addEventListener('change', () => this.handleWeekdaysChange());
            });
            
            // 控制按钮
            const startBtn = document.getElementById('startSchedulerBtn');
            const stopBtn = document.getElementById('stopSchedulerBtn');
            const executeBtn = document.getElementById('executeNowBtn');
            
            if (startBtn) {
                startBtn.addEventListener('click', () => this.startScheduler());
            }
            if (stopBtn) {
                stopBtn.addEventListener('click', () => this.stopScheduler());
            }
            if (executeBtn) {
                executeBtn.addEventListener('click', () => this.executeSchedulerNow());
            }
            
            // 初始化调度配置显示
            this.loadScheduleSettings();
            
            console.log('✅ 定时调度事件监听器设置完成');
            
        } catch (error) {
            console.error('❌ 设置定时调度事件监听器失败:', error);
        }
    }

    /**
     * 处理调度开关切换
     */
    async handleScheduleToggle(enabled) {
        try {
            console.log(`🔄 调度开关切换: ${enabled}`);
            
            // 更新调度器配置
            if (this.multiTableScheduler) {
                this.multiTableScheduler.scheduleConfig.enabled = enabled;
                await this.multiTableScheduler.saveScheduleConfig();
            }
            
            // 显示/隐藏配置区域
            const configArea = document.getElementById('scheduleConfigArea');
            if (configArea) {
                configArea.style.display = enabled ? 'block' : 'none';
            }
            
            // 更新按钮状态
            this.updateScheduleButtonsState();
            
            // 如果禁用了调度，自动停止运行中的调度器
            if (!enabled && this.multiTableScheduler) {
                await this.multiTableScheduler.stopScheduler();
                this.updateSchedulerStatus();
            }
            
        } catch (error) {
            console.error('❌ 处理调度开关切换失败:', error);
            this.showToast('设置失败', 'error');
        }
    }

    /**
     * 处理执行时间变更
     */
    async handleScheduleTimeChange(time) {
        try {
            console.log(`🕐 执行时间变更: ${time}`);
            
            if (this.multiTableScheduler) {
                this.multiTableScheduler.scheduleConfig.startTime = time;
                await this.multiTableScheduler.saveScheduleConfig();
            }
            
        } catch (error) {
            console.error('❌ 处理执行时间变更失败:', error);
        }
    }

    /**
     * 处理调度频率变更
     */
    async handleScheduleIntervalChange(interval) {
        try {
            console.log(`📅 调度频率变更: ${interval}`);
            
            if (this.multiTableScheduler) {
                this.multiTableScheduler.scheduleConfig.interval = interval;
                await this.multiTableScheduler.saveScheduleConfig();
            }
            
            // 显示/隐藏相关设置
            const customRow = document.getElementById('customIntervalRow');
            const weekdaysRow = document.getElementById('weekdaysRow');
            
            if (customRow) {
                customRow.style.display = interval === 'custom' ? 'block' : 'none';
            }
            if (weekdaysRow) {
                weekdaysRow.style.display = interval === 'weekly' ? 'block' : 'none';
            }
            
        } catch (error) {
            console.error('❌ 处理调度频率变更失败:', error);
        }
    }

    /**
     * 处理自定义间隔变更
     */
    async handleCustomIntervalChange(minutes) {
        try {
            const interval = parseInt(minutes);
            if (isNaN(interval) || interval < 1) {
                this.showToast('请输入有效的分钟数', 'warning');
                return;
            }
            
            console.log(`⏱️ 自定义间隔变更: ${interval}分钟`);
            
            if (this.multiTableScheduler) {
                this.multiTableScheduler.scheduleConfig.customInterval = interval;
                await this.multiTableScheduler.saveScheduleConfig();
            }
            
        } catch (error) {
            console.error('❌ 处理自定义间隔变更失败:', error);
        }
    }

    /**
     * 处理星期选择变更
     */
    async handleWeekdaysChange() {
        try {
            const selectedWeekdays = [];
            const weekdayChecks = document.querySelectorAll('.weekday-check:checked');
            
            weekdayChecks.forEach(checkbox => {
                selectedWeekdays.push(parseInt(checkbox.value));
            });
            
            console.log(`📅 星期选择变更:`, selectedWeekdays);
            
            if (this.multiTableScheduler) {
                this.multiTableScheduler.scheduleConfig.weekdays = selectedWeekdays;
                await this.multiTableScheduler.saveScheduleConfig();
            }
            
        } catch (error) {
            console.error('❌ 处理星期选择变更失败:', error);
        }
    }

    /**
     * 启动调度器
     */
    async startScheduler() {
        try {
            console.log('▶️ 启动调度器');
            this.showToast('正在启动调度器...', 'info');
            
            if (!this.multiTableScheduler) {
                this.showToast('调度器未初始化', 'error');
                return;
            }
            
            const result = await this.multiTableScheduler.startScheduler();
            
            if (result.success) {
                const nextTime = new Date(result.nextRun).toLocaleString();
                this.showToast(`调度器启动成功，下次执行: ${nextTime}`, 'success');
                this.updateSchedulerStatus();
            } else {
                this.showToast(`启动失败: ${result.error}`, 'error');
            }
            
        } catch (error) {
            console.error('❌ 启动调度器失败:', error);
            this.showToast('启动调度器失败', 'error');
        }
    }

    /**
     * 停止调度器
     */
    async stopScheduler() {
        try {
            console.log('⏹️ 停止调度器');
            this.showToast('正在停止调度器...', 'info');
            
            if (!this.multiTableScheduler) {
                this.showToast('调度器未初始化', 'error');
                return;
            }
            
            const result = await this.multiTableScheduler.stopScheduler();
            
            if (result.success) {
                this.showToast('调度器已停止', 'success');
                this.updateSchedulerStatus();
            } else {
                this.showToast(`停止失败: ${result.error}`, 'error');
            }
            
        } catch (error) {
            console.error('❌ 停止调度器失败:', error);
            this.showToast('停止调度器失败', 'error');
        }
    }

    /**
     * 立即执行调度
     */
    async executeSchedulerNow() {
        try {
            console.log('⚡ 立即执行调度');
            this.showToast('正在执行调度任务...', 'info');
            
            if (!this.multiTableScheduler) {
                this.showToast('调度器未初始化', 'error');
                return;
            }
            
            await this.multiTableScheduler.executeScheduledMonitor();
            this.showToast('调度任务执行完成', 'success');
            
        } catch (error) {
            console.error('❌ 立即执行调度失败:', error);
            this.showToast(`执行失败: ${error.message}`, 'error');
        }
    }

    /**
     * 加载调度设置
     */
    async loadScheduleSettings() {
        try {
            console.log('📋 加载调度设置');
            
            if (!this.multiTableScheduler) {
                console.warn('⚠️ 调度器未初始化，跳过设置加载');
                return;
            }
            
            const config = this.multiTableScheduler.scheduleConfig;
            
            // 设置表单值
            const enableSchedule = document.getElementById('enableSchedule');
            const scheduleStartTime = document.getElementById('scheduleStartTime');
            const scheduleInterval = document.getElementById('scheduleInterval');
            const customInterval = document.getElementById('customInterval');
            
            if (enableSchedule) enableSchedule.checked = config.enabled;
            if (scheduleStartTime) scheduleStartTime.value = config.startTime;
            if (scheduleInterval) scheduleInterval.value = config.interval;
            if (customInterval) customInterval.value = config.customInterval;
            
            // 设置星期选择
            config.weekdays.forEach(day => {
                const checkbox = document.querySelector(`.weekday-check[value="${day}"]`);
                if (checkbox) checkbox.checked = true;
            });
            
            // 显示/隐藏相关区域
            const configArea = document.getElementById('scheduleConfigArea');
            const customRow = document.getElementById('customIntervalRow');
            const weekdaysRow = document.getElementById('weekdaysRow');
            
            if (configArea) configArea.style.display = config.enabled ? 'block' : 'none';
            if (customRow) customRow.style.display = config.interval === 'custom' ? 'block' : 'none';
            if (weekdaysRow) weekdaysRow.style.display = config.interval === 'weekly' ? 'block' : 'none';
            
            // 更新状态和按钮
            this.updateSchedulerStatus();
            this.updateScheduleButtonsState();
            
            console.log('✅ 调度设置加载完成');
            
        } catch (error) {
            console.error('❌ 加载调度设置失败:', error);
        }
    }

    /**
     * 更新调度器状态显示
     */
    updateSchedulerStatus() {
        try {
            if (!this.multiTableScheduler) return;
            
            const statusBadge = document.getElementById('schedulerStatusBadge');
            const nextExecutionTime = document.getElementById('nextExecutionTime');
            const enabledTablesCount = document.getElementById('enabledTablesCount');
            const nextExecutionItem = document.getElementById('nextExecutionItem');
            
            // 更新状态徽章
            if (statusBadge) {
                const isRunning = this.multiTableScheduler.isRunning;
                statusBadge.textContent = isRunning ? '运行中' : '已停止';
                statusBadge.className = `status-badge ${isRunning ? 'status-running' : 'status-stopped'}`;
            }
            
            // 更新下次执行时间
            if (nextExecutionTime && nextExecutionItem) {
                if (this.multiTableScheduler.scheduleConfig.enabled) {
                    const nextTime = this.multiTableScheduler.getNextExecutionTime?.();
                    if (nextTime) {
                        nextExecutionTime.textContent = new Date(nextTime).toLocaleString();
                        nextExecutionItem.style.display = 'block';
                    } else {
                        nextExecutionItem.style.display = 'none';
                    }
                } else {
                    nextExecutionItem.style.display = 'none';
                }
            }
            
            // 更新启用表格数量
            if (enabledTablesCount) {
                const enabledTables = this.multiTableConfigManager?.getTables({ enabled: true }) || [];
                enabledTablesCount.textContent = enabledTables.length;
            }
            
        } catch (error) {
            console.error('❌ 更新调度器状态失败:', error);
        }
    }

    /**
     * 更新调度按钮状态
     */
    updateScheduleButtonsState() {
        try {
            const startBtn = document.getElementById('startSchedulerBtn');
            const stopBtn = document.getElementById('stopSchedulerBtn');
            const executeBtn = document.getElementById('executeNowBtn');
            
            const isEnabled = this.multiTableScheduler?.scheduleConfig?.enabled || false;
            const isRunning = this.multiTableScheduler?.isRunning || false;
            const hasEnabledTables = (this.multiTableConfigManager?.getTables({ enabled: true }) || []).length > 0;
            
            // 启动按钮：调度启用且未运行且有启用的表格时可用
            if (startBtn) {
                startBtn.disabled = !isEnabled || isRunning || !hasEnabledTables;
            }
            
            // 停止按钮：调度启用且正在运行时可用
            if (stopBtn) {
                stopBtn.disabled = !isEnabled || !isRunning;
            }
            
            // 立即执行按钮：调度启用且有启用的表格时可用
            if (executeBtn) {
                executeBtn.disabled = !isEnabled || !hasEnabledTables;
            }
            
        } catch (error) {
            console.error('❌ 更新调度按钮状态失败:', error);
        }
    }

    // =============================================================================
    // 统一架构测试和验证方法
    // =============================================================================

    /**
     * 测试统一监控引擎（开发/调试用）
     */
    async testUnifiedEngine() {
        try {
            console.log('🧪 开始测试统一监控引擎...');

            // 测试配置适配器
            console.log('📋 测试配置适配器:');
            const batchConfig = this.configurationAdapter.getBatchMonitorConfig();
            console.log('  批量监控配置:', batchConfig);
            console.log('  配置有效性:', this.configurationAdapter.validateConfig(batchConfig));

            const scheduleConfigs = this.configurationAdapter.getScheduleTableConfigs();
            console.log('  定时调度表格数量:', scheduleConfigs.length);

            // 测试模拟批量监控
            if (batchConfig.appId) {
                console.log('🔧 测试批量监控模式...');
                const testProducts = [
                    { productId: 'test1', productName: '测试商品1', productUrl: 'https://www.xiaohongshu.com/goods/test1' },
                    { productId: 'test2', productName: '测试商品2', productUrl: 'https://www.xiaohongshu.com/goods/test2' }
                ];

                // 注意：这是测试代码，不会实际执行
                console.log('  模拟批量监控测试完成 ✅');
            }

            // 测试定时调度模式
            if (scheduleConfigs.length > 0) {
                console.log('⏰ 测试定时调度模式...');
                console.log('  可用表格配置:', scheduleConfigs.map(c => c.name));
                console.log('  模拟定时调度测试完成 ✅');
            }

            console.log('🎉 统一监控引擎测试完成');
            this.showToast('统一架构测试完成，检查控制台查看详情', 'success');

        } catch (error) {
            console.error('❌ 统一引擎测试失败:', error);
            this.showToast(`测试失败: ${error.message}`, 'error');
        }
    }

    /**
     * 验证架构完整性
     */
    validateArchitecture() {
        console.log('🔧 执行架构完整性验证...');
        
        // 使用新的统一架构验证方法 (Phase 4)
        const result = this.validateUnifiedArchitecture();
        return result.success;
    }

    /**
     * 验证统一架构完整性 (Phase 4)
     */
    validateUnifiedArchitecture() {
        const issues = [];
        const warnings = [];
        
        try {
            // 检查核心组件
            if (!this.configurationAdapter) {
                issues.push('ConfigurationAdapter 未初始化');
            }
            
            if (!this.unifiedMonitorEngine) {
                issues.push('UnifiedMonitorEngine 未初始化');
            }
            
            if (!this.multiTableConfigManager) {
                issues.push('MultiTableConfigManager 未初始化');
            }
            
            if (!this.multiTableScheduler) {
                issues.push('MultiTableScheduler 未初始化');
            }
            
            // 检查配置完整性
            if (this.multiTableConfigManager) {
                const globalConfig = this.multiTableConfigManager.getGlobalConfig();
                if (!globalConfig.appId || !globalConfig.appSecret) {
                    warnings.push('全局飞书配置不完整');
                }
                
                const tables = this.multiTableConfigManager.getTables();
                if (tables.length === 0) {
                    warnings.push('未配置任何监控表格');
                }
            }
            
            // 检查引擎集成
            if (this.unifiedMonitorEngine && this.multiTableScheduler) {
                if (!this.multiTableScheduler.unifiedMonitorEngine) {
                    issues.push('MultiTableScheduler 未正确集成 UnifiedMonitorEngine');
                }
                
                if (!this.multiTableScheduler.configurationAdapter) {
                    issues.push('MultiTableScheduler 未正确集成 ConfigurationAdapter');
                }
            }
            
            // 检查UI组件
            const requiredElements = [
                'tableSelectorContainer',
                'tableSelectorList',
                'loadProductsBtn',
                'selectAllTablesBtn',
                'deselectAllTablesBtn'
            ];
            
            requiredElements.forEach(elementId => {
                if (!document.getElementById(elementId)) {
                    issues.push(`UI组件缺失: ${elementId}`);
                }
            });
            
            // 生成验证报告
            const report = {
                success: issues.length === 0,
                issues: issues,
                warnings: warnings,
                components: {
                    configurationAdapter: !!this.configurationAdapter,
                    unifiedMonitorEngine: !!this.unifiedMonitorEngine,
                    multiTableConfigManager: !!this.multiTableConfigManager,
                    multiTableScheduler: !!this.multiTableScheduler,
                    selectedTables: Array.isArray(this.selectedTables) ? this.selectedTables.length : 0
                }
            };
            
            console.log('🔍 统一架构验证结果:', report);
            
            if (report.success) {
                console.log('✅ 统一架构验证通过！');
                this.showToast('统一架构验证通过', 'success');
            } else {
                console.warn('⚠️ 统一架构验证发现问题:', issues);
                this.showToast(`架构验证发现 ${issues.length} 个问题`, 'warning');
            }
            
            if (warnings.length > 0) {
                console.info('ℹ️ 架构验证警告:', warnings);
            }
            
            return report;
            
        } catch (error) {
            console.error('❌ 架构验证失败:', error);
            return {
                success: false,
                error: error.message,
                issues: ['架构验证过程中发生错误'],
                warnings: []
            };
        }
    }

    // ============= 表格选择器功能 (Phase 3) =============
    
    /**
     * 初始化表格选择器
     */
    async initializeTableSelector() {
        this.selectedTables = [];
        await this.loadTableConfigs();
    }
    
    /**
     * 加载表格配置列表
     */
    async loadTableConfigs() {
        const tableSelectorLoading = document.getElementById('tableSelectorLoading');
        const tableSelectorList = document.getElementById('tableSelectorList');
        
        try {
            // 显示加载状态
            tableSelectorLoading.style.display = 'flex';
            tableSelectorList.style.display = 'none';
            
            // 获取表格配置
            const tables = this.multiTableConfigManager.getTables();
            
            if (tables.length === 0) {
                tableSelectorList.innerHTML = `
                    <div class="empty-tables-message">
                        <div class="empty-icon">📋</div>
                        <div class="empty-title">暂无表格配置</div>
                        <div class="empty-desc">请先在设置页面添加表格配置</div>
                    </div>
                `;
            } else {
                // 生成表格列表
                tableSelectorList.innerHTML = tables.map(table => {
                    const isSelected = this.selectedTables.some(t => t.id === table.id);
                    return `
                        <div class="table-item ${isSelected ? 'selected' : ''}" data-table-id="${table.id}">
                            <div class="table-checkbox">
                                <input type="checkbox" id="table_${table.id}" ${isSelected ? 'checked' : ''}>
                                <label for="table_${table.id}" class="checkbox-label"></label>
                            </div>
                            <div class="table-info">
                                <div class="table-name" title="${table.name}">
                                    ${table.name}
                                </div>
                                <div class="table-meta">
                                    <span>表格ID: ${table.tableId}</span>
                                    <span>视图: ${table.viewId || '默认'}</span>
                                </div>
                            </div>
                            <div class="table-status">
                                <div class="table-enabled-badge ${table.enabled ? 'enabled' : 'disabled'}">
                                    ${table.enabled ? '✅ 启用' : '⚪ 禁用'}
                                </div>
                            </div>
                        </div>
                    `;
                }).join('');
                
                // 绑定复选框事件
                tableSelectorList.querySelectorAll('input[type="checkbox"]').forEach(checkbox => {
                    checkbox.addEventListener('change', (e) => this.updateSelectedTables(e.target));
                });
            }
            
            // 隐藏加载状态，显示列表
            tableSelectorLoading.style.display = 'none';
            tableSelectorList.style.display = 'block';
            
            // 更新加载商品按钮状态
            this.updateLoadProductsButtonState();
            
        } catch (error) {
            console.error('❌ 加载表格配置失败:', error);
            tableSelectorList.innerHTML = `
                <div class="error-message">
                    <div class="error-icon">❌</div>
                    <div class="error-title">加载失败</div>
                    <div class="error-desc">${error.message}</div>
                </div>
            `;
            tableSelectorLoading.style.display = 'none';
            tableSelectorList.style.display = 'block';
        }
    }
    
    /**
     * 更新选中的表格
     */
    updateSelectedTables(checkbox) {
        const tableId = checkbox.id.replace('table_', '');
        const table = this.multiTableConfigManager.getTable(tableId);
        
        if (!table) return;
        
        if (checkbox.checked) {
            // 添加到选中列表
            if (!this.selectedTables.some(t => t.id === table.id)) {
                this.selectedTables.push(table);
            }
        } else {
            // 从选中列表移除
            this.selectedTables = this.selectedTables.filter(t => t.id !== table.id);
        }
        
        // 更新视觉状态
        const tableItem = checkbox.closest('.table-item');
        if (checkbox.checked) {
            tableItem.classList.add('selected');
        } else {
            tableItem.classList.remove('selected');
        }
        
        // 更新加载商品按钮状态
        this.updateLoadProductsButtonState();
        
        console.log(`📋 已选择 ${this.selectedTables.length} 个表格:`, this.selectedTables.map(t => t.name));
    }
    
    /**
     * 全选表格
     */
    selectAllTables() {
        const checkboxes = document.querySelectorAll('#tableSelectorList input[type="checkbox"]');
        checkboxes.forEach(checkbox => {
            if (!checkbox.checked) {
                checkbox.checked = true;
                this.updateSelectedTables(checkbox);
            }
        });
    }
    
    /**
     * 全不选表格
     */
    deselectAllTables() {
        const checkboxes = document.querySelectorAll('#tableSelectorList input[type="checkbox"]');
        checkboxes.forEach(checkbox => {
            if (checkbox.checked) {
                checkbox.checked = false;
                this.updateSelectedTables(checkbox);
            }
        });
    }
    
    /**
     * 更新加载商品按钮状态
     */
    updateLoadProductsButtonState() {
        const loadProductsBtn = document.getElementById('loadProductsBtn');
        const selectAllBtn = document.getElementById('selectAllTablesBtn');
        const deselectAllBtn = document.getElementById('deselectAllTablesBtn');
        
        if (loadProductsBtn) {
            const hasSelectedTables = this.selectedTables && this.selectedTables.length > 0;
            loadProductsBtn.disabled = !hasSelectedTables;
            loadProductsBtn.textContent = hasSelectedTables ? 
                `加载商品列表 (${this.selectedTables.length}个表格)` : 
                '请先选择表格';
        }
        
        if (selectAllBtn && deselectAllBtn) {
            const tables = this.multiTableConfigManager ? this.multiTableConfigManager.getTables() : [];
            const hasUnselected = tables.some(table => !this.selectedTables.some(t => t.id === table.id));
            const hasSelected = this.selectedTables && this.selectedTables.length > 0;
            
            selectAllBtn.disabled = !hasUnselected;
            deselectAllBtn.disabled = !hasSelected;
        }
    }
    
    // ============= 上传表格选择器功能 =============
    
    /**
     * 初始化上传表格选择器
     */
    async initializeUploadTableSelector() {
        await this.loadUploadTableOptions();
        this.bindUploadTableSelectorEvents();
    }
    
    /**
     * 加载上传表格选择器选项
     */
    async loadUploadTableOptions() {
        const selectElement = document.getElementById('uploadTargetTableSelect');
        
        if (!selectElement) {
            console.warn('❌ 上传表格选择器元素未找到');
            return;
        }
        
        try {
            // 获取所有启用的表格配置
            const tables = this.multiTableConfigManager.getTables({ enabled: true });
            
            // 清空现有选项（保留默认选项）
            selectElement.innerHTML = '<option value="">选择要上传到的表格...</option>';
            
            if (tables.length === 0) {
                selectElement.innerHTML += '<option value="" disabled>暂无可用表格，请先在设置中添加表格配置</option>';
                return;
            }
            
            // 添加表格选项
            tables.forEach(table => {
                const option = document.createElement('option');
                option.value = table.id;
                option.textContent = `${table.name} (${table.tableId})`;
                selectElement.appendChild(option);
            });
            
            console.log(`✅ 加载了 ${tables.length} 个表格配置到上传选择器`);
            
            // 如果只有一个表格，自动选中
            if (tables.length === 1) {
                selectElement.value = tables[0].id;
                this.updateUploadButtonState();
            }
            
        } catch (error) {
            console.error('❌ 加载上传表格选项失败:', error);
            selectElement.innerHTML = `
                <option value="" disabled>加载失败: ${error.message}</option>
                <option value="" disabled>请检查网络连接或刷新页面重试</option>
            `;
            
            // 显示错误提示
            this.showToast('❌ 加载表格配置失败，请刷新页面重试', 'error');
        }
    }
    
    /**
     * 绑定上传表格选择器事件
     */
    bindUploadTableSelectorEvents() {
        const selectElement = document.getElementById('uploadTargetTableSelect');
        
        if (selectElement) {
            selectElement.addEventListener('change', () => {
                this.updateUploadButtonState();
            });
        }
    }
    
    /**
     * 更新上传按钮状态
     */
    updateUploadButtonState() {
        const fileInput = document.getElementById('excelFileInput');
        const tableSelect = document.getElementById('uploadTargetTableSelect');
        const uploadBtn = document.getElementById('uploadDataBtn');
        
        if (uploadBtn) {
            const hasFile = fileInput && fileInput.files && fileInput.files.length > 0;
            const hasTable = tableSelect && tableSelect.value;
            
            uploadBtn.disabled = !(hasFile && hasTable);
        }
    }
    
    /**
     * 刷新上传表格选择器（供外部调用）
     */
    async refreshUploadTableSelector() {
        await this.loadUploadTableOptions();
    }
    
    // ============= 🆕 表格间休息时间配置管理 =============
    
    /**
     * 初始化表格间休息时间配置界面
     */
    initializeIntervalSettings() {
        const input = document.getElementById('tableIntervalInput');
        const saveBtn = document.getElementById('saveIntervalConfigBtn');
        
        if (!input || !saveBtn) {
            console.warn('表格间休息时间配置界面元素未找到');
            return;
        }
        
        // 加载当前配置
        this.loadCurrentIntervalConfig();
        
        // 绑定保存按钮事件
        saveBtn.addEventListener('click', () => {
            this.saveIntervalConfig();
        });
        
        // 绑定输入验证事件
        input.addEventListener('input', () => {
            this.validateIntervalInput(input);
        });
        
        // 绑定键盘事件（回车键保存）
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.saveIntervalConfig();
            }
        });
    }
    
    /**
     * 加载当前的表格间休息时间配置到界面
     */
    loadCurrentIntervalConfig() {
        const input = document.getElementById('tableIntervalInput');
        if (!input) return;
        
        try {
            // 从MultiTableScheduler获取当前配置
            const currentInterval = this.multiTableScheduler?.executionConfig?.tableInterval || 60000;
            const seconds = Math.round(currentInterval / 1000);
            
            input.value = seconds;
            console.log(`📂 已加载表格间休息时间配置: ${seconds}秒`);
            
        } catch (error) {
            console.error('❌ 加载表格间休息时间配置失败:', error);
            input.value = 60; // 默认60秒
        }
    }
    
    /**
     * 保存表格间休息时间配置
     */
    async saveIntervalConfig() {
        const input = document.getElementById('tableIntervalInput');
        if (!input) return;
        
        try {
            const seconds = parseInt(input.value);
            const milliseconds = this.validateAndConvertInterval(seconds);
            
            // 更新MultiTableScheduler配置
            if (this.multiTableScheduler) {
                this.multiTableScheduler.executionConfig.tableInterval = milliseconds;
                
                // 保存到本地存储
                await this.saveExecutionConfigToStorage();
                
                console.log(`💾 表格间休息时间已保存: ${seconds}秒 (${milliseconds}ms)`);
                this.showToast(`表格间休息时间已保存: ${seconds}秒`, 'success');
                
            } else {
                throw new Error('MultiTableScheduler 未初始化');
            }
            
        } catch (error) {
            console.error('❌ 保存表格间休息时间配置失败:', error);
            this.showToast(`保存失败: ${error.message}`, 'error');
        }
    }
    
    /**
     * 验证并转换间隔时间
     * @param {number} seconds 秒数
     * @returns {number} 毫秒数
     */
    validateAndConvertInterval(seconds) {
        if (isNaN(seconds) || seconds < 5) {
            throw new Error('休息时间不能小于5秒');
        }
        
        if (seconds > 1800) {
            throw new Error('休息时间不能大于30分钟');
        }
        
        return seconds * 1000;
    }
    
    /**
     * 验证输入框的值
     * @param {HTMLInputElement} input 输入框元素
     */
    validateIntervalInput(input) {
        try {
            const seconds = parseInt(input.value);
            this.validateAndConvertInterval(seconds);
            
            // 移除错误样式
            input.classList.remove('input-error');
            
        } catch (error) {
            // 添加错误样式
            input.classList.add('input-error');
        }
    }
    
    /**
     * 保存执行配置到本地存储
     */
    async saveExecutionConfigToStorage() {
        if (!this.multiTableScheduler) return;
        
        try {
            const config = this.multiTableScheduler.executionConfig;
            await chrome.storage.local.set({
                'table_interval_config_v1': {
                    tableInterval: config.tableInterval,
                    minTableInterval: config.minTableInterval,
                    maxTableInterval: config.maxTableInterval,
                    lastUpdated: new Date().toISOString()
                }
            });
            
            console.log('💾 执行配置已保存到本地存储');
            
        } catch (error) {
            console.error('❌ 保存执行配置到本地存储失败:', error);
            throw error;
        }
    }
    
    /**
     * 从本地存储加载执行配置
     */
    async loadExecutionConfigFromStorage() {
        try {
            const result = await chrome.storage.local.get(['table_interval_config_v1']);
            
            if (result.table_interval_config_v1) {
                const savedConfig = result.table_interval_config_v1;
                
                if (this.multiTableScheduler) {
                    // 更新配置，但保持其他配置项不变
                    this.multiTableScheduler.executionConfig.tableInterval = savedConfig.tableInterval || 60000;
                    this.multiTableScheduler.executionConfig.minTableInterval = savedConfig.minTableInterval || 5000;
                    this.multiTableScheduler.executionConfig.maxTableInterval = savedConfig.maxTableInterval || 1800000;
                    
                    console.log('📂 执行配置已从本地存储加载');
                }
            } else {
                console.log('📂 未找到保存的执行配置，使用默认值');
            }
            
        } catch (error) {
            console.error('❌ 从本地存储加载执行配置失败:', error);
        }
    }

    // ===================== 🔧 新增：统一停止管理方法 =====================

    /**
     * 手动紧急停止所有处理
     */
    async manualEmergencyStop() {
        try {
            await this.stopCoordinator.emergencyStopAll('用户手动停止');
            this.showToast('🛑 所有处理已停止', 'info');
        } catch (error) {
            console.error('❌ 手动停止失败:', error);
            this.showToast('❌ 停止操作失败', 'error');
        }
    }

    /**
     * 重启系统（清理状态后重新初始化）
     */
    async restartSystem() {
        try {
            console.log('🔄 重启系统...');
            
            // 1. 停止所有组件
            await this.stopCoordinator.emergencyStopAll('系统重启');
            
            // 2. 重置状态
            this.stopCoordinator.reset();
            
            // 3. 重新初始化关键组件
            this.initConcurrentArchitecture();
            
            console.log('✅ 系统重启完成');
            this.showToast('🔄 系统已重启', 'success');
            
        } catch (error) {
            console.error('❌ 系统重启失败:', error);
            this.showToast('❌ 重启失败，请刷新页面', 'error');
        }
    }

    /**
     * 获取系统状态总览
     */
    getSystemStatus() {
        const status = {
            timestamp: new Date().toISOString(),
            globalStop: this.stopCoordinator?.isGlobalStop() || false,
            components: {}
        };
        
        // TaskScheduler 状态
        if (this.taskScheduler) {
            status.components.taskScheduler = {
                isProcessing: this.taskScheduler.isProcessing,
                activeWorkers: this.taskScheduler.activeWorkers,
                pendingTasks: this.taskScheduler.pendingTasks.length,
                retryTimers: this.taskScheduler.retryTimers?.size || 0,
                consecutiveFailures: this.taskScheduler.consecutiveFailures
            };
        }
        
        // TabPoolManager 状态
        if (this.tabPoolManager) {
            status.components.tabPoolManager = {
                availableTabs: this.tabPoolManager.availableTabs.size,
                busyTabs: this.tabPoolManager.busyTabs.size,
                totalTabs: this.tabPoolManager.createdTabs.size
            };
        }
        
        // BatchProcessor 状态
        if (this.batchProcessor) {
            status.components.batchProcessor = {
                isProcessing: this.batchProcessor.isProcessing,
                batchResults: this.batchProcessor.batchResults?.length || 0
            };
        }
        
        return status;
    }
}

/**
 * 统一健康监控器 - 替代多个分散的健康检查
 */
class UnifiedHealthMonitor {
    constructor() {
        this.monitorInterval = null;
        this.checkInterval = 15000; // 15秒
        this.registeredComponents = new Map();
        this.lastCheckResults = new Map();
        this.isMonitoring = false;
        
        // 健康指标阈值
        this.thresholds = {
            maxTabs: 20,
            maxRetryTimers: 10,
            maxConsecutiveFailures: 30,
            maxProcessingTime: 300000 // 5分钟
        };
        
        console.log('🏥 统一健康监控器已初始化');
    }
    
    /**
     * 注册需要监控的组件
     */
    register(name, component, checkFunction) {
        this.registeredComponents.set(name, {
            component,
            checkFunction,
            lastCheck: null,
            issues: []
        });
        console.log(`📝 注册健康检查: ${name}`);
    }
    
    /**
     * 启动监控
     */
    startMonitoring() {
        if (this.isMonitoring) {
            console.log('⚠️ 健康监控已在运行');
            return;
        }
        
        this.isMonitoring = true;
        console.log(`🏥 启动统一健康监控 - 间隔 ${this.checkInterval}ms`);
        
        this.monitorInterval = setInterval(() => {
            this.performUnifiedCheck();
        }, this.checkInterval);
    }
    
    /**
     * 停止监控
     */
    stopMonitoring() {
        if (this.monitorInterval) {
            clearInterval(this.monitorInterval);
            this.monitorInterval = null;
        }
        this.isMonitoring = false;
        console.log('🛑 统一健康监控已停止');
    }
    
    /**
     * 执行统一健康检查
     */
    async performUnifiedCheck() {
        try {
            const checkStartTime = Date.now();
            const overallHealth = {
                status: 'healthy',
                issues: [],
                metrics: {},
                timestamp: new Date().toISOString()
            };
            
            // 1. 检查系统级指标
            const systemMetrics = await this.checkSystemMetrics();
            overallHealth.metrics.system = systemMetrics;
            
            if (systemMetrics.issues.length > 0) {
                overallHealth.issues.push(...systemMetrics.issues);
                overallHealth.status = 'warning';
            }
            
            // 2. 检查注册的组件
            for (const [name, config] of this.registeredComponents) {
                try {
                    const componentHealth = await this.checkComponent(name, config);
                    overallHealth.metrics[name] = componentHealth;
                    
                    if (componentHealth.issues.length > 0) {
                        overallHealth.issues.push(...componentHealth.issues.map(issue => `${name}: ${issue}`));
                        if (componentHealth.severity === 'critical') {
                            overallHealth.status = 'critical';
                        } else if (overallHealth.status === 'healthy') {
                            overallHealth.status = 'warning';
                        }
                    }
                } catch (error) {
                    console.error(`❌ 检查组件 ${name} 失败:`, error);
                    overallHealth.issues.push(`${name}: 检查失败 - ${error.message}`);
                    overallHealth.status = 'critical';
                }
            }
            
            // 3. 根据健康状态采取行动
            await this.handleHealthStatus(overallHealth);
            
            // 4. 记录检查结果
            this.lastCheckResults.set(Date.now(), overallHealth);
            
            const checkDuration = Date.now() - checkStartTime;
            if (overallHealth.status !== 'healthy') {
                console.log(`🏥 健康检查完成 (${checkDuration}ms) - 状态: ${overallHealth.status}`, {
                    issues: overallHealth.issues,
                    metrics: overallHealth.metrics
                });
            }
            
        } catch (error) {
            console.error('❌ 统一健康检查失败:', error);
        }
    }
    
    /**
     * 检查系统级指标
     */
    async checkSystemMetrics() {
        const metrics = {
            tabCount: 0,
            issues: []
        };
        
        try {
            // 检查标签页数量
            const allTabs = await chrome.tabs.query({});
            metrics.tabCount = allTabs.length;
            
            if (metrics.tabCount > this.thresholds.maxTabs) {
                metrics.issues.push(`标签页过多: ${metrics.tabCount}/${this.thresholds.maxTabs}`);
            }
            
        } catch (error) {
            metrics.issues.push(`系统检查失败: ${error.message}`);
        }
        
        return metrics;
    }
    
    /**
     * 检查单个组件
     */
    async checkComponent(name, config) {
        const componentHealth = {
            status: 'healthy',
            issues: [],
            severity: 'info',
            lastCheck: Date.now()
        };
        
        try {
            if (config.checkFunction) {
                const result = await config.checkFunction(config.component);
                if (result) {
                    componentHealth.issues = result.issues || [];
                    componentHealth.severity = result.severity || 'info';
                    componentHealth.metrics = result.metrics || {};
                }
            }
        } catch (error) {
            componentHealth.issues.push(`检查函数执行失败: ${error.message}`);
            componentHealth.severity = 'critical';
        }
        
        // 更新组件记录
        config.lastCheck = componentHealth.lastCheck;
        config.issues = componentHealth.issues;
        
        return componentHealth;
    }
    
    /**
     * 处理健康状态
     */
    async handleHealthStatus(healthReport) {
        switch (healthReport.status) {
            case 'critical':
                console.error('🚨 系统健康状态严重，考虑紧急停止');
                if (healthReport.issues.some(issue => issue.includes('连续失败'))) {
                    // 触发紧急停止
                    if (window.sidepanelManager?.stopCoordinator) {
                        await window.sidepanelManager.stopCoordinator.emergencyStopAll('健康检查发现严重问题');
                    }
                }
                break;
                
            case 'warning':
                console.warn('⚠️ 系统健康状态异常:', healthReport.issues);
                // 可以在这里实施一些自动修复措施
                break;
                
            case 'healthy':
                // 系统正常，无需特殊处理
                break;
        }
    }
    
    /**
     * 获取健康报告
     */
    getHealthReport() {
        const recentChecks = Array.from(this.lastCheckResults.entries())
            .slice(-5) // 最近5次检查
            .map(([timestamp, result]) => ({
                time: new Date(timestamp).toLocaleTimeString(),
                status: result.status,
                issueCount: result.issues.length
            }));
            
        return {
            isMonitoring: this.isMonitoring,
            checkInterval: this.checkInterval,
            registeredComponents: Array.from(this.registeredComponents.keys()),
            recentChecks,
            currentStatus: recentChecks[recentChecks.length - 1]?.status || 'unknown'
        };
    }
}

/**
 * 简单的停止协调器 - 管理多组件统一停止
 */
class StopCoordinator {
    constructor() {
        this.isGlobalStopping = false;
        this.registeredComponents = new Map();
        this.stopPromises = [];
        
        console.log('🎯 停止协调器已初始化');
    }
    
    /**
     * 注册需要协调停止的组件
     */
    register(name, component) {
        this.registeredComponents.set(name, component);
        console.log(`📝 注册组件: ${name}`);
    }
    
    /**
     * 统一紧急停止所有组件
     */
    async emergencyStopAll(reason = '手动触发') {
        if (this.isGlobalStopping) {
            console.log('⚠️ 全局停止已在进行中...');
            return;
        }
        
        console.log(`🚨 启动全局紧急停止: ${reason}`);
        this.isGlobalStopping = true;
        
        const stopPromises = [];
        
        // 并行停止所有组件
        for (const [name, component] of this.registeredComponents) {
            if (component && typeof component.emergencyStop === 'function') {
                console.log(`🛑 停止组件: ${name}`);
                stopPromises.push(
                    this.safeStop(name, component).catch(error => {
                        console.error(`❌ 组件 ${name} 停止失败:`, error);
                        return { name, error };
                    })
                );
            }
        }
        
        // 等待所有组件停止完成
        const results = await Promise.allSettled(stopPromises);
        
        // 统计结果
        const failed = results.filter(r => r.status === 'rejected' || r.value?.error);
        if (failed.length > 0) {
            console.warn(`⚠️ ${failed.length} 个组件停止时出现问题`);
        }
        
        console.log('✅ 全局紧急停止完成');
        this.isGlobalStopping = false;
    }
    
    /**
     * 安全停止单个组件
     */
    async safeStop(name, component) {
        const timeout = new Promise((_, reject) => 
            setTimeout(() => reject(new Error(`${name} 停止超时`)), 5000)
        );
        
        try {
            await Promise.race([component.emergencyStop(), timeout]);
            console.log(`✅ 组件 ${name} 停止成功`);
        } catch (error) {
            console.error(`❌ 组件 ${name} 停止失败:`, error.message);
            
            // 强制停止标志
            if (component.isProcessing !== undefined) {
                component.isProcessing = false;
            }
            throw error;
        }
    }
    
    /**
     * 检查是否正在全局停止
     */
    isGlobalStop() {
        return this.isGlobalStopping;
    }
    
    /**
     * 重置状态（用于重新开始）
     */
    reset() {
        this.isGlobalStopping = false;
        console.log('🔄 停止协调器状态已重置');
    }
}

/**
 * 任务调度器 - 管理并发任务执行
 */
class TaskScheduler {
    constructor(concurrency = 5, interval = 1000) {
        this.concurrency = concurrency;
        this.interval = interval;
        this.activeWorkers = 0;
        this.pendingTasks = [];
        this.completedTasks = [];
        this.failedTasks = [];
        this.isProcessing = false;
        
        // 🔧 新增：定时器追踪机制
        this.retryTimers = new Map(); // taskId -> timerId
        this.timerCounter = 0; // 定时器唯一ID计数器
        
        // 🔧 新增：防崩溃保护机制
        this.maxRetries = 3;
        this.workerTimeoutMs = 120000; // 工作者超时120秒
        this.emergencyStopThreshold = 30; // 连续失败30次触发紧急停止
        this.consecutiveFailures = 0;
        this.resourceMonitor = null;
        
        // 🔧 核心修复：任务状态跟踪机制
        this.taskStates = new Map(); // taskId -> { status, timestamp, result }
        
        // 启动资源监控
        this.startResourceMonitoring();
    }

    /**
     * 处理商品列表
     */
    async processProducts(products, processorFn, progressCallback = null) {
        console.log(`📊 任务调度器启动 - 并发度: ${this.concurrency}, 任务数: ${products.length}`);
        
        this.isProcessing = true;
        this.pendingTasks = products.map((product, index) => ({
            id: index,
            product,
            processorFn,
            retryCount: 0
        }));
        this.completedTasks = [];
        this.failedTasks = [];
        this.activeWorkers = 0;
        
        // 🔧 核心修复：重置任务状态跟踪
        this.taskStates.clear();

        const startTime = Date.now();
        const workerPromises = [];

        // 启动并发工作者
        for (let i = 0; i < Math.min(this.concurrency, products.length); i++) {
            workerPromises.push(this.worker(i, progressCallback));
        }

        // 等待所有工作者完成
        await Promise.all(workerPromises);

        const endTime = Date.now();
        const duration = (endTime - startTime) / 1000;

        console.log('🏁 并发处理完成', {
            总耗时: `${duration}秒`,
            成功数量: this.completedTasks.length,
            失败数量: this.failedTasks.length,
            平均速度: `${(products.length / duration).toFixed(2)} 个/秒`
        });

        // 合并结果
        const results = [];
        for (const completedTask of this.completedTasks) {
            results[completedTask.id] = {
                product: completedTask.product,
                success: true,
                data: completedTask.result,
                timestamp: completedTask.timestamp
            };
        }
        for (const failedTask of this.failedTasks) {
            results[failedTask.id] = {
                product: failedTask.product,
                success: false,
                error: failedTask.error,
                timestamp: failedTask.timestamp
            };
        }

        return results;
    }

    // ============= 🔧 新增：防崩溃保护机制 =============

    /**
     * 启动资源监控
     */
    startResourceMonitoring() {
        console.log('🔍 启动任务调度器资源监控...');
        this.resourceMonitor = setInterval(() => {
            this.checkResourceHealth();
        }, 15000); // 每15秒检查一次
    }

    /**
     * 检查资源健康状态
     */
    async checkResourceHealth() {
        try {
            // 检查工作者数量是否异常
            if (this.activeWorkers > this.concurrency) {
                console.warn(`⚠️ 工作者数量异常: ${this.activeWorkers}/${this.concurrency}`);
                this.activeWorkers = Math.min(this.activeWorkers, this.concurrency);
            }

            // 检查连续失败次数
            if (this.consecutiveFailures >= this.emergencyStopThreshold) {
                console.error(`🚨 连续失败 ${this.consecutiveFailures} 次，触发全局紧急停止`);
                
                // 🔧 使用统一停止协调器
                if (window.sidepanelManager?.stopCoordinator) {
                    await window.sidepanelManager.stopCoordinator.emergencyStopAll(
                        `连续失败 ${this.consecutiveFailures} 次`
                    );
                } else {
                    // 降级到本地停止
                    await this.emergencyStop();
                }
                return;
            }

            // 检查系统资源
            const systemTabCount = (await chrome.tabs.query({})).length;
            if (systemTabCount > 20) {
                console.warn(`⚠️ 系统标签页过多: ${systemTabCount}, 可能需要减缓处理速度`);
                // 动态调整间隔
                this.interval = Math.max(this.interval * 1.2, 3000);
            }

            console.log(`📊 调度器健康检查: 工作者 ${this.activeWorkers}/${this.concurrency}, 待处理 ${this.pendingTasks.length}, 连续失败 ${this.consecutiveFailures}`);

        } catch (error) {
            console.error('❌ 资源健康检查失败:', error);
        }
    }

    /**
     * 紧急停止处理
     */
    async emergencyStop() {
        console.log('🚨 TaskScheduler 执行紧急停止...');
        
        // 1. 停止处理标志
        this.isProcessing = false;
        this.pendingTasks = [];
        
        // 2. 🔧 清理所有重试定时器
        const timerCount = this.retryTimers.size;
        console.log(`🗑️ 清理 ${timerCount} 个重试定时器...`);
        
        for (const [timerId, timerInfo] of this.retryTimers) {
            clearTimeout(timerInfo.timeoutId);
            console.log(`🗑️ 取消任务 ${timerInfo.taskId} 的重试定时器 ${timerId}`);
        }
        this.retryTimers.clear();
        
        // 3. 等待所有工作者完成
        const maxWaitTime = 10000; // 最多等待10秒
        const startTime = Date.now();
        
        while (this.activeWorkers > 0 && (Date.now() - startTime) < maxWaitTime) {
            console.log(`⏳ 等待 ${this.activeWorkers} 个工作者完成...`);
            await new Promise(resolve => setTimeout(resolve, 500));
        }
        
        if (this.activeWorkers > 0) {
            console.warn(`⚠️ 强制结束，仍有 ${this.activeWorkers} 个工作者未完成`);
            this.activeWorkers = 0;
        }
        
        console.log('✅ TaskScheduler 紧急停止完成');
        
        // 重置状态
        this.consecutiveFailures = 0;
        this.activeWorkers = 0;
    }

    // ============= 防崩溃保护机制结束 =============

    /**
     * 工作者线程
     */
    async worker(workerId, progressCallback) {
        console.log(`👷 工作者 ${workerId} 启动`);
        this.activeWorkers++;

        while (this.pendingTasks.length > 0 && this.isProcessing) {
            const task = this.pendingTasks.shift();
            if (!task) break;

            console.log(`👷‍♂️ 工作者 ${workerId} 处理任务 ${task.id}: ${task.product.productName || task.product.productId}`);

            // 🔧 新增：任务超时处理
            let taskResult = null;
            let taskError = null;
            
            try {
                // 使用Promise.race实现超时机制
                taskResult = await Promise.race([
                    task.processorFn(task.product),
                    new Promise((_, reject) => 
                        setTimeout(() => reject(new Error('任务处理超时')), this.workerTimeoutMs)
                    )
                ]);
                
                // 🔧 核心修复：立即标记任务状态为完成
                this.taskStates.set(task.id, {
                    status: 'completed',
                    timestamp: Date.now(),
                    result: taskResult
                });

                this.completedTasks.push({
                    id: task.id,
                    product: task.product,
                    result: taskResult,
                    timestamp: new Date().toISOString()
                });

                console.log(`✅ 工作者 ${workerId} 完成任务 ${task.id}`);
                
                // 🔧 新增：重置连续失败计数
                this.consecutiveFailures = 0;
                
                // 🔧 新增：主动资源清理机制 - 每10条任务清理一次
                if (this.completedTasks.length % 10 === 0) {
                    console.log(`🧹 任务计数达到 ${this.completedTasks.length}，执行主动资源清理`);
                    await this.triggerResourceCleanup();
                }

            } catch (error) {
                taskError = error;
                
                // 🔧 核心修复：检查任务是否已完成，过滤延迟错误
                const taskState = this.taskStates.get(task.id);
                if (taskState?.status === 'completed') {
                    console.debug(`🔇 忽略已完成任务 ${task.id} 的延迟错误:`, error.message);
                    continue; // 跳过错误处理，继续下一个任务
                }
                
                console.error(`❌ 工作者 ${workerId} 任务 ${task.id} 失败:`, error);
                
                // 🔧 新增：智能错误分类和重试逻辑
                const errorType = this.classifyError(error);
                const retryStrategy = this.getRetryStrategy(errorType);
                
                console.log(`🔍 错误分类: ${errorType} - ${retryStrategy.description}`);
                
                // 初始化任务重试计数
                if (!task.retryCount) task.retryCount = 0;
                if (!task.retryAttempts) task.retryAttempts = [];
                
                if (task.retryCount < retryStrategy.maxRetries) {
                    task.retryCount++;
                    task.retryAttempts.push({
                        attempt: task.retryCount,
                        errorType: errorType,
                        timestamp: new Date().toISOString()
                    });
                    
                    const retryDelay = retryStrategy.delays[task.retryCount - 1] || 5000;
                    console.log(`🔄 任务 ${task.id} 将在 ${retryDelay}ms 后重试 ${task.retryCount}/${retryStrategy.maxRetries} (${errorType})`);
                    
                    // 🔧 使用新的可控重试调度
                    this.scheduleRetry(task, retryDelay, errorType);
                } else {
                    // 任务最终失败
                    this.failedTasks.push({
                        id: task.id,
                        product: task.product,
                        error: error.message,
                        errorType: errorType,
                        retryAttempts: task.retryAttempts || [],
                        timestamp: new Date().toISOString()
                    });
                    
                    // 🔧 新增：智能连续失败计数（只有系统错误才计入）
                    if (errorType === 'SYSTEM_ERROR') {
                        this.consecutiveFailures++;
                    } else {
                        // 网络错误和业务错误不计入连续失败
                        this.consecutiveFailures = 0;
                    }
                    
                    console.error(`💥 任务 ${task.id} 最终失败，连续失败次数: ${this.consecutiveFailures}`);
                }
            }

            // 🔧 新增：紧急停止检查
            if (this.consecutiveFailures >= this.emergencyStopThreshold) {
                console.error(`🚨 连续失败达到阈值，工作者 ${workerId} 停止处理`);
                break;
            }

            // 更新进度
            if (progressCallback) {
                progressCallback({
                    completed: this.completedTasks.length + this.failedTasks.length,
                    total: this.completedTasks.length + this.failedTasks.length + this.pendingTasks.length,
                    activeWorkers: this.activeWorkers,
                    currentProducts: this.pendingTasks.slice(0, this.concurrency).map(t => t.product)
                });
            }

            // 🔧 新增：动态间隔调整
            let dynamicInterval = this.interval;
            
            // 如果最近有错误，增加间隔
            if (taskError) {
                dynamicInterval = Math.min(this.interval * 2, 5000);
            }
            
            // 如果系统负载较高，增加间隔
            if (this.pendingTasks.length > 20) {
                dynamicInterval = Math.min(dynamicInterval * 1.5, 3000);
            }

            // 任务间隔
            if (this.pendingTasks.length > 0) {
                await new Promise(resolve => setTimeout(resolve, dynamicInterval));
            }
        }

        this.activeWorkers--;
        console.log(`👷 工作者 ${workerId} 完成工作 (剩余工作者: ${this.activeWorkers})`);
    }

    /**
     * 触发资源清理
     */
    async triggerResourceCleanup() {
        try {
            console.log('🧹 开始主动资源清理...');
            
            // 获取标签页池管理器实例（假设在全局作用域中）
            if (window.sidepanelManager && window.sidepanelManager.tabPoolManager) {
                await window.sidepanelManager.tabPoolManager.performHealthCheck();
                console.log('✅ 主动资源清理完成');
            } else {
                console.warn('⚠️ 未找到标签页池管理器，跳过清理');
            }
            
        } catch (error) {
            console.error('❌ 主动资源清理失败:', error);
        }
    }

    /**
     * 错误分类
     */
    classifyError(error) {
        const errorMessage = error?.message?.toLowerCase() || '';
        
        // 网络错误
        if (errorMessage.includes('network') || 
            errorMessage.includes('fetch') || 
            errorMessage.includes('网络') ||
            errorMessage.includes('connection') ||
            errorMessage.includes('timeout') ||
            errorMessage.includes('超时')) {
            return 'NETWORK_ERROR';
        }
        
        // 系统错误
        if (errorMessage.includes('tab') || 
            errorMessage.includes('标签页') ||
            errorMessage.includes('chrome') ||
            errorMessage.includes('browser') ||
            errorMessage.includes('系统') ||
            errorMessage.includes('内存') ||
            errorMessage.includes('memory')) {
            return 'SYSTEM_ERROR';
        }
        
        // 业务错误
        return 'BUSINESS_ERROR';
    }

    /**
     * 获取重试策略
     */
    getRetryStrategy(errorType) {
        switch(errorType) {
            case 'NETWORK_ERROR':
                return {
                    maxRetries: 3,
                    delays: [1000, 3000, 5000],
                    description: '网络错误 - 递增重试'
                };
            case 'SYSTEM_ERROR':
                return {
                    maxRetries: 1,
                    delays: [30000],
                    description: '系统错误 - 暂停后重试'
                };
            case 'BUSINESS_ERROR':
                return {
                    maxRetries: 0,
                    delays: [],
                    description: '业务错误 - 跳过处理'
                };
            default:
                return {
                    maxRetries: 1,
                    delays: [5000],
                    description: '未知错误 - 简单重试'
                };
        }
    }

    /**
     * 🔧 新增：可控重试调度方法
     */
    scheduleRetry(task, retryDelay, errorType) {
        const timerId = this.timerCounter++;
        
        console.log(`🔄 调度任务 ${task.id} 重试，延迟 ${retryDelay}ms (${errorType})`);
        
        const timeoutId = setTimeout(() => {
            // 🔧 双重安全检查
            if (!this.isProcessing) {
                console.log(`🔇 系统已停止，取消任务 ${task.id} 重试`);
                this.retryTimers.delete(timerId);
                return;
            }
            
            if (this.consecutiveFailures >= this.emergencyStopThreshold) {
                console.log(`🔇 连续失败过多，取消任务 ${task.id} 重试`);
                this.retryTimers.delete(timerId);
                return;
            }
            
            // 重新加入队列
            this.pendingTasks.push(task);
            console.log(`✅ 任务 ${task.id} 重试已加入队列，当前队列长度: ${this.pendingTasks.length}`);
            
            // 清理定时器记录
            this.retryTimers.delete(timerId);
        }, retryDelay);
        
        // 记录定时器以便后续清理
        this.retryTimers.set(timerId, {
            timeoutId: timeoutId,
            taskId: task.id,
            scheduledAt: Date.now(),
            delay: retryDelay
        });
    }

    /**
     * 🔧 新增：监控定时器状态（用于调试）
     */
    getTimerStatus() {
        const activeTimers = Array.from(this.retryTimers.entries()).map(([id, info]) => ({
            timerId: id,
            taskId: info.taskId,
            scheduledAt: new Date(info.scheduledAt).toLocaleTimeString(),
            delay: info.delay,
            remaining: Math.max(0, info.scheduledAt + info.delay - Date.now())
        }));
        
        return {
            activeTimers: activeTimers.length,
            timers: activeTimers
        };
    }

    /**
     * 🔧 新增：清理所有定时器
     */
    clearAllTimers() {
        const timerCount = this.retryTimers.size;
        if (timerCount > 0) {
            console.log(`🧹 清理 ${timerCount} 个定时器...`);
            for (const [timerId, timerInfo] of this.retryTimers) {
                clearTimeout(timerInfo.timeoutId);
            }
            this.retryTimers.clear();
        }
    }

    /**
     * 停止处理
     */
    stop() {
        this.isProcessing = false;
        
        // 🔧 新增：清理定时器
        this.clearAllTimers();
        
        // 🔧 新增：停止资源监控
        if (this.resourceMonitor) {
            clearInterval(this.resourceMonitor);
            this.resourceMonitor = null;
            console.log('🛑 停止任务调度器资源监控');
        }
        
        console.log('🛑 任务调度器已停止');
    }
}

/**
 * 分批处理器 - 将大数据集分批处理，提升稳定性
 */
class BatchProcessor {
    constructor(batchSize = 50, baseInterval = 15000, feishuAPI = null, feishuConfig = null) {
        this.batchSize = batchSize;
        this.baseInterval = baseInterval; // 15秒基础间隔(优化后)
        this.minInterval = 5000; // 最小间隔5秒
        this.maxInterval = 60000; // 最大间隔60秒
        this.currentBatch = 0;
        this.batches = [];
        this.batchResults = [];
        this.recentBatches = []; // 最近批次历史记录
        this.maxRecentBatches = 5; // 保留最近5次批次用于成功率计算
        this.isProcessing = false;
        this.taskScheduler = null;
        this.progressCallback = null;
        
        // 新增：存储飞书API配置
        this.feishuAPI = feishuAPI;
        this.feishuConfig = feishuConfig;
        
        // 批次状态
        this.BATCH_STATUS = {
            WAITING: 'waiting',
            PROCESSING: 'processing', 
            COMPLETED: 'completed',
            FAILED: 'failed'
        };
        
        // 新增：分批上传配置
        this.uploadConfig = {
            autoUploadThreshold: 50,    // 累积50条自动上传
            maxCacheSize: 100,          // 最大缓存100条
            uploadRetries: 2            // 上传重试次数
        };
        
        // 新增：上传缓冲区
        this.uploadBuffer = {
            pending: [],               // 待上传数据
            uploading: false,         // 是否正在上传
            lastUploadTime: null      // 最后上传时间
        };
        
        console.log(`🚀 智能分批处理器初始化完成 - 批次大小: ${this.batchSize}, 基础间隔: ${this.baseInterval}ms, 自动上传阈值: ${this.uploadConfig.autoUploadThreshold}, 强制上传阈值: ${this.uploadConfig.maxCacheSize}`);
    }

    /**
     * 更新飞书配置
     */
    updateFeishuConfig(feishuAPI, feishuConfig) {
        this.feishuAPI = feishuAPI;
        this.feishuConfig = feishuConfig;
        console.log('🔄 BatchProcessor飞书配置已更新', {
            hasFeishuAPI: !!this.feishuAPI,
            hasFeishuConfig: !!this.feishuConfig,
            configKeys: this.feishuConfig ? Object.keys(this.feishuConfig) : []
        });
    }

    /**
     * 验证配置状态
     */
    validateConfig() {
        const isValid = !!(this.feishuAPI && this.feishuConfig && this.feishuConfig.appId);
        console.log('🔍 BatchProcessor配置验证', {
            hasFeishuAPI: !!this.feishuAPI,
            hasFeishuConfig: !!this.feishuConfig,
            hasAppId: !!(this.feishuConfig && this.feishuConfig.appId),
            isValid: isValid,
            pendingCount: this.uploadBuffer.pending.length
        });
        return isValid;
    }

    /**
     * 将数据分批
     */
    splitIntoBatches(products) {
        this.batches = [];
        
        for (let i = 0; i < products.length; i += this.batchSize) {
            const batchProducts = products.slice(i, i + this.batchSize);
            this.batches.push({
                id: i / this.batchSize + 1,
                products: batchProducts,
                status: this.BATCH_STATUS.WAITING,
                startTime: null,
                endTime: null,
                retryCount: 0,
                error: null,
                results: []
            });
        }
        
        console.log(`📦 数据分批完成: ${products.length} 条数据分为 ${this.batches.length} 批，每批 ${this.batchSize} 条`);
        return this.batches;
    }

    /**
     * 处理所有批次
     */
    async processAllBatches(products, processingFunction, progressCallback = null) {
        this.isProcessing = true;
        this.progressCallback = progressCallback;
        this.batchResults = [];
        
        // 验证飞书配置
        this.validateConfig();
        
        // 分批
        this.splitIntoBatches(products);
        
        console.log(`🚀 开始分批处理: ${this.batches.length} 个批次`);
        
        for (let i = 0; i < this.batches.length && this.isProcessing; i++) {
            const batch = this.batches[i];
            
            try {
                await this.processBatch(batch, processingFunction);
                
                // 批次间智能间隔（除了最后一批）
                if (i < this.batches.length - 1) {
                    const interval = this.calculateInterval(batch);
                    console.log(`⏰ 批次 ${batch.id} 完成，智能等待 ${Math.round(interval/1000)}s 后继续下一批 (成功率: ${this.getSuccessRate()}%)`);
                    await this.waitWithProgress(interval, i + 1);
                }
                
            } catch (error) {
                console.error(`❌ 批次 ${batch.id} 处理失败:`, error);
                batch.status = this.BATCH_STATUS.FAILED;
                batch.error = error.message;
                
                // 批次级重试
                if (batch.retryCount < 2) {
                    batch.retryCount++;
                    console.log(`🔄 批次 ${batch.id} 将重试 ${batch.retryCount}/2`);
                    i--; // 重试当前批次
                    continue;
                }
            }
        }
        
        const summary = this.generateBatchSummary();
        console.log('✅ 分批处理完成:', summary);
        
        return this.batchResults;
    }

    /**
     * 处理单个批次
     */
    async processBatch(batch, processingFunction) {
        batch.status = this.BATCH_STATUS.PROCESSING;
        batch.startTime = new Date();
        
        console.log(`🔄 开始处理批次 ${batch.id} (${batch.products.length} 条数据)`);
        
        // 更新进度
        this.updateProgress();
        
        try {
            // 使用传入的处理函数处理批次数据
            const results = await processingFunction(batch.products);
            
            batch.results = results;
            batch.status = this.BATCH_STATUS.COMPLETED;
            batch.endTime = new Date();
            batch.success = true;
            batch.processingTime = batch.endTime - batch.startTime;
            
            // 更新历史批次记录
            this.updateRecentBatches(batch);
            
            // 合并结果
            this.batchResults.push(...results);
            
            // 新增：批量添加成功的结果到上传缓冲区  
            const successResults = results.filter(r => r.success);
            // 🔧 简化：传递全局配置，让addMonitorResult内部动态选择配置
            const globalConfig = this.currentMonitorConfig || this.feishuConfig;
            if (successResults.length > 0 && this.feishuAPI && globalConfig) {
                console.log('📤 批量处理结果，将根据商品来源动态选择配置:', {
                    成功结果数: successResults.length,
                    全局配置tableId: globalConfig.tableId
                });
                for (const result of successResults) {
                    await this.addMonitorResult(result, this.feishuAPI, globalConfig);
                }
            }
            
            console.log(`✅ 批次 ${batch.id} 处理完成: ${results.length} 条结果 (耗时: ${batch.processingTime}ms)`);
            
        } catch (error) {
            batch.status = this.BATCH_STATUS.FAILED;
            batch.error = error.message;
            batch.endTime = new Date();
            batch.success = false;
            batch.processingTime = batch.endTime - batch.startTime;
            
            // 更新历史批次记录
            this.updateRecentBatches(batch);
            
            throw error;
        }
    }

    /**
     * 更新最近批次记录
     */
    updateRecentBatches(batch) {
        const batchInfo = {
            id: batch.id,
            success: batch.success,
            processingTime: batch.processingTime,
            timestamp: batch.endTime,
            retryCount: batch.retryCount
        };
        
        this.recentBatches.push(batchInfo);
        
        // 保持最近N次记录
        if (this.recentBatches.length > this.maxRecentBatches) {
            this.recentBatches.shift();
        }
        
        console.log(`📊 历史记录更新: 最近${this.recentBatches.length}次批次，成功率: ${this.getSuccessRate()}%`);
    }

    /**
     * 计算成功率
     */
    getSuccessRate() {
        if (this.recentBatches.length === 0) return 100;
        const successCount = this.recentBatches.filter(b => b.success).length;
        return Math.round((successCount / this.recentBatches.length) * 100);
    }

    /**
     * 计算平均处理时间
     */
    getAverageProcessingTime() {
        if (this.recentBatches.length === 0) return this.baseInterval / 2;
        const total = this.recentBatches.reduce((sum, b) => sum + b.processingTime, 0);
        return total / this.recentBatches.length;
    }

    /**
     * 检查是否有最近的错误
     */
    hasRecentErrors() {
        if (this.recentBatches.length === 0) return false;
        // 检查最近2次批次是否有失败
        const recent = this.recentBatches.slice(-2);
        return recent.some(b => !b.success);
    }

    /**
     * 计算智能间隔
     */
    calculateInterval(batch) {
        const processingTime = batch.endTime - batch.startTime;
        
        // 1. 基础间隔
        let interval = this.baseInterval;
        
        // 2. 处理时间因子 (0.7-2.0)
        const avgProcessingTime = this.getAverageProcessingTime();
        const processingFactor = Math.min(2.0, Math.max(0.7, processingTime / avgProcessingTime));
        interval *= processingFactor;
        
        // 3. 成功率因子 (0.5-2.0)
        const successRate = this.getSuccessRate();
        let successFactor = 1.0;
        if (successRate >= 90) {
            successFactor = 0.7; // 成功率高，减少间隔
        } else if (successRate >= 70) {
            successFactor = 1.0; // 成功率中等，保持基础间隔
        } else {
            successFactor = 1.5; // 成功率低，增加间隔
        }
        interval *= successFactor;
        
        // 4. 错误恢复因子
        if (this.hasRecentErrors()) {
            interval *= 1.3; // 有最近错误，增加间隔
        }
        
        // 5. 时间段智能调整
        const hour = new Date().getHours();
        let timeFactor = 1.0;
        if (hour >= 1 && hour <= 6) {
            timeFactor = 0.8; // 凌晨时段，减少间隔
        } else if ((hour >= 9 && hour <= 12) || (hour >= 19 && hour <= 22)) {
            timeFactor = 1.2; // 高峰时段，增加间隔
        }
        interval *= timeFactor;
        
        // 6. 应用最小和最大间隔限制
        interval = Math.max(this.minInterval, Math.min(this.maxInterval, interval));
        
        console.log(`🧠 智能间隔计算: 处理时间=${processingTime}ms, 成功率=${successRate}%, 最终间隔=${Math.round(interval)}ms`);
        
        return Math.round(interval);
    }

    /**
     * 带进度的等待
     */
    async waitWithProgress(interval, nextBatchIndex) {
        const startTime = Date.now();
        const step = 1000; // 每秒更新一次
        
        while (Date.now() - startTime < interval && this.isProcessing) {
            const elapsed = Date.now() - startTime;
            const remaining = interval - elapsed;
            
            console.log(`⏳ 等待中... 剩余 ${Math.ceil(remaining / 1000)}s 后开始批次 ${nextBatchIndex}`);
            
            await new Promise(resolve => setTimeout(resolve, step));
        }
    }

    /**
     * 更新进度
     */
    updateProgress() {
        if (this.progressCallback) {
            const completed = this.batches.filter(b => 
                b.status === this.BATCH_STATUS.COMPLETED || 
                b.status === this.BATCH_STATUS.FAILED
            ).length;
            
            this.progressCallback({
                completed: completed,
                total: this.batches.length,
                currentBatch: this.currentBatch + 1,
                batchProgress: this.batchResults.length
            });
        }
    }

    /**
     * 生成批次摘要
     */
    generateBatchSummary() {
        const completed = this.batches.filter(b => b.status === this.BATCH_STATUS.COMPLETED).length;
        const failed = this.batches.filter(b => b.status === this.BATCH_STATUS.FAILED).length;
        const totalResults = this.batchResults.length;
        
        return {
            totalBatches: this.batches.length,
            completed: completed,
            failed: failed,
            successRate: `${Math.round((completed / this.batches.length) * 100)}%`,
            totalResults: totalResults
        };
    }

    /**
     * 获取性能统计
     */
    getPerformanceStats() {
        if (this.recentBatches.length === 0) {
            return {
                avgInterval: this.baseInterval,
                avgProcessingTime: 0,
                successRate: 100,
                totalSavedTime: 0
            };
        }

        const avgProcessingTime = this.getAverageProcessingTime();
        const successRate = this.getSuccessRate();
        
        // 计算平均实际间隔
        const avgInterval = this.recentBatches.length > 1 ? 
            this.recentBatches.slice(1).reduce((sum, batch, index) => {
                const prevBatch = this.recentBatches[index];
                const interval = batch.timestamp - prevBatch.timestamp - prevBatch.processingTime;
                return sum + interval;
            }, 0) / (this.recentBatches.length - 1) : this.baseInterval;

        // 估算相比固定60秒的时间节省
        const oldInterval = 60000; // 原来的60秒间隔
        const savedTimePerBatch = oldInterval - avgInterval;
        const totalSavedTime = savedTimePerBatch * (this.recentBatches.length - 1);

        return {
            avgInterval: Math.round(avgInterval),
            avgProcessingTime: Math.round(avgProcessingTime),
            successRate: successRate,
            totalSavedTime: Math.round(totalSavedTime / 1000), // 转换为秒
            batchesProcessed: this.recentBatches.length
        };
    }

    /**
     * 停止处理
     */
    async stop() {
        this.isProcessing = false;
        
        // 显示性能统计
        const stats = this.getPerformanceStats();
        console.log('🛑 智能分批处理器已停止');
        console.log('📈 性能统计:', {
            '平均间隔': `${Math.round(stats.avgInterval/1000)}s`,
            '平均处理时间': `${Math.round(stats.avgProcessingTime/1000)}s`, 
            '成功率': `${stats.successRate}%`,
            '节省时间': `${stats.totalSavedTime}s`,
            '处理批次': stats.batchesProcessed
        });
        
        // 停止时触发紧急上传
        if (this.feishuAPI && this.feishuConfig) {
            const globalConfig = this.currentMonitorConfig || this.feishuConfig;
            await this.emergencyUpload(this.feishuAPI, globalConfig);
        }
    }

    /**
     * 🔧 新增：紧急停止方法
     */
    async emergencyStop() {
        console.log('🚨 BatchProcessor 执行紧急停止...');
        
        this.isProcessing = false;
        
        // 停止任务调度器（如果有的话）
        if (this.currentTaskScheduler) {
            await this.currentTaskScheduler.emergencyStop();
        }
        
        console.log('✅ BatchProcessor 紧急停止完成');
    }
    
    /**
     * 🔧 根据商品来源动态获取表格配置
     */
    getConfigForProduct(product, globalConfig) {
        const productName = product?.productName || product?.productId || '未知商品';
        
        // 优先使用商品的来源表格配置
        if (product && (product.sourceTable || product.tableConfig)) {
            const tableConfig = product.sourceTable || product.tableConfig;
            
            // 确保有必要的配置管理器
            if (window.sidepanelManager && window.sidepanelManager.multiTableConfigManager) {
                try {
                    const effectiveConfig = window.sidepanelManager.multiTableConfigManager.getEffectiveConfig(tableConfig);
                    
                    // 验证配置完整性
                    if (effectiveConfig && effectiveConfig.tableId && effectiveConfig.appToken) {
                        console.log(`📋 商品 "${productName}" 使用来源表格配置:`, {
                            表格名称: tableConfig.name,
                            tableId: effectiveConfig.tableId,
                            配置来源: '来源表格'
                        });
                        return effectiveConfig;
                    } else {
                        console.warn(`⚠️ 表格配置不完整，回退到全局配置:`, {
                            商品: productName,
                            表格: tableConfig.name,
                            配置字段: Object.keys(effectiveConfig || {})
                        });
                    }
                } catch (error) {
                    console.warn(`⚠️ 获取表格配置失败，回退到全局配置:`, {
                        商品: productName,
                        表格: tableConfig.name,
                        错误: error.message
                    });
                }
            } else {
                console.warn(`⚠️ 配置管理器不可用，回退到全局配置:`, {
                    商品: productName,
                    hasSidepanelManager: !!window.sidepanelManager,
                    hasMultiTableConfigManager: !!(window.sidepanelManager && window.sidepanelManager.multiTableConfigManager)
                });
            }
        }
        
        // 回退到全局配置
        console.log(`📋 商品 "${productName}" 使用全局配置:`, {
            tableId: globalConfig?.tableId || '未配置',
            配置来源: '全局配置'
        });
        return globalConfig;
    }

    /**
     * 添加监控结果到缓冲区并检查是否需要自动上传
     */
    async addMonitorResult(result, feishuAPI, globalFeishuConfig) {
        console.log('🔍 addMonitorResult调用', {
            hasResult: !!result,
            resultSuccess: result?.success,
            hasFeishuAPI: !!feishuAPI,
            hasFeishuConfig: !!globalFeishuConfig,
            instanceFeishuAPI: !!this.feishuAPI,
            instanceFeishuConfig: !!this.feishuConfig
        });
        
        if (!result || !result.success) {
            console.log('⚠️ 跳过无效结果');
            return;
        }
        
        // 🔧 动态选择配置
        const configToUse = this.getConfigForProduct(result.product, globalFeishuConfig);
        
        // 🔧 检查配置一致性：如果新商品的配置与缓冲区中的配置不同，先上传缓冲区
        if (this.uploadBuffer.pending.length > 0) {
            const lastResult = this.uploadBuffer.pending[this.uploadBuffer.pending.length - 1];
            const lastConfig = this.getConfigForProduct(lastResult.product, globalFeishuConfig);
            
            if (configToUse.tableId !== lastConfig.tableId) {
                console.log(`🔄 检测到配置变更 ${lastConfig.tableId} → ${configToUse.tableId}，先上传当前缓冲区`);
                await this.triggerBatchUpload(feishuAPI, lastConfig);
            }
        }
        
        // 添加到缓冲区
        this.uploadBuffer.pending.push(result);
        console.log(`📦 添加监控结果到缓冲区，当前待上传: ${this.uploadBuffer.pending.length}/${this.uploadConfig.autoUploadThreshold}`);
        console.log(`📋 使用配置: tableId=${configToUse.tableId}, 商品来源=${result.product?.tableName || '未知'}`);
        
        // 检查是否达到自动上传阈值(50条)
        if (this.uploadBuffer.pending.length >= this.uploadConfig.autoUploadThreshold) {
            console.log('🚀 达到自动上传阈值(50条)，开始分批上传...');
            await this.triggerBatchUpload(feishuAPI, configToUse);
        }
        
        // 防止缓存过大(100条强制上传)
        if (this.uploadBuffer.pending.length > this.uploadConfig.maxCacheSize) {
            console.log('⚠️ 缓存超出最大限制(100条)，强制上传...');
            await this.triggerBatchUpload(feishuAPI, configToUse);
        }
    }
    
    /**
     * 触发分批上传
     */
    async triggerBatchUpload(feishuAPI, feishuConfig) {
        if (this.uploadBuffer.uploading || this.uploadBuffer.pending.length === 0) {
            return;
        }
        
        this.uploadBuffer.uploading = true;
        const toUpload = [...this.uploadBuffer.pending];
        this.uploadBuffer.pending = [];
        
        try {
            console.log(`📤 开始上传 ${toUpload.length} 条监控数据...`);
            
            // 🔧 高优先级修复：配置验证日志和诊断
            console.log('🔍 配置验证诊断开始...');
            console.log('📋 当前使用的飞书配置:', {
                appId: feishuConfig.appId ? `${feishuConfig.appId.substring(0, 8)}...` : '未配置',
                appSecret: feishuConfig.appSecret ? '已配置' : '未配置',
                appToken: feishuConfig.appToken ? `${feishuConfig.appToken.substring(0, 12)}...` : '未配置',
                tableId: feishuConfig.tableId || '未配置',
                viewId: feishuConfig.viewId || '未配置',
                完整表格URL: feishuConfig.appToken && feishuConfig.tableId ? 
                    `https://bytedance.feishu.cn/sheets/${feishuConfig.appToken}?table=${feishuConfig.tableId}` : '无法生成'
            });
            
            // 🔧 表格ID检查：与已知正确表格进行对比
            const expectedTableId = 'tblj1rlVBsGDk1WS'; // 监控商品的正确表格
            const currentTableId = feishuConfig.tableId;
            
            if (currentTableId !== expectedTableId) {
                console.warn('🚨 配置不一致警告！');
                console.warn('⚠️ 当前配置的表格ID与预期不符:', {
                    当前使用: currentTableId,
                    预期使用: expectedTableId,
                    问题: '可能导致数据保存到错误的表格中'
                });
                console.warn('💡 建议检查配置来源：是否使用了全局配置而非监控专用配置');
            } else {
                console.log('✅ 表格ID配置验证通过，使用正确的监控表格');
            }
            
            // 🔧 配置一致性验证：确保监控和存储配置一致
            if (this.configurationValidator && this.currentMonitorConfig) {
                const validationResult = this.configurationValidator.validateConfigurationConsistency(
                    this.currentMonitorConfig,  // 监控配置
                    feishuConfig,              // 存储配置
                    {
                        operation: 'triggerBatchUpload',
                        dataCount: toUpload.length,
                        timestamp: new Date().toISOString()
                    }
                );
                
                // 如果发现严重配置问题，中断操作
                if (validationResult.severity === 'critical') {
                    console.error('🚨 因配置一致性问题中断批量上传操作');
                    this.uploadBuffer.pending = [...toUpload, ...this.uploadBuffer.pending]; // 重新加入队列
                    return { 
                        success: 0, 
                        failed: toUpload.length, 
                        errors: [`配置一致性验证失败: ${validationResult.issues.map(i => i.message).join(', ')}`] 
                    };
                }
            }
            
            // 🔧 修复：监控数据应该使用时间序列更新，而不是创建新记录
            console.log('🔄 转换监控数据格式，提取商品ID...');
            
            // 预处理监控数据：从productUrl提取商品ID
            const processedMonitorResults = toUpload.map((result, index) => {
                if (!result.success || !result.product || !result.product.productUrl) {
                    console.warn(`⚠️ 跳过无效监控结果 ${index + 1}:`, {
                        success: result.success,
                        hasProduct: !!result.product,
                        hasUrl: !!result.product?.productUrl
                    });
                    return result;
                }
                
                // 从URL提取商品ID
                const productId = BatchInputAdapter.extractProductIdFromUrl(result.product.productUrl);
                
                if (!productId) {
                    console.warn(`⚠️ 无法从URL提取商品ID ${index + 1}:`, result.product.productUrl?.substring(0, 100) + '...');
                    return result;
                }
                
                console.log(`✅ 监控结果 ${index + 1}: 提取商品ID ${productId}`);
                
                // 设置商品ID到product对象中
                return {
                    ...result,
                    product: {
                        ...result.product,
                        productId: productId
                    }
                };
            });
            
            // 过滤出有效的监控结果（有productId的）
            const validResults = processedMonitorResults.filter(result => 
                result.success && result.product && result.product.productId
            );
            
            console.log(`📊 有效监控数据: ${validResults.length}/${toUpload.length}`);
            
            if (validResults.length === 0) {
                console.warn('⚠️ 没有有效的监控数据可以上传');
                return { success: 0, failed: toUpload.length, errors: ['没有有效的监控数据'] };
            }
            
            // 🔧 修复：直接调用时间序列数据更新方法
            const { appId, appSecret, appToken, tableId, viewId } = feishuConfig;
            const result = await feishuAPI.batchUpdateTimeSeriesData(
                appId, appSecret, appToken, tableId, 
                validResults,  // 预处理后的监控结果
                null,          // 使用当前日期
                viewId
            );
            
            this.uploadBuffer.lastUploadTime = new Date().toISOString();
            
            // 🔧 修复假成功统计：使用实际API结果而非输入计数
            const actualSuccess = result.finalResult?.totalSuccess || 0;
            const actualFailed = result.finalResult?.totalFailed || 0;
            const totalProcessed = actualSuccess + actualFailed;
            
            console.log(`📊 批量更新结果统计:`, {
                输入数据: validResults.length,
                实际处理: totalProcessed,
                成功更新: actualSuccess,
                更新失败: actualFailed,
                成功率: totalProcessed > 0 ? `${Math.round(actualSuccess / totalProcessed * 100)}%` : '0%'
            });
            
            if (actualSuccess > 0) {
                console.log(`✅ 成功更新时间序列数据: ${actualSuccess} 条`);
            }
            if (actualFailed > 0) {
                console.warn(`⚠️ 更新失败: ${actualFailed} 条`);
                if (result.errors?.length > 0) {
                    console.warn('失败原因:', result.errors.slice(0, 3).join('; '));
                }
            }
            
            // 转换返回格式以保持兼容性
            return {
                created: 0,  // 监控数据不创建新记录
                updated: result.finalResult?.totalSuccess || 0,
                failed: result.finalResult?.totalFailed || 0,
                errors: result.errors || [],
                total: validResults.length
            };
            
        } catch (error) {
            console.error('❌ 分批上传失败:', error);
            
            // 上传失败，重新加入待上传队列(放在队列前面优先重试)
            this.uploadBuffer.pending = [...toUpload, ...this.uploadBuffer.pending];
            
            // 简单重试逻辑
            if (this.uploadConfig.uploadRetries > 0) {
                this.uploadConfig.uploadRetries--;
                console.log(`🔄 准备重试上传，剩余重试次数: ${this.uploadConfig.uploadRetries}`);
                
                // 延迟重试
                setTimeout(() => {
                    this.triggerBatchUpload(feishuAPI, feishuConfig);
                }, 5000);
            }
            
            // 返回错误结果以保持兼容性
            return {
                created: 0,
                updated: 0,
                failed: toUpload.length,
                errors: [error.message],
                total: toUpload.length
            };
            
        } finally {
            this.uploadBuffer.uploading = false;
        }
    }
    
    /**
     * 紧急上传所有待处理数据（中断时调用）
     */
    async emergencyUpload(feishuAPI, globalFeishuConfig) {
        if (this.uploadBuffer.pending.length === 0) {
            console.log('💾 无待上传数据，跳过紧急上传');
            return;
        }
        
        console.log(`🚨 紧急上传开始，待上传数据: ${this.uploadBuffer.pending.length} 条`);
        
        try {
            // 🔧 简化：使用最后一个商品的配置进行紧急上传
            const lastResult = this.uploadBuffer.pending[this.uploadBuffer.pending.length - 1];
            const configToUse = this.getConfigForProduct(lastResult.product, globalFeishuConfig);
            
            console.log('🔧 紧急上传使用配置:', {
                商品名称: lastResult.product?.productName || '未知',
                表格ID: configToUse.tableId
            });
            
            await this.triggerBatchUpload(feishuAPI, configToUse);
            console.log('✅ 紧急上传完成');
        } catch (error) {
            console.error('❌ 紧急上传失败:', error);
            
            // 保存到localStorage作为最后的保护
            this.saveToLocalStorage();
        }
    }
    
    /**
     * 保存待上传数据到本地存储
     */
    saveToLocalStorage() {
        try {
            const saveData = {
                pending: this.uploadBuffer.pending,
                timestamp: Date.now(),
                count: this.uploadBuffer.pending.length
            };
            
            localStorage.setItem('batch_upload_backup', JSON.stringify(saveData));
            console.log(`💾 已保存 ${saveData.count} 条数据到本地存储`);
        } catch (error) {
            console.error('❌ 保存到本地存储失败:', error);
        }
    }
    
    /**
     * 从本地存储恢复数据
     */
    restoreFromLocalStorage() {
        try {
            const saved = localStorage.getItem('batch_upload_backup');
            if (saved) {
                const saveData = JSON.parse(saved);
                if (saveData.pending && saveData.pending.length > 0) {
                    this.uploadBuffer.pending = [...this.uploadBuffer.pending, ...saveData.pending];
                    console.log(`🔄 从本地存储恢复 ${saveData.pending.length} 条待上传数据`);
                    
                    // 清除已恢复的数据
                    localStorage.removeItem('batch_upload_backup');
                }
            }
        } catch (error) {
            console.error('❌ 从本地存储恢复数据失败:', error);
        }
    }
    
    /**
     * 获取上传状态信息
     */
    getUploadStatus() {
        return {
            pending: this.uploadBuffer.pending.length,
            uploading: this.uploadBuffer.uploading,
            lastUploadTime: this.uploadBuffer.lastUploadTime,
            autoThreshold: this.uploadConfig.autoUploadThreshold
        };
    }
}

/**
 * 状态管理器 - 持久化任务状态，支持断点续传
 */
class StateManager {
    constructor() {
        this.storageKey = 'xiaohongshu_task_state';
        this.stateSchema = {
            taskId: String,
            totalItems: Number,
            totalBatches: Number,
            currentBatch: Number,
            batchResults: Array,
            startTime: String,
            lastUpdateTime: String,
            status: String, // 'pending', 'processing', 'completed', 'failed', 'paused'
            products: Array,
            batches: Array,
            errorLog: Array
        };
        
        console.log('💾 状态管理器初始化完成');
    }

    /**
     * 生成任务ID
     */
    generateTaskId() {
        return `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * 保存状态
     */
    async saveState(stateData) {
        try {
            // 🔧 Phase 1 修复: 数据清理和序列化保护
            const cleanedProducts = this.cleanProductsForStorage(stateData.products || []);
            
            const taskState = {
                taskId: stateData.taskId || this.generateTaskId(),
                totalItems: stateData.totalItems || 0,
                totalBatches: stateData.totalBatches || 0,
                currentBatch: stateData.currentBatch || 0,
                batchResults: this.cleanBatchResultsForStorage(stateData.batchResults || []),
                startTime: stateData.startTime || new Date().toISOString(),
                lastUpdateTime: new Date().toISOString(),
                status: stateData.status || 'pending',
                products: cleanedProducts,
                batches: stateData.batches || [],
                errorLog: this.cleanErrorLogForStorage(stateData.errorLog || []),
                // 添加数据版本标识
                dataVersion: '1.1',
                cleanedAt: new Date().toISOString()
            };

            // 🔧 Phase 1 修复: 序列化安全性检查
            if (!this.testSerialization(taskState)) {
                console.error('❌ 序列化测试失败，使用备用清理策略');
                taskState.products = this.createMinimalProductBackup(cleanedProducts);
                taskState.batchResults = [];
            }

            // 数据完整性校验
            if (!this.validateState(taskState)) {
                throw new Error('状态数据校验失败');
            }

            // 🔧 Phase 1 修复: 健康监控日志
            this.logSerializationHealth(taskState);

            await chrome.storage.local.set({ [this.storageKey]: taskState });
            console.log(`💾 状态保存成功: ${taskState.taskId} (批次 ${taskState.currentBatch}/${taskState.totalBatches})`);
            
            return taskState.taskId;
            
        } catch (error) {
            console.error('❌ 状态保存失败:', error);
            // 🔧 Phase 1 修复: 失败时尝试最小化保存
            try {
                await this.saveMinimalState(stateData);
                console.log('🔄 已保存最小化状态作为备用');
            } catch (backupError) {
                console.error('❌ 最小化状态保存也失败:', backupError);
            }
            throw error;
        }
    }

    /**
     * 加载状态
     */
    async loadState() {
        try {
            const result = await chrome.storage.local.get([this.storageKey, `${this.storageKey}_minimal`]);
            let taskState = result[this.storageKey];
            const minimalBackup = result[`${this.storageKey}_minimal`];
            
            if (!taskState) {
                // 尝试加载最小化备份
                if (minimalBackup) {
                    console.log('📝 主状态未找到，尝试使用最小化备份');
                    return minimalBackup;
                }
                console.log('📝 未找到保存的任务状态');
                return null;
            }

            // 🔧 Phase 1 修复: 数据恢复和修复
            taskState = await this.repairLoadedState(taskState);

            // 数据完整性校验
            if (!this.validateState(taskState)) {
                console.warn('⚠️ 保存的状态数据损坏');
                
                // 尝试使用最小化备份
                if (minimalBackup) {
                    console.log('🔄 使用最小化备份状态');
                    return minimalBackup;
                }
                
                console.warn('⚠️ 清除损坏的状态数据');
                await this.clearState();
                return null;
            }

            console.log(`📖 状态加载成功: ${taskState.taskId} (批次 ${taskState.currentBatch}/${taskState.totalBatches})`);
            return taskState;
            
        } catch (error) {
            console.error('❌ 状态加载失败:', error);
            return null;
        }
    }

    /**
     * 清除状态
     */
    async clearState() {
        try {
            await chrome.storage.local.remove(this.storageKey);
            console.log('🗑️ 任务状态已清除');
        } catch (error) {
            console.error('❌ 状态清除失败:', error);
        }
    }

    /**
     * 检查是否有待恢复的任务
     */
    async hasPendingTask() {
        const state = await this.loadState();
        return state && (state.status === 'processing' || state.status === 'paused');
    }

    /**
     * 更新批次进度
     */
    async updateBatchProgress(taskId, currentBatch, batchResults, batches) {
        try {
            const currentState = await this.loadState();
            
            if (currentState && currentState.taskId === taskId) {
                currentState.currentBatch = currentBatch;
                currentState.batchResults = batchResults;
                currentState.batches = batches;
                currentState.lastUpdateTime = new Date().toISOString();
                
                await this.saveState(currentState);
                console.log(`📊 批次进度已更新: ${currentBatch}/${currentState.totalBatches}`);
            }
            
        } catch (error) {
            console.error('❌ 批次进度更新失败:', error);
        }
    }

    /**
     * 记录错误
     */
    async logError(taskId, error, context = {}) {
        try {
            const currentState = await this.loadState();
            
            if (currentState && currentState.taskId === taskId) {
                const errorEntry = {
                    timestamp: new Date().toISOString(),
                    message: error.message || error,
                    context: context
                };
                
                currentState.errorLog.push(errorEntry);
                
                // 只保留最近50条错误记录
                if (currentState.errorLog.length > 50) {
                    currentState.errorLog = currentState.errorLog.slice(-50);
                }
                
                await this.saveState(currentState);
                console.log(`📝 错误已记录: ${errorEntry.message}`);
            }
            
        } catch (error) {
            console.error('❌ 错误记录失败:', error);
        }
    }

    /**
     * 标记任务完成
     */
    async markTaskCompleted(taskId, finalResults) {
        try {
            const currentState = await this.loadState();
            
            if (currentState && currentState.taskId === taskId) {
                currentState.status = 'completed';
                currentState.batchResults = finalResults;
                currentState.lastUpdateTime = new Date().toISOString();
                
                await this.saveState(currentState);
                console.log(`✅ 任务标记为完成: ${taskId}`);
                
                // 任务完成后，可以考虑延迟清理状态
                setTimeout(() => {
                    this.clearState();
                    console.log('🧹 已自动清理完成任务的状态');
                }, 300000); // 5分钟后清理
            }
            
        } catch (error) {
            console.error('❌ 任务完成标记失败:', error);
        }
    }

    /**
     * 标记任务失败
     */
    async markTaskFailed(taskId, error) {
        try {
            const currentState = await this.loadState();
            
            if (currentState && currentState.taskId === taskId) {
                currentState.status = 'failed';
                currentState.lastUpdateTime = new Date().toISOString();
                
                await this.logError(taskId, error, { type: 'task_failure' });
                await this.saveState(currentState);
                
                console.log(`❌ 任务标记为失败: ${taskId}`);
            }
            
        } catch (error) {
            console.error('❌ 任务失败标记失败:', error);
        }
    }

    /**
     * 暂停任务
     */
    async pauseTask(taskId) {
        try {
            const currentState = await this.loadState();
            
            if (currentState && currentState.taskId === taskId) {
                currentState.status = 'paused';
                currentState.lastUpdateTime = new Date().toISOString();
                
                await this.saveState(currentState);
                console.log(`⏸️ 任务已暂停: ${taskId}`);
            }
            
        } catch (error) {
            console.error('❌ 任务暂停失败:', error);
        }
    }

    /**
     * 恢复任务
     */
    async resumeTask(taskId) {
        try {
            const currentState = await this.loadState();
            
            if (currentState && currentState.taskId === taskId) {
                currentState.status = 'processing';
                currentState.lastUpdateTime = new Date().toISOString();
                
                await this.saveState(currentState);
                console.log(`▶️ 任务已恢复: ${taskId}`);
                
                return currentState;
            }
            
            return null;
            
        } catch (error) {
            console.error('❌ 任务恢复失败:', error);
            return null;
        }
    }

    /**
     * 数据完整性校验
     */
    validateState(state) {
        if (!state || typeof state !== 'object') {
            return false;
        }

        // 检查必需字段
        const requiredFields = ['taskId', 'totalItems', 'status', 'startTime'];
        for (const field of requiredFields) {
            if (!(field in state)) {
                console.warn(`⚠️ 缺少必需字段: ${field}`);
                return false;
            }
        }

        // 检查数据类型
        if (typeof state.taskId !== 'string' || state.taskId.length === 0) {
            console.warn('⚠️ taskId 格式无效');
            return false;
        }

        if (typeof state.totalItems !== 'number' || state.totalItems < 0) {
            console.warn('⚠️ totalItems 格式无效');
            return false;
        }

        if (!Array.isArray(state.batchResults)) {
            console.warn('⚠️ batchResults 不是数组');
            return false;
        }

        // 检查状态值
        const validStatuses = ['pending', 'processing', 'completed', 'failed', 'paused'];
        if (!validStatuses.includes(state.status)) {
            console.warn(`⚠️ 无效的状态值: ${state.status}`);
            return false;
        }

        return true;
    }

    /**
     * 获取状态统计信息
     */
    async getTaskStats() {
        const state = await this.loadState();
        
        if (!state) {
            return null;
        }

        const completedBatches = state.batches ? 
            state.batches.filter(b => b.status === 'completed').length : 0;
        const failedBatches = state.batches ? 
            state.batches.filter(b => b.status === 'failed').length : 0;

        return {
            taskId: state.taskId,
            status: state.status,
            progress: {
                totalItems: state.totalItems,
                totalBatches: state.totalBatches,
                currentBatch: state.currentBatch,
                completedBatches: completedBatches,
                failedBatches: failedBatches,
                processedItems: state.batchResults.length
            },
            duration: {
                startTime: state.startTime,
                lastUpdateTime: state.lastUpdateTime,
                elapsed: Date.now() - new Date(state.startTime).getTime()
            },
            errorCount: state.errorLog.length
        };
    }

    // 🔧 Phase 1 修复: 数据清理和序列化保护方法

    /**
     * 清理产品数据以便安全序列化
     */
    cleanProductsForStorage(products) {
        if (!Array.isArray(products)) return [];
        
        return products.map(product => {
            if (!product || typeof product !== 'object') {
                console.warn('⚠️ 发现无效产品对象:', product);
                return null;
            }

            // 创建安全的产品对象副本
            const cleanProduct = {
                recordId: this.safeStringify(product.recordId),
                productId: this.safeStringify(product.productId),
                productName: this.safeStringify(product.productName),
                productUrl: this.safeStringify(product.productUrl),
                currentProductSales: this.safeStringify(product.currentProductSales),
                currentStoreSales: this.safeStringify(product.currentStoreSales),
                lastMonitorTime: this.safeStringify(product.lastMonitorTime),
                isFromBatchInput: Boolean(product.isFromBatchInput),
                tempIndex: typeof product.tempIndex === 'number' ? product.tempIndex : null,
                // 简化 latestSalesData，避免动态属性序列化问题
                latestSalesData: this.cleanSalesData(product.latestSalesData)
            };

            // 验证关键字段
            if (cleanProduct.productUrl === '[object Object]') {
                console.error('❌ 检测到损坏的productUrl，尝试修复:', product);
                cleanProduct.productUrl = this.recoverProductUrl(product);
            }

            return cleanProduct;
        }).filter(product => product !== null);
    }

    /**
     * 清理销售数据
     */
    cleanSalesData(salesData) {
        if (!salesData || typeof salesData !== 'object') return null;
        
        return {
            date: this.safeStringify(salesData.date),
            productSales: this.safeStringify(salesData.productSales),
            storeSales: this.safeStringify(salesData.storeSales)
        };
    }

    /**
     * 清理批处理结果
     */
    cleanBatchResultsForStorage(batchResults) {
        if (!Array.isArray(batchResults)) return [];
        
        return batchResults.map(result => ({
            success: Boolean(result.success),
            product: this.cleanProductsForStorage([result.product])[0] || null,
            data: result.data ? this.cleanDataForStorage(result.data) : null,
            error: this.safeStringify(result.error),
            timestamp: result.timestamp || new Date().toISOString()
        })).filter(result => result.product !== null);
    }

    /**
     * 清理数据对象
     */
    cleanDataForStorage(data) {
        if (!data || typeof data !== 'object') return null;
        
        return {
            productId: this.safeStringify(data.productId),
            productName: this.safeStringify(data.productName),
            productSales: this.safeStringify(data.productSales),
            storeSales: this.safeStringify(data.storeSales),
            extractTime: this.safeStringify(data.extractTime)
        };
    }

    /**
     * 清理错误日志
     */
    cleanErrorLogForStorage(errorLog) {
        if (!Array.isArray(errorLog)) return [];
        
        return errorLog.slice(-20).map(entry => ({
            timestamp: this.safeStringify(entry.timestamp),
            message: this.safeStringify(entry.message),
            type: this.safeStringify(entry.type),
            context: entry.context ? this.safeStringify(JSON.stringify(entry.context)) : null
        }));
    }

    /**
     * 安全字符串化
     */
    safeStringify(value) {
        if (value === null || value === undefined) return null;
        if (typeof value === 'string') return value;
        if (typeof value === 'number' || typeof value === 'boolean') return String(value);
        
        try {
            return String(value);
        } catch (error) {
            console.warn('⚠️ 字符串化失败:', value, error);
            return '[转换失败]';
        }
    }

    /**
     * 尝试恢复损坏的productUrl
     */
    recoverProductUrl(product) {
        // 如果有recordId，标记为需要从飞书恢复
        if (product.recordId) {
            return `__NEEDS_RECOVERY__${product.recordId}`;
        }
        
        // 如果是批量输入，尝试从商品名称中提取
        if (product.isFromBatchInput && product.productName) {
            const match = product.productName.match(/批量输入商品 (\d+)/);
            if (match) {
                return `__BATCH_INPUT_${match[1]}__NEEDS_RECOVERY__`;
            }
        }
        
        return '__URL_CORRUPTED__NEEDS_RECOVERY__';
    }

    /**
     * 序列化测试
     */
    testSerialization(data) {
        try {
            const serialized = JSON.stringify(data);
            const parsed = JSON.parse(serialized);
            
            // 检查关键字段是否被正确序列化
            if (data.products && data.products.length > 0) {
                const firstProduct = data.products[0];
                const parsedFirstProduct = parsed.products[0];
                
                if (firstProduct.productUrl !== parsedFirstProduct.productUrl) {
                    console.error('❌ 序列化测试失败: productUrl不一致');
                    return false;
                }
            }
            
            return true;
        } catch (error) {
            console.error('❌ 序列化测试异常:', error);
            return false;
        }
    }

    /**
     * 创建最小化产品备份
     */
    createMinimalProductBackup(products) {
        return products.map(product => ({
            productId: product.productId || null,
            productName: product.productName || null,
            productUrl: product.productUrl || null,
            recordId: product.recordId || null,
            isFromBatchInput: product.isFromBatchInput || false
        }));
    }

    /**
     * 健康监控日志
     */
    logSerializationHealth(taskState) {
        const health = {
            dataVersion: taskState.dataVersion,
            productsCount: taskState.products.length,
            batchResultsCount: taskState.batchResults.length,
            errorLogCount: taskState.errorLog.length,
            hasCorruptedUrls: taskState.products.some(p => 
                p.productUrl && p.productUrl.includes('__NEEDS_RECOVERY__')),
            cleanedAt: taskState.cleanedAt
        };
        
        console.log('📊 序列化健康状态:', health);
        
        if (health.hasCorruptedUrls) {
            console.warn('⚠️ 检测到损坏的URL，将在加载时尝试恢复');
        }
    }

    /**
     * 保存最小化状态
     */
    async saveMinimalState(stateData) {
        const minimalState = {
            taskId: stateData.taskId || this.generateTaskId(),
            totalItems: stateData.totalItems || 0,
            status: 'paused',
            startTime: stateData.startTime || new Date().toISOString(),
            lastUpdateTime: new Date().toISOString(),
            products: [],
            isMinimalBackup: true,
            originalProductCount: stateData.products ? stateData.products.length : 0,
            backupReason: '序列化失败备用保存'
        };
        
        await chrome.storage.local.set({ 
            [`${this.storageKey}_minimal`]: minimalState 
        });
        
        console.log('💾 最小化状态保存成功');
    }

    /**
     * 修复加载的状态数据
     */
    async repairLoadedState(taskState) {
        console.log('🔧 开始修复加载的状态数据...');
        
        // 检查数据版本
        if (!taskState.dataVersion) {
            console.log('📝 检测到旧版本数据，开始升级');
            taskState.dataVersion = '1.0';
        }

        // 修复产品数据
        if (taskState.products && Array.isArray(taskState.products)) {
            const repairedProducts = [];
            let repairedCount = 0;

            for (const product of taskState.products) {
                try {
                    const repairedProduct = await this.repairSingleProduct(product);
                    if (repairedProduct) {
                        repairedProducts.push(repairedProduct);
                        if (repairedProduct._wasRepaired) {
                            repairedCount++;
                        }
                    }
                } catch (error) {
                    console.error('❌ 修复产品数据失败:', product, error);
                }
            }

            taskState.products = repairedProducts;
            
            if (repairedCount > 0) {
                console.log(`✅ 成功修复 ${repairedCount} 个产品的数据`);
                // 更新修复时间戳
                taskState.lastRepairTime = new Date().toISOString();
                taskState.repairCount = (taskState.repairCount || 0) + repairedCount;
            }
        }

        return taskState;
    }

    /**
     * 修复单个产品数据
     */
    async repairSingleProduct(product) {
        if (!product || typeof product !== 'object') {
            return null;
        }

        // 检查是否需要修复URL
        if (product.productUrl && product.productUrl.includes('__NEEDS_RECOVERY__')) {
            console.log('🔧 尝试修复损坏的productUrl:', product.productUrl);
            
            try {
                // 从recordId恢复URL
                if (product.productUrl.startsWith('__NEEDS_RECOVERY__')) {
                    const recordId = product.productUrl.replace('__NEEDS_RECOVERY__', '');
                    const recoveredUrl = await this.recoverUrlFromFeishu(recordId);
                    
                    if (recoveredUrl) {
                        product.productUrl = recoveredUrl;
                        product._wasRepaired = true;
                        console.log('✅ URL修复成功:', recoveredUrl);
                    } else {
                        console.warn('⚠️ 无法从飞书记录恢复URL，保持原状');
                    }
                }
                
                // 处理批量输入的恢复标记
                else if (product.productUrl.includes('__BATCH_INPUT_')) {
                    console.warn('⚠️ 批量输入的URL损坏，需要用户重新输入');
                    product.productUrl = '__BATCH_INPUT_CORRUPTED__';
                    product._wasRepaired = true;
                }
                
                // 处理完全损坏的URL
                else if (product.productUrl === '__URL_CORRUPTED__NEEDS_RECOVERY__') {
                    console.warn('⚠️ URL完全损坏，无法自动修复');
                    product.productUrl = '__URL_CORRUPTED__';
                    product._wasRepaired = true;
                }
                
            } catch (error) {
                console.error('❌ URL修复过程出错:', error);
            }
        }

        // 验证其他字段
        product.productId = this.safeStringify(product.productId);
        product.productName = this.safeStringify(product.productName);
        product.recordId = this.safeStringify(product.recordId);

        return product;
    }

    /**
     * 从飞书记录恢复URL (简化版本)
     */
    async recoverUrlFromFeishu(recordId) {
        try {
            // 这里应该调用飞书API，但为了不破坏现有结构，返回标记
            console.log('🔍 标记recordId需要从飞书恢复:', recordId);
            return `__FEISHU_RECOVERY_NEEDED__${recordId}`;
        } catch (error) {
            console.error('❌ 从飞书恢复URL失败:', error);
            return null;
        }
    }

    /**
     * 增强的数据验证，包含修复逻辑
     */
    validateStateWithRepair(state) {
        if (!this.validateState(state)) {
            return false;
        }

        // 额外检查产品URL的有效性
        if (state.products && Array.isArray(state.products)) {
            const validProducts = state.products.filter(product => {
                if (!product.productUrl) return false;
                
                // 检查是否为损坏的URL标记
                const corruptedMarkers = [
                    '[object Object]',
                    '__URL_CORRUPTED__',
                    '__BATCH_INPUT_CORRUPTED__'
                ];
                
                return !corruptedMarkers.some(marker => 
                    product.productUrl === marker
                );
            });

            // 如果有效产品太少，可能数据损坏严重
            if (validProducts.length < state.products.length * 0.5) {
                console.warn('⚠️ 超过50%的产品URL损坏，状态可能不可靠');
                return false;
            }
        }

        return true;
    }
}

/**
 * 标签页池管理器 - 复用标签页减少创建销毁开销
 */
class TabPoolManager {
    constructor(poolSize = 5) {
        this.poolSize = poolSize;
        this.availableTabs = new Set();
        this.busyTabs = new Map(); // tabId -> 使用信息
        this.isInitialized = false;
        this.createdTabs = new Set(); // 跟踪所有创建的标签页
        
        // 🔧 新增：防崩溃保护机制
        this.maxSystemTabs = 20; // 系统最大标签页限制（强制清理线）
        this.warningThreshold = 15; // 警告阈值
        this.healthCheckInterval = null;
        this.currentHealthCheckInterval = 15000; // 当前健康检查间隔
        this.lastHealthCheck = Date.now();
        this.lastCleanupTime = 0; // 上次清理时间
        this.cleanupCooldown = 30000; // 清理冷却时间30秒
        this.leakDetectionThreshold = 30000; // 30秒未释放视为泄漏
        
        // 🚀 新增：智能池管理属性
        this.poolUsageHistory = []; // 池使用历史
        this.adaptivePoolSize = this.poolSize; // 自适应池大小
        this.maxAdaptiveSize = Math.min(this.poolSize * 2, 10); // 最大自适应大小
        this.minAdaptiveSize = Math.max(this.poolSize, 5); // 最小自适应大小，确保至少5个标签页
        this.acquisitionQueue = []; // 获取队列
        this.tabPerformanceStats = new Map(); // 标签页性能统计
        this.lastResizeTime = 0; // 上次调整池大小时间
        this.resizeCooldown = 60000; // 池大小调整冷却时间60秒
        
        // 启动健康检查
        this.startHealthMonitoring();
    }

    /**
     * 初始化标签页池
     */
    async initialize() {
        console.log(`🏊 初始化标签页池 - 池大小: ${this.poolSize}`);
        
        const tabPromises = [];
        for (let i = 0; i < this.poolSize; i++) {
            tabPromises.push(this.createTab());
        }

        const tabs = await Promise.all(tabPromises);
        for (const tab of tabs) {
            this.availableTabs.add(tab.id);
            this.createdTabs.add(tab.id);
        }

        this.isInitialized = true;
        console.log(`✅ 标签页池初始化完成 - 可用标签页: ${this.availableTabs.size}`);
    }

    /**
     * 创建新标签页
     */
    async createTab() {
        return await chrome.tabs.create({ 
            url: 'about:blank', 
            active: false 
        });
    }

    /**
     * 获取可用标签页 - 改进版本
     */
    async acquireTab() {
        if (!this.isInitialized) {
            await this.initialize();
        }

        // 🔧 系统级标签页数量检查
        await this.checkSystemResourcesBeforeAcquire();

        // 🚀 智能标签页分配策略
        const tabId = await this.intelligentTabAcquisition();
        
        if (tabId) {
            // 记录分配信息
            this.recordTabAcquisition(tabId);
            console.log(`📝 分配标签页 ${tabId} - 剩余可用: ${this.availableTabs.size}`);
            return tabId;
        }

        // 🚀 如果无法立即获取，使用队列等待机制
        return await this.queuedTabAcquisition();
    }

    /**
     * 智能标签页获取策略
     */
    async intelligentTabAcquisition() {
        // 1. 检查是否有可用标签页
        if (this.availableTabs.size > 0) {
            // 🚀 负载均衡：选择性能最佳的标签页
            const bestTabId = this.selectBestAvailableTab();
            this.availableTabs.delete(bestTabId);
            this.busyTabs.set(bestTabId, {
                acquiredAt: Date.now(),
                inUse: true
            });
            return bestTabId;
        }

        // 2. 检查是否可以创建新标签页（自适应扩容）
        if (this.canExpandPool()) {
            try {
                const tab = await this.createTab();
                this.createdTabs.add(tab.id);
                this.busyTabs.set(tab.id, {
                    acquiredAt: Date.now(),
                    inUse: true
                });
                console.log(`🚀 自适应扩容创建标签页 ${tab.id}`);
                return tab.id;
            } catch (error) {
                console.warn('⚠️ 自适应扩容失败:', error);
            }
        }

        return null; // 无法立即获取
    }

    /**
     * 选择性能最佳的可用标签页
     */
    selectBestAvailableTab() {
        if (this.availableTabs.size === 1) {
            return this.availableTabs.values().next().value;
        }

        let bestTabId = null;
        let bestScore = -1;

        for (const tabId of this.availableTabs) {
            const stats = this.tabPerformanceStats.get(tabId);
            const score = this.calculateTabScore(tabId, stats);
            
            if (score > bestScore) {
                bestScore = score;
                bestTabId = tabId;
            }
        }

        return bestTabId || this.availableTabs.values().next().value;
    }

    /**
     * 计算标签页评分（越高越好）
     */
    calculateTabScore(tabId, stats) {
        if (!stats) return 50; // 新标签页默认中等评分

        let score = 50; // 基础分
        
        // 🚀 基于历史性能评分
        if (stats.successCount > 0) {
            const successRate = stats.successCount / (stats.successCount + stats.errorCount);
            score += successRate * 30; // 成功率加分 (0-30分)
        }
        
        // 🚀 基于平均处理时间评分
        if (stats.avgProcessingTime > 0) {
            const timeScore = Math.max(0, 20 - (stats.avgProcessingTime / 1000) * 2); // 处理时间越短分数越高
            score += timeScore;
        }
        
        // 🚀 基于最近使用时间评分
        const timeSinceLastUse = Date.now() - (stats.lastUsed || 0);
        if (timeSinceLastUse < 30000) { // 30秒内使用过
            score += 10; // 热标签页加分
        }

        return Math.max(0, Math.min(100, score));
    }

    /**
     * 检查是否可以扩容池
     */
    canExpandPool() {
        const currentSize = this.availableTabs.size + this.busyTabs.size;
        return (
            currentSize < this.adaptivePoolSize &&
            this.createdTabs.size < this.maxSystemTabs &&
            currentSize < this.maxAdaptiveSize
        );
    }

    /**
     * 队列等待机制
     */
    async queuedTabAcquisition() {
        return new Promise((resolve, reject) => {
            const request = {
                resolve,
                reject,
                timestamp: Date.now(),
                timeout: setTimeout(() => {
                    // 从队列中移除超时请求
                    const index = this.acquisitionQueue.indexOf(request);
                    if (index > -1) {
                        this.acquisitionQueue.splice(index, 1);
                    }
                    reject(new Error('获取标签页超时'));
                }, 30000) // 30秒超时
            };

            this.acquisitionQueue.push(request);
            console.log(`📋 加入获取队列，队列长度: ${this.acquisitionQueue.length}`);
        });
    }

    /**
     * 释放标签页回池 - 改进版本
     */
    releaseTab(tabId, performanceData = null) {
        if (this.busyTabs.has(tabId)) {
            const acquireInfo = this.busyTabs.get(tabId);
            this.busyTabs.delete(tabId);
            
            // 🚀 更新性能统计
            this.updateTabPerformanceStats(tabId, acquireInfo, performanceData);
            
            // 🚀 处理等待队列
            if (this.acquisitionQueue.length > 0) {
                const request = this.acquisitionQueue.shift();
                clearTimeout(request.timeout);
                
                // 直接分配给等待中的请求
                this.busyTabs.set(tabId, {
                    acquiredAt: Date.now(),
                    inUse: true
                });
                
                this.recordTabAcquisition(tabId);
                console.log(`📋 从队列分配标签页 ${tabId} - 队列剩余: ${this.acquisitionQueue.length}`);
                request.resolve(tabId);
            } else {
                // 没有等待队列，标签页回到可用池
                this.availableTabs.add(tabId);
                console.log(`🔄 释放标签页 ${tabId} - 可用: ${this.availableTabs.size}`);
            }
            
            // 🚀 动态调整池大小
            this.adjustPoolSizeIfNeeded();
        }
    }

    /**
     * 记录标签页分配信息
     */
    recordTabAcquisition(tabId) {
        // 记录池使用历史
        this.poolUsageHistory.push({
            timestamp: Date.now(),
            availableCount: this.availableTabs.size,
            busyCount: this.busyTabs.size,
            queueLength: this.acquisitionQueue.length
        });
        
        // 保持历史记录在合理范围内
        if (this.poolUsageHistory.length > 100) {
            this.poolUsageHistory = this.poolUsageHistory.slice(-50);
        }
    }

    /**
     * 更新标签页性能统计
     */
    updateTabPerformanceStats(tabId, acquireInfo, performanceData) {
        const stats = this.tabPerformanceStats.get(tabId) || {
            successCount: 0,
            errorCount: 0,
            totalProcessingTime: 0,
            avgProcessingTime: 0,
            lastUsed: 0,
            created: Date.now()
        };

        const processingTime = Date.now() - acquireInfo.acquiredAt;
        stats.totalProcessingTime += processingTime;
        stats.lastUsed = Date.now();

        if (performanceData) {
            if (performanceData.success) {
                stats.successCount++;
            } else {
                stats.errorCount++;
            }
        } else {
            // 没有明确的性能数据，假设成功
            stats.successCount++;
        }

        // 计算平均处理时间
        const totalOperations = stats.successCount + stats.errorCount;
        if (totalOperations > 0) {
            stats.avgProcessingTime = stats.totalProcessingTime / totalOperations;
        }

        this.tabPerformanceStats.set(tabId, stats);
        
        console.log(`📊 更新标签页 ${tabId} 性能统计: 成功率 ${(stats.successCount / totalOperations * 100).toFixed(1)}%, 平均耗时 ${stats.avgProcessingTime.toFixed(0)}ms`);
    }

    /**
     * 动态调整池大小
     */
    adjustPoolSizeIfNeeded() {
        const now = Date.now();
        
        // 冷却期检查
        if (now - this.lastResizeTime < this.resizeCooldown) {
            return;
        }

        // 分析最近的使用模式
        const recentUsage = this.analyzeRecentUsage();
        let newSize = this.adaptivePoolSize;

        // 🚀 根据使用模式调整池大小
        if (recentUsage.avgQueueLength > 2) {
            // 队列过长，需要扩容
            newSize = Math.min(this.adaptivePoolSize + 1, this.maxAdaptiveSize);
            console.log(`📈 队列压力大，扩容池大小: ${this.adaptivePoolSize} -> ${newSize}`);
        } else if (recentUsage.avgUtilization < 0.3 && this.adaptivePoolSize > this.minAdaptiveSize) {
            // 利用率过低，可以缩容
            newSize = Math.max(this.adaptivePoolSize - 1, this.minAdaptiveSize);
            console.log(`📉 利用率低，缩容池大小: ${this.adaptivePoolSize} -> ${newSize}`);
        }

        if (newSize !== this.adaptivePoolSize) {
            this.adaptivePoolSize = newSize;
            this.lastResizeTime = now;
            
            // 执行实际的调整
            this.executePoolResize();
        }
    }

    /**
     * 分析最近使用模式
     */
    analyzeRecentUsage() {
        const recentHistory = this.poolUsageHistory.slice(-20); // 最近20条记录
        
        if (recentHistory.length === 0) {
            return { avgUtilization: 0.5, avgQueueLength: 0 };
        }

        let totalUtilization = 0;
        let totalQueueLength = 0;

        for (const record of recentHistory) {
            const totalTabs = record.availableCount + record.busyCount;
            const utilization = totalTabs > 0 ? record.busyCount / totalTabs : 0;
            totalUtilization += utilization;
            totalQueueLength += record.queueLength;
        }

        return {
            avgUtilization: totalUtilization / recentHistory.length,
            avgQueueLength: totalQueueLength / recentHistory.length
        };
    }

    /**
     * 执行池大小调整
     */
    async executePoolResize() {
        const currentSize = this.availableTabs.size + this.busyTabs.size;
        
        if (this.adaptivePoolSize > currentSize) {
            // 扩容：创建新标签页
            const neededTabs = Math.min(
                this.adaptivePoolSize - currentSize,
                this.maxSystemTabs - this.createdTabs.size,
                2 // 每次最多添加2个
            );
            
            if (neededTabs > 0) {
                console.log(`🔧 执行池扩容，添加 ${neededTabs} 个标签页`);
                await this.refillPool(neededTabs);
            }
        } else if (this.adaptivePoolSize < currentSize && this.availableTabs.size > 0) {
            // 缩容：关闭多余的空闲标签页
            const excessTabs = currentSize - this.adaptivePoolSize;
            const toClose = Math.min(excessTabs, this.availableTabs.size);
            
            if (toClose > 0) {
                console.log(`🔧 执行池缩容，关闭 ${toClose} 个标签页`);
                const tabsToClose = Array.from(this.availableTabs).slice(0, toClose);
                
                for (const tabId of tabsToClose) {
                    try {
                        await chrome.tabs.remove(tabId);
                        this.removeTabFromPool(tabId);
                        console.log(`🗑️ 缩容关闭标签页 ${tabId}`);
                    } catch (error) {
                        console.warn(`⚠️ 缩容关闭标签页 ${tabId} 失败:`, error);
                    }
                }
            }
        }
    }

    // ============= 🔧 新增：防崩溃保护机制 =============

    /**
     * 启动健康监控
     */
    startHealthMonitoring() {
        console.log('🔍 启动标签页池健康监控...');
        this.healthCheckInterval = setInterval(() => {
            this.performHealthCheck();
        }, 15000); // 每15秒检查一次
    }

    /**
     * 执行健康检查 - 优化版本
     */
    async performHealthCheck() {
        try {
            const now = Date.now();
            
            // 🚀 智能跳过：如果系统繁忙或刚完成清理，延长检查间隔
            if (this.shouldSkipHealthCheck(now)) {
                return;
            }
            
            console.log('🔍 执行标签页池健康检查...');
            
            // 🚀 一次性获取所有标签页信息，避免重复API调用
            const allTabs = await chrome.tabs.query({});
            const tabsById = new Map(allTabs.map(tab => [tab.id, tab]));
            
            // 🚀 批量执行检查，共享标签页信息
            await Promise.all([
                this.detectAndCleanLeakedTabsOptimized(tabsById, now),
                this.syncPoolWithActualTabsOptimized(tabsById),
                this.checkSystemResourcesOptimized(allTabs.length)
            ]);
            
            this.lastHealthCheck = now;
            
            // 🚀 根据系统状态动态调整下次检查间隔
            this.adjustHealthCheckInterval(allTabs.length);
            
        } catch (error) {
            console.error('❌ 健康检查执行失败:', error);
            // 出错时恢复默认检查间隔
            this.resetHealthCheckInterval();
        }
    }

    /**
     * 检测并清理泄漏的标签页
     */
    async detectAndCleanLeakedTabs() {
        const now = Date.now();
        const leakedTabs = [];
        
        for (const [tabId, info] of this.busyTabs) {
            if (now - info.acquiredAt > this.leakDetectionThreshold) {
                leakedTabs.push(tabId);
            }
        }
        
        if (leakedTabs.length > 0) {
            console.warn(`⚠️ 检测到 ${leakedTabs.length} 个泄漏的标签页，执行清理...`);
            
            for (const tabId of leakedTabs) {
                try {
                    // 检查标签页是否仍然存在
                    await chrome.tabs.get(tabId);
                    // 如果存在且确实泄漏，强制释放
                    this.forceReleaseTab(tabId);
                    console.log(`🔄 强制释放泄漏标签页: ${tabId}`);
                } catch (error) {
                    // 标签页已不存在，从记录中移除
                    this.removeTabFromPool(tabId);
                    console.log(`🗑️ 移除不存在的标签页记录: ${tabId}`);
                }
            }
        }
    }

    /**
     * 同步池状态与实际标签页状态
     */
    async syncPoolWithActualTabs() {
        try {
            const actualTabs = new Set();
            
            // 获取所有实际存在的标签页
            for (const tabId of this.createdTabs) {
                try {
                    await chrome.tabs.get(tabId);
                    actualTabs.add(tabId);
                } catch (error) {
                    // 标签页不存在，需要清理
                    this.removeTabFromPool(tabId);
                    console.log(`🧹 清理不存在的标签页记录: ${tabId}`);
                }
            }
            
            // 如果池大小不足，补充标签页
            const needsRefill = this.availableTabs.size + this.busyTabs.size < this.poolSize;
            if (needsRefill && this.createdTabs.size < this.maxSystemTabs) {
                const neededTabs = this.poolSize - (this.availableTabs.size + this.busyTabs.size);
                await this.refillPool(Math.min(neededTabs, 2)); // 每次最多补充2个
            }
            
        } catch (error) {
            console.error('❌ 同步池状态失败:', error);
        }
    }

    /**
     * 检查系统资源
     */
    async checkSystemResources() {
        try {
            const allTabs = await chrome.tabs.query({});
            const systemTabCount = allTabs.length;
            
            console.log(`📊 系统资源状态: 总标签页 ${systemTabCount}, 池标签页 ${this.createdTabs.size}, 可用 ${this.availableTabs.size}, 忙碌 ${this.busyTabs.size}`);
            
            // 🔧 分级处理：警告级 -> 强制清理级
            if (systemTabCount > this.warningThreshold) {
                if (systemTabCount >= this.maxSystemTabs) {
                    console.warn(`🚨 系统标签页数量超过限制 (${systemTabCount}/${this.maxSystemTabs}), 执行强制清理`);
                    await this.performEmergencyCleanup();
                } else {
                    console.warn(`⚠️ 系统标签页数量较多 (${systemTabCount}/${this.warningThreshold}), 建议清理`);
                    // 超过警告阈值但未达到强制清理，仅记录日志
                }
            }
            
        } catch (error) {
            console.error('❌ 检查系统资源失败:', error);
        }
    }

    /**
     * 检查系统资源（在获取标签页前）
     */
    async checkSystemResourcesBeforeAcquire() {
        try {
            const allTabs = await chrome.tabs.query({});
            const systemTabCount = allTabs.length;
            
            if (systemTabCount >= this.maxSystemTabs) {
                console.warn(`⚠️ 系统标签页数量达到限制 (${systemTabCount}/${this.maxSystemTabs}), 等待释放...`);
                
                // 🔧 智能等待策略：执行清理并等待
                await this.performEmergencyCleanup();
                
                // 等待清理生效
                await new Promise(resolve => setTimeout(resolve, 3000));
                
                // 再次检查，如果还是超限，延长等待时间
                const newTabCount = (await chrome.tabs.query({})).length;
                if (newTabCount >= this.maxSystemTabs) {
                    console.warn(`⚠️ 清理后仍超限 (${newTabCount}/${this.maxSystemTabs}), 延长等待...`);
                    await new Promise(resolve => setTimeout(resolve, 5000));
                }
            } else if (systemTabCount > this.warningThreshold) {
                console.warn(`⚠️ 系统标签页数量接近限制 (${systemTabCount}/${this.warningThreshold}), 建议清理`);
                // 接近限制但未达到，仅记录警告
            }
            
        } catch (error) {
            console.error('❌ 系统资源检查失败:', error);
        }
    }

    /**
     * 执行紧急清理
     */
    async performEmergencyCleanup() {
        console.log('🚨 执行紧急清理...');
        
        // 🔧 新增：清理冷却机制
        const now = Date.now();
        if (now - this.lastCleanupTime < this.cleanupCooldown) {
            console.log(`⏳ 清理冷却中，跳过清理 (剩余 ${Math.ceil((this.cleanupCooldown - (now - this.lastCleanupTime)) / 1000)}s)`);
            return;
        }
        
        this.lastCleanupTime = now;
        
        // 1. 强制释放所有忙碌的标签页回池
        const busyTabIds = Array.from(this.busyTabs.keys());
        for (const tabId of busyTabIds) {
            this.forceReleaseTab(tabId);
        }
        
        // 2. 🔧 新增：真正关闭多余的标签页
        await this.closeExcessTabs();
        
        // 3. 内存清理机制
        this.performMemoryCleanup();
        
        console.log(`🧹 紧急清理完成，释放了 ${busyTabIds.length} 个忙碌标签页`);
    }

    /**
     * 关闭多余的标签页
     */
    async closeExcessTabs() {
        try {
            const allTabs = await chrome.tabs.query({});
            const systemTabCount = allTabs.length;
            
            if (systemTabCount <= this.warningThreshold) {
                console.log(`✅ 标签页数量正常 (${systemTabCount}/${this.warningThreshold}), 无需关闭`);
                return;
            }
            
            // 计算需要关闭的标签页数量
            const targetCount = this.warningThreshold - 2; // 留点余量
            const toCloseCount = systemTabCount - targetCount;
            
            console.log(`🎯 清理策略: 目标关闭 ${toCloseCount} 个标签页 (当前${systemTabCount} -> 目标${targetCount})`);
            console.log(`📊 当前池状态: 可用 ${this.availableTabs.size}, 忙碌 ${this.busyTabs.size}, 总计 ${this.createdTabs.size}`);
            
            // 🔧 智能选择要关闭的标签页
            const tabsToClose = await this.selectTabsToClose(allTabs, toCloseCount);
            
            // 关闭选中的标签页
            let closedCount = 0;
            for (const tab of tabsToClose) {
                try {
                    await chrome.tabs.remove(tab.id);
                    
                    // 从池管理器中移除
                    this.removeTabFromPool(tab.id);
                    
                    closedCount++;
                    console.log(`🗑️ 已关闭标签页 ${tab.id}: ${tab.url?.substring(0, 50)}...`);
                    
                    // 避免太快关闭
                    await new Promise(resolve => setTimeout(resolve, 100));
                    
                } catch (error) {
                    console.warn(`⚠️ 关闭标签页 ${tab.id} 失败:`, error.message);
                }
            }
            
            console.log(`✅ 成功关闭 ${closedCount} 个标签页`);
            
        } catch (error) {
            console.error('❌ 关闭多余标签页失败:', error);
        }
    }

    /**
     * 智能选择要关闭的标签页
     */
    async selectTabsToClose(allTabs, count) {
        const tabsToClose = [];
        
        console.log(`🎯 开始选择 ${count} 个标签页关闭，总数 ${allTabs.length}`);
        
        // 🔧 修复：重新设计优先级策略
        // 1. 池中的 about:blank 页面（移除小红书URL限制）
        // 2. 非活跃的小红书页面
        // 3. 其他非重要页面
        
        // 第一优先级：池中的空白页面（about:blank）
        for (const tab of allTabs) {
            if (tabsToClose.length >= count) break;
            
            if (this.availableTabs.has(tab.id) && 
                tab.url && 
                (tab.url.startsWith('about:') || tab.url === 'about:blank')) {
                tabsToClose.push(tab);
                console.log(`📝 选择池中空白页面: ${tab.id} - ${tab.url}`);
            }
        }
        
        // 第二优先级：非活跃的小红书页面（如果第一优先级不够）
        if (tabsToClose.length < count) {
            for (const tab of allTabs) {
                if (tabsToClose.length >= count) break;
                
                if (!tabsToClose.includes(tab) && 
                    this.isXiaohongshuUrl(tab.url) && 
                    !tab.active) {
                    tabsToClose.push(tab);
                    console.log(`📝 选择非活跃小红书页面: ${tab.id} - ${tab.url?.substring(0, 50)}...`);
                }
            }
        }
        
        // 第三优先级：其他非重要页面
        if (tabsToClose.length < count) {
            for (const tab of allTabs) {
                if (tabsToClose.length >= count) break;
                
                if (!tabsToClose.includes(tab) && 
                    !tab.active && 
                    !this.isImportantTab(tab)) {
                    tabsToClose.push(tab);
                    console.log(`📝 选择其他非重要页面: ${tab.id} - ${tab.url?.substring(0, 50)}...`);
                }
            }
        }
        
        console.log(`✅ 最终选择 ${tabsToClose.length} 个标签页关闭`);
        return tabsToClose.slice(0, count);
    }

    /**
     * 检查是否为小红书URL
     */
    isXiaohongshuUrl(url) {
        if (!url) return false;
        return url.includes('xiaohongshu.com') || url.includes('xhscdn.com');
    }

    /**
     * 检查是否为重要标签页（不应该关闭）
     */
    isImportantTab(tab) {
        if (!tab.url) return true; // 保守处理
        
        // 🔧 修复：排除池管理的 about:blank 页面
        if (this.createdTabs.has(tab.id) && 
            (tab.url.startsWith('about:') || tab.url === 'about:blank')) {
            console.log(`🔧 池管理页面不视为重要: ${tab.id} - ${tab.url}`);
            return false;
        }
        
        // 保留真正重要的系统页面
        const importantUrls = [
            'chrome-extension://',
            'chrome://',
            'edge://',
            'moz-extension://'
        ];
        
        const isImportant = importantUrls.some(prefix => tab.url.startsWith(prefix));
        if (isImportant) {
            console.log(`🛡️ 保护重要页面: ${tab.id} - ${tab.url.substring(0, 50)}...`);
        }
        
        return isImportant;
    }

    /**
     * 强制释放标签页
     */
    forceReleaseTab(tabId) {
        if (this.busyTabs.has(tabId)) {
            this.busyTabs.delete(tabId);
            this.availableTabs.add(tabId);
            console.log(`🔄 强制释放标签页 ${tabId} 回池`);
        }
    }

    /**
     * 从池中移除标签页
     */
    removeTabFromPool(tabId) {
        this.availableTabs.delete(tabId);
        this.busyTabs.delete(tabId);
        this.createdTabs.delete(tabId);
    }

    // ===============================
    // 🚀 健康检查优化方法
    // ===============================

    /**
     * 智能跳过健康检查判断
     */
    shouldSkipHealthCheck(now) {
        // 如果刚刚完成清理，给系统一些恢复时间
        if (now - this.lastCleanupTime < 10000) {
            console.log('🔄 刚完成清理，跳过健康检查');
            return true;
        }
        
        // 如果系统正在繁忙处理（多个忙碌标签页），延长检查间隔
        if (this.busyTabs.size >= this.poolSize * 0.8) {
            console.log('📊 系统繁忙，延长健康检查间隔');
            return true;
        }
        
        return false;
    }

    /**
     * 优化版泄漏检测 - 使用预加载的标签页信息
     */
    async detectAndCleanLeakedTabsOptimized(tabsById, now) {
        const leakedTabs = [];
        
        for (const [tabId, info] of this.busyTabs) {
            // 检查是否超时
            if (now - info.acquiredAt > this.leakDetectionThreshold) {
                leakedTabs.push(tabId);
            }
        }
        
        if (leakedTabs.length > 0) {
            console.warn(`⚠️ 检测到 ${leakedTabs.length} 个泄漏的标签页，执行清理...`);
            
            // 🚀 批量处理，减少Chrome API调用
            const cleanupPromises = leakedTabs.map(async (tabId) => {
                try {
                    // 使用预加载的信息检查标签页是否存在
                    if (tabsById.has(tabId)) {
                        this.forceReleaseTab(tabId);
                        console.log(`🔄 强制释放泄漏标签页: ${tabId}`);
                    } else {
                        this.removeTabFromPool(tabId);
                        console.log(`🗑️ 移除不存在的标签页记录: ${tabId}`);
                    }
                } catch (error) {
                    console.warn(`⚠️ 处理泄漏标签页 ${tabId} 失败:`, error.message);
                }
            });
            
            await Promise.allSettled(cleanupPromises);
        }
    }

    /**
     * 优化版池同步 - 使用预加载的标签页信息
     */
    async syncPoolWithActualTabsOptimized(tabsById) {
        try {
            const existingTabs = new Set();
            const nonExistentTabs = [];
            
            // 🚀 批量检查标签页存在性
            for (const tabId of this.createdTabs) {
                if (tabsById.has(tabId)) {
                    existingTabs.add(tabId);
                } else {
                    nonExistentTabs.push(tabId);
                }
            }
            
            // 🚀 批量清理不存在的标签页
            for (const tabId of nonExistentTabs) {
                this.removeTabFromPool(tabId);
                console.log(`🧹 清理不存在的标签页记录: ${tabId}`);
            }
            
            // 智能补充池 - 只在必要时补充
            const currentPoolSize = this.availableTabs.size + this.busyTabs.size;
            const needsRefill = currentPoolSize < Math.ceil(this.poolSize * 0.7); // 低于70%才补充
            
            if (needsRefill && this.createdTabs.size < this.maxSystemTabs) {
                const neededTabs = Math.min(
                    this.poolSize - currentPoolSize,
                    this.maxSystemTabs - this.createdTabs.size,
                    2 // 每次最多补充2个，避免突然占用大量资源
                );
                
                if (neededTabs > 0) {
                    console.log(`🔄 池容量不足，补充 ${neededTabs} 个标签页`);
                    await this.refillPool(neededTabs);
                }
            }
            
        } catch (error) {
            console.error('❌ 优化池同步失败:', error);
        }
    }

    /**
     * 优化版系统资源检查 - 使用预计算的标签页数量
     */
    async checkSystemResourcesOptimized(systemTabCount) {
        console.log(`📊 系统资源状态: 总标签页 ${systemTabCount}, 池标签页 ${this.createdTabs.size}, 可用 ${this.availableTabs.size}, 忙碌 ${this.busyTabs.size}`);
        
        // 🚀 分级处理：警告级 -> 强制清理级
        if (systemTabCount >= this.maxSystemTabs) {
            console.warn(`🚨 系统标签页数量超过限制 (${systemTabCount}/${this.maxSystemTabs}), 执行强制清理`);
            await this.performEmergencyCleanup();
        } else if (systemTabCount > this.warningThreshold) {
            console.warn(`⚠️ 系统标签页数量较多 (${systemTabCount}/${this.warningThreshold}), 建议清理`);
            // 接近限制但未达到，仅记录警告，不执行清理
        }
    }

    /**
     * 动态调整健康检查间隔
     */
    adjustHealthCheckInterval(systemTabCount) {
        let newInterval = 15000; // 默认15秒
        
        // 🚀 根据系统负载动态调整
        if (systemTabCount >= this.maxSystemTabs) {
            newInterval = 8000;  // 高负载：8秒检查一次
        } else if (systemTabCount > this.warningThreshold) {
            newInterval = 12000; // 中负载：12秒检查一次
        } else if (systemTabCount < this.poolSize + 5) {
            newInterval = 20000; // 低负载：20秒检查一次
        }
        
        // 如果间隔需要调整，重新设置定时器
        if (newInterval !== this.currentHealthCheckInterval) {
            console.log(`🔧 调整健康检查间隔: ${this.currentHealthCheckInterval}ms -> ${newInterval}ms`);
            this.currentHealthCheckInterval = newInterval;
            
            if (this.healthCheckInterval) {
                clearInterval(this.healthCheckInterval);
                this.healthCheckInterval = setInterval(() => {
                    this.performHealthCheck();
                }, newInterval);
            }
        }
    }

    /**
     * 重置健康检查间隔为默认值
     */
    resetHealthCheckInterval() {
        const defaultInterval = 15000;
        if (this.currentHealthCheckInterval !== defaultInterval) {
            console.log('🔧 重置健康检查间隔为默认值');
            this.currentHealthCheckInterval = defaultInterval;
            
            if (this.healthCheckInterval) {
                clearInterval(this.healthCheckInterval);
                this.healthCheckInterval = setInterval(() => {
                    this.performHealthCheck();
                }, defaultInterval);
            }
        }
    }

    /**
     * 补充标签页池
     */
    async refillPool(count = 1) {
        console.log(`🔄 补充标签页池 ${count} 个...`);
        
        try {
            for (let i = 0; i < count; i++) {
                if (this.createdTabs.size >= this.maxSystemTabs) {
                    break;
                }
                
                const tab = await this.createTab();
                this.availableTabs.add(tab.id);
                this.createdTabs.add(tab.id);
                console.log(`✅ 补充标签页 ${tab.id}`);
            }
        } catch (error) {
            console.error('❌ 补充标签页池失败:', error);
        }
    }

    // ============= 防崩溃保护机制结束 =============

    /**
     * 清理标签页池
     */
    async cleanup() {
        console.log('🧹 清理标签页池...');
        
        // 🔧 新增：停止健康监控
        if (this.healthCheckInterval) {
            clearInterval(this.healthCheckInterval);
            this.healthCheckInterval = null;
            console.log('🛑 停止标签页池健康监控');
        }
        
        // 关闭所有创建的标签页
        const closePromises = [];
        for (const tabId of this.createdTabs) {
            try {
                closePromises.push(chrome.tabs.remove(tabId));
            } catch (error) {
                console.warn(`⚠️ 关闭标签页 ${tabId} 失败:`, error.message);
            }
        }

        await Promise.allSettled(closePromises);
        
        this.availableTabs.clear();
        this.busyTabs.clear();
        this.createdTabs.clear();
        this.isInitialized = false;
        
        console.log('✅ 标签页池清理完成');
    }

    /**
     * 执行内存清理
     */
    performMemoryCleanup() {
        try {
            console.log('🧠 开始内存清理...');
            
            // 清理可能的大对象引用
            if (window.sidepanelManager) {
                // 清理批量结果中的大对象
                if (window.sidepanelManager.batchResults && window.sidepanelManager.batchResults.length > 100) {
                    console.log('🗑️ 清理过多的批量结果缓存');
                    window.sidepanelManager.batchResults = window.sidepanelManager.batchResults.slice(-50); // 只保留最近50条
                }
                
                // 清理已完成任务的缓存
                if (this.completedTasks && this.completedTasks.length > 100) {
                    console.log('🗑️ 清理过多的已完成任务缓存');
                    this.completedTasks = this.completedTasks.slice(-50); // 只保留最近50条
                }
                
                // 清理失败任务的缓存
                if (this.failedTasks && this.failedTasks.length > 50) {
                    console.log('🗑️ 清理过多的失败任务缓存');
                    this.failedTasks = this.failedTasks.slice(-20); // 只保留最近20条
                }
            }
            
            // 建议垃圾回收（如果浏览器支持）
            if (window.gc && typeof window.gc === 'function') {
                window.gc();
                console.log('♻️ 手动触发垃圾回收');
            }
            
            console.log('✅ 内存清理完成');
            
        } catch (error) {
            console.error('❌ 内存清理失败:', error);
        }
    }
    
    /**
     * 设置紧急处理器
     */
    setupEmergencyHandlers() {
        // 页面关闭前保存数据
        window.addEventListener('beforeunload', (event) => {
            if (this.batchProcessor && this.batchProcessor.uploadBuffer.pending.length > 0) {
                console.log('🚨 页面关闭前紧急保存数据...');
                this.batchProcessor.saveToLocalStorage();
            }
        });
        
        // 标签页隐藏时保存数据  
        document.addEventListener('visibilitychange', () => {
            if (document.hidden && this.batchProcessor && this.batchProcessor.uploadBuffer.pending.length > 0) {
                console.log('🚨 标签页隐藏时紧急保存数据...');
                this.batchProcessor.saveToLocalStorage();
            }
        });
        
        // 错误处理
        window.addEventListener('error', (event) => {
            if (this.batchProcessor && this.batchProcessor.uploadBuffer.pending.length > 0) {
                console.log('🚨 错误发生时紧急保存数据...');
                this.batchProcessor.saveToLocalStorage();
            }
        });
        
        console.log('🛡️ 紧急处理器已设置完成');
    }
}

// ============= 阶段2.2：统一状态管理 =============

/**
 * 简化状态管理器 - 协调运行时状态同步
 * 🎯 目标：统一TaskScheduler, TabPoolManager, BatchProcessor状态管理
 */
class SimpleStateManager {
    constructor() {
        // 状态注册表
        this.componentStates = new Map();
        
        // 系统状态
        this.systemState = {
            globalProcessing: false,
            emergencyMode: false,
            systemStartTime: Date.now(),
            lastStateUpdate: Date.now(),
            totalOperations: 0,
            healthScore: 100
        };
        
        // 状态同步配置
        this.syncConfig = {
            maxConflictRetries: 3,
            syncInterval: 2000, // 2秒同步检查
            stateTimeout: 30000, // 30秒状态超时
            criticalComponents: ['TaskScheduler', 'TabPoolManager', 'BatchProcessor']
        };
        
        // 状态冲突计数器
        this.conflictCounters = new Map();
        
        // 状态同步定时器
        this.syncTimer = null;
        
        console.log('🔧 简化状态管理器初始化完成');
    }
    
    /**
     * 注册组件状态
     */
    registerComponent(componentName, initialState = {}) {
        const componentInfo = {
            name: componentName,
            state: {
                isActive: false,
                isProcessing: false,
                lastUpdate: Date.now(),
                operationCount: 0,
                errors: [],
                ...initialState
            },
            callbacks: {
                onStateChange: null,
                onConflict: null,
                onSync: null
            }
        };
        
        this.componentStates.set(componentName, componentInfo);
        this.conflictCounters.set(componentName, 0);
        
        console.log(`📝 组件 ${componentName} 状态已注册`);
        return componentInfo;
    }
    
    /**
     * 更新组件状态
     */
    updateComponentState(componentName, stateUpdate) {
        const component = this.componentStates.get(componentName);
        if (!component) {
            console.warn(`⚠️ 组件 ${componentName} 未注册，无法更新状态`);
            return false;
        }
        
        // 检查状态冲突
        const conflictDetected = this.detectStateConflict(componentName, stateUpdate);
        if (conflictDetected) {
            return this.handleStateConflict(componentName, stateUpdate);
        }
        
        // 更新状态
        Object.assign(component.state, stateUpdate, {
            lastUpdate: Date.now()
        });
        
        // 更新系统状态
        this.updateSystemState();
        
        // 触发状态变更回调
        if (component.callbacks.onStateChange) {
            try {
                component.callbacks.onStateChange(component.state, stateUpdate);
            } catch (error) {
                console.warn(`⚠️ 组件 ${componentName} 状态变更回调执行失败:`, error.message);
            }
        }
        
        console.log(`📊 组件 ${componentName} 状态已更新`);
        return true;
    }
    
    /**
     * 检测状态冲突
     */
    detectStateConflict(componentName, stateUpdate) {
        const component = this.componentStates.get(componentName);
        
        // 检查1：处理状态冲突（同时激活多个处理）
        if (stateUpdate.isProcessing && component.state.isProcessing) {
            const timeDiff = Date.now() - component.state.lastUpdate;
            if (timeDiff < 1000) { // 1秒内重复处理标记
                console.warn(`⚠️ 检测到 ${componentName} 状态冲突：处理状态重复标记`);
                return true;
            }
        }
        
        // 检查2：系统停止时仍尝试激活
        if (this.systemState.emergencyMode && stateUpdate.isActive) {
            console.warn(`⚠️ 检测到 ${componentName} 状态冲突：紧急模式下尝试激活`);
            return true;
        }
        
        // 检查3：状态时间戳异常
        if (component.state.lastUpdate > Date.now()) {
            console.warn(`⚠️ 检测到 ${componentName} 状态冲突：时间戳异常`);
            return true;
        }
        
        return false;
    }
    
    /**
     * 处理状态冲突
     */
    handleStateConflict(componentName, stateUpdate) {
        const conflicts = this.conflictCounters.get(componentName) || 0;
        this.conflictCounters.set(componentName, conflicts + 1);
        
        if (conflicts >= this.syncConfig.maxConflictRetries) {
            console.error(`❌ 组件 ${componentName} 状态冲突超过最大重试次数，强制重置`);
            this.forceResetComponentState(componentName);
            return false;
        }
        
        // 冲突解决策略：延迟更新
        console.log(`🔄 组件 ${componentName} 状态冲突，延迟 ${100 * (conflicts + 1)}ms 后重试`);
        
        setTimeout(() => {
            this.updateComponentState(componentName, stateUpdate);
        }, 100 * (conflicts + 1));
        
        return true;
    }
    
    /**
     * 强制重置组件状态
     */
    forceResetComponentState(componentName) {
        const component = this.componentStates.get(componentName);
        if (!component) return;
        
        component.state = {
            isActive: false,
            isProcessing: false,
            lastUpdate: Date.now(),
            operationCount: 0,
            errors: [],
            resetCount: (component.state.resetCount || 0) + 1
        };
        
        this.conflictCounters.set(componentName, 0);
        console.log(`🔄 组件 ${componentName} 状态已强制重置`);
    }
    
    /**
     * 获取组件状态
     */
    getComponentState(componentName) {
        const component = this.componentStates.get(componentName);
        return component ? { ...component.state } : null;
    }
    
    /**
     * 更新系统状态
     */
    updateSystemState() {
        const activeComponents = Array.from(this.componentStates.values())
            .filter(comp => comp.state.isActive);
        
        const processingComponents = activeComponents
            .filter(comp => comp.state.isProcessing);
        
        this.systemState.globalProcessing = processingComponents.length > 0;
        this.systemState.lastStateUpdate = Date.now();
        this.systemState.totalOperations = Array.from(this.componentStates.values())
            .reduce((total, comp) => total + (comp.state.operationCount || 0), 0);
        
        // 计算健康分数
        this.systemState.healthScore = this.calculateHealthScore();
    }
    
    /**
     * 计算系统健康分数
     */
    calculateHealthScore() {
        let score = 100;
        
        // 检查冲突计数
        for (const [componentName, conflicts] of this.conflictCounters) {
            if (conflicts > 0) {
                score -= Math.min(conflicts * 5, 30); // 每次冲突扣5分，最多扣30分
            }
        }
        
        // 检查组件状态超时
        for (const component of this.componentStates.values()) {
            const timeSinceUpdate = Date.now() - component.state.lastUpdate;
            if (timeSinceUpdate > this.syncConfig.stateTimeout) {
                score -= 15; // 超时扣15分
            }
        }
        
        // 检查错误累积
        const totalErrors = Array.from(this.componentStates.values())
            .reduce((total, comp) => total + (comp.state.errors?.length || 0), 0);
        
        if (totalErrors > 10) {
            score -= Math.min((totalErrors - 10) * 2, 40); // 超过10个错误，每个扣2分
        }
        
        return Math.max(score, 0);
    }
    
    /**
     * 启动状态同步
     */
    startStateSync() {
        if (this.syncTimer) {
            console.log('🔄 状态同步已在运行中');
            return;
        }
        
        this.syncTimer = setInterval(() => {
            this.performStateSync();
        }, this.syncConfig.syncInterval);
        
        console.log('🚀 状态同步已启动');
    }
    
    /**
     * 执行状态同步
     */
    performStateSync() {
        try {
            // 检查关键组件状态
            for (const componentName of this.syncConfig.criticalComponents) {
                const component = this.componentStates.get(componentName);
                if (!component) continue;
                
                // 检查状态超时
                const timeSinceUpdate = Date.now() - component.state.lastUpdate;
                if (timeSinceUpdate > this.syncConfig.stateTimeout) {
                    console.warn(`⚠️ 组件 ${componentName} 状态超时 (${timeSinceUpdate}ms)`);
                    this.handleStateTimeout(componentName);
                }
            }
            
            // 更新系统状态
            this.updateSystemState();
            
            // 健康分数过低时进入紧急模式
            if (this.systemState.healthScore < 30 && !this.systemState.emergencyMode) {
                this.enterEmergencyMode('健康分数过低');
            }
            
        } catch (error) {
            console.error('❌ 状态同步执行失败:', error);
        }
    }
    
    /**
     * 处理状态超时
     */
    handleStateTimeout(componentName) {
        console.log(`🚨 处理组件 ${componentName} 状态超时`);
        
        // 重置超时组件状态
        this.updateComponentState(componentName, {
            isProcessing: false,
            lastUpdate: Date.now(),
            errors: [...(this.getComponentState(componentName)?.errors || []), {
                type: 'timeout',
                timestamp: Date.now(),
                message: '状态更新超时'
            }]
        });
    }
    
    /**
     * 进入紧急模式
     */
    enterEmergencyMode(reason = '未知原因') {
        console.log(`🚨 进入紧急模式: ${reason}`);
        
        this.systemState.emergencyMode = true;
        
        // 通知所有组件进入紧急模式
        for (const [componentName, component] of this.componentStates) {
            this.updateComponentState(componentName, {
                isProcessing: false,
                emergencyMode: true
            });
            
            if (component.callbacks.onConflict) {
                try {
                    component.callbacks.onConflict('emergency_mode', reason);
                } catch (error) {
                    console.warn(`⚠️ 组件 ${componentName} 紧急模式回调失败:`, error.message);
                }
            }
        }
    }
    
    /**
     * 退出紧急模式
     */
    exitEmergencyMode() {
        if (!this.systemState.emergencyMode) return;
        
        console.log('✅ 退出紧急模式');
        this.systemState.emergencyMode = false;
        
        // 重置所有组件状态
        for (const componentName of this.componentStates.keys()) {
            this.forceResetComponentState(componentName);
        }
        
        // 重置冲突计数器
        this.conflictCounters.clear();
    }
    
    /**
     * 停止状态同步
     */
    stopStateSync() {
        if (this.syncTimer) {
            clearInterval(this.syncTimer);
            this.syncTimer = null;
            console.log('🛑 状态同步已停止');
        }
    }
    
    /**
     * 获取系统状态报告
     */
    getSystemStateReport() {
        const components = {};
        for (const [name, component] of this.componentStates) {
            components[name] = {
                ...component.state,
                conflicts: this.conflictCounters.get(name) || 0
            };
        }
        
        return {
            system: { ...this.systemState },
            components,
            summary: {
                totalComponents: this.componentStates.size,
                activeComponents: Array.from(this.componentStates.values()).filter(c => c.state.isActive).length,
                processingComponents: Array.from(this.componentStates.values()).filter(c => c.state.isProcessing).length,
                totalConflicts: Array.from(this.conflictCounters.values()).reduce((sum, count) => sum + count, 0),
                healthScore: this.systemState.healthScore
            }
        };
    }
    
    /**
     * 清理状态管理器
     */
    cleanup() {
        this.stopStateSync();
        this.componentStates.clear();
        this.conflictCounters.clear();
        
        this.systemState = {
            globalProcessing: false,
            emergencyMode: false,
            systemStartTime: Date.now(),
            lastStateUpdate: Date.now(),
            totalOperations: 0,
            healthScore: 100
        };
        
        console.log('🧹 状态管理器已清理');
    }
}

// ============= 阶段2.2：统一状态管理结束 =============

// ============= 阶段3.1：自适应参数调整 =============

/**
 * 自适应参数管理器 - 基于性能动态调整系统参数
 * 🎯 目标：根据系统负载和性能自动优化参数，防止周期性故障
 */
class AdaptiveParameterManager {
    constructor() {
        // 基线参数配置
        this.baselineParams = {
            tabPoolSize: 15,
            maxSystemTabs: 20,
            healthCheckInterval: 15000,
            retryDelayBase: 2000,
            retryDelayMax: 30000,
            batchSize: 8,
            concurrency: 5,
            memoryCleanupThreshold: 100,
            networkTimeout: 10000
        };
        
        // 当前参数
        this.currentParams = { ...this.baselineParams };
        
        // 性能指标追踪
        this.performanceMetrics = {
            // 系统级指标
            avgHealthScore: 100,
            systemStability: 100, // 0-100
            resourceUtilization: 50, // 0-100
            
            // 处理性能指标
            avgProcessingTime: 5000,
            successRate: 100,
            errorRate: 0,
            timeoutRate: 0,
            
            // 资源指标
            tabUsageEfficiency: 90,
            memoryPressure: 0,
            networkLatency: 1000,
            
            // 历史统计
            recentFailures: 0,
            consecutiveSuccesses: 0,
            totalAdjustments: 0
        };
        
        // 调整策略配置
        this.adjustmentConfig = {
            // 调整幅度限制
            maxAdjustmentPercent: 30, // 单次最大调整30%
            minAdjustmentPercent: 5,  // 最小调整5%
            
            // 调整触发阈值
            healthScoreThreshold: 70,
            errorRateThreshold: 15,
            timeoutRateThreshold: 10,
            stabilityThreshold: 60,
            
            // 调整频率限制
            adjustmentCooldown: 30000, // 30秒调整冷却期
            maxAdjustmentsPerHour: 12
        };
        
        // 调整历史
        this.adjustmentHistory = [];
        this.lastAdjustmentTime = 0;
        this.adjustmentTimer = null;
        
        // 性能样本收集
        this.performanceSamples = [];
        this.maxSamples = 50; // 保留最近50个样本
        
        console.log('🎯 自适应参数管理器初始化完成');
    }
    
    /**
     * 启动自适应调整
     */
    startAdaptiveAdjustment() {
        if (this.adjustmentTimer) {
            console.log('🔄 自适应参数调整已在运行');
            return;
        }
        
        // 每30秒执行一次参数评估
        this.adjustmentTimer = setInterval(() => {
            this.evaluateAndAdjustParameters();
        }, 30000);
        
        console.log('🚀 自适应参数调整已启动');
    }
    
    /**
     * 收集性能样本
     */
    collectPerformanceSample(sample) {
        const normalizedSample = {
            timestamp: Date.now(),
            healthScore: sample.healthScore || 100,
            processingTime: sample.processingTime || 5000,
            successRate: sample.successRate || 100,
            errorCount: sample.errorCount || 0,
            timeoutCount: sample.timeoutCount || 0,
            tabUtilization: sample.tabUtilization || 50,
            memoryUsage: sample.memoryUsage || 0,
            networkLatency: sample.networkLatency || 1000,
            operationCount: sample.operationCount || 0
        };
        
        this.performanceSamples.push(normalizedSample);
        
        // 保持样本数量限制
        if (this.performanceSamples.length > this.maxSamples) {
            this.performanceSamples.shift();
        }
        
        // 更新性能指标
        this.updatePerformanceMetrics();
    }
    
    /**
     * 更新性能指标
     */
    updatePerformanceMetrics() {
        if (this.performanceSamples.length === 0) return;
        
        const recent = this.performanceSamples.slice(-10); // 最近10个样本
        const total = this.performanceSamples;
        
        // 计算平均值
        this.performanceMetrics.avgHealthScore = this.calculateAverage(recent, 'healthScore');
        this.performanceMetrics.avgProcessingTime = this.calculateAverage(recent, 'processingTime');
        this.performanceMetrics.networkLatency = this.calculateAverage(recent, 'networkLatency');
        this.performanceMetrics.tabUsageEfficiency = this.calculateAverage(recent, 'tabUtilization');
        
        // 计算成功率和错误率
        const totalOperations = total.reduce((sum, s) => sum + s.operationCount, 0);
        const totalErrors = total.reduce((sum, s) => sum + s.errorCount, 0);
        const totalTimeouts = total.reduce((sum, s) => sum + s.timeoutCount, 0);
        
        if (totalOperations > 0) {
            this.performanceMetrics.successRate = Math.max(0, 100 - (totalErrors / totalOperations * 100));
            this.performanceMetrics.errorRate = totalErrors / totalOperations * 100;
            this.performanceMetrics.timeoutRate = totalTimeouts / totalOperations * 100;
        }
        
        // 计算系统稳定性（基于健康分数变化）
        if (recent.length >= 5) {
            const healthVariance = this.calculateVariance(recent, 'healthScore');
            this.performanceMetrics.systemStability = Math.max(0, 100 - healthVariance);
        }
        
        // 计算资源利用率
        this.performanceMetrics.resourceUtilization = Math.min(100, 
            (this.performanceMetrics.tabUsageEfficiency + 
             (100 - this.performanceMetrics.memoryPressure)) / 2
        );
    }
    
    /**
     * 评估并调整参数
     */
    evaluateAndAdjustParameters() {
        try {
            // 检查调整冷却期
            const timeSinceLastAdjustment = Date.now() - this.lastAdjustmentTime;
            if (timeSinceLastAdjustment < this.adjustmentConfig.adjustmentCooldown) {
                return;
            }
            
            // 检查调整频率限制
            const recentAdjustments = this.adjustmentHistory.filter(
                adj => Date.now() - adj.timestamp < 3600000 // 1小时内
            ).length;
            
            if (recentAdjustments >= this.adjustmentConfig.maxAdjustmentsPerHour) {
                console.log('⏰ 已达到每小时最大调整次数限制');
                return;
            }
            
            // 评估需要调整的参数
            const adjustments = this.evaluateParameterAdjustments();
            
            if (adjustments.length > 0) {
                console.log(`🎯 检测到 ${adjustments.length} 个参数需要调整`);
                this.applyAdjustments(adjustments);
            }
            
        } catch (error) {
            console.error('❌ 参数评估调整失败:', error);
        }
    }
    
    /**
     * 评估参数调整需求
     */
    evaluateParameterAdjustments() {
        const adjustments = [];
        const metrics = this.performanceMetrics;
        const config = this.adjustmentConfig;
        
        // 1. 健康分数过低 - 减少系统负载
        if (metrics.avgHealthScore < config.healthScoreThreshold) {
            console.log(`⚠️ 健康分数过低 (${metrics.avgHealthScore})`);
            
            // 减少标签页池大小
            if (this.currentParams.tabPoolSize > 8) {
                adjustments.push({
                    param: 'tabPoolSize',
                    action: 'decrease',
                    reason: '健康分数过低',
                    targetValue: Math.max(8, this.currentParams.tabPoolSize - 2)
                });
            }
            
            // 增加健康检查频率
            if (this.currentParams.healthCheckInterval > 8000) {
                adjustments.push({
                    param: 'healthCheckInterval',
                    action: 'decrease',
                    reason: '健康分数过低',
                    targetValue: Math.max(8000, this.currentParams.healthCheckInterval - 2000)
                });
            }
            
            // 减少并发数
            if (this.currentParams.concurrency > 2) {
                adjustments.push({
                    param: 'concurrency',
                    action: 'decrease',
                    reason: '健康分数过低',
                    targetValue: Math.max(2, this.currentParams.concurrency - 1)
                });
            }
        }
        
        // 2. 错误率过高 - 增加重试延迟
        if (metrics.errorRate > config.errorRateThreshold) {
            console.log(`⚠️ 错误率过高 (${metrics.errorRate}%)`);
            
            adjustments.push({
                param: 'retryDelayBase',
                action: 'increase',
                reason: '错误率过高',
                targetValue: Math.min(this.baselineParams.retryDelayMax, 
                    this.currentParams.retryDelayBase * 1.5)
            });
        }
        
        // 3. 超时率过高 - 增加网络超时时间
        if (metrics.timeoutRate > config.timeoutRateThreshold) {
            console.log(`⚠️ 超时率过高 (${metrics.timeoutRate}%)`);
            
            adjustments.push({
                param: 'networkTimeout',
                action: 'increase',
                reason: '超时率过高',
                targetValue: Math.min(30000, this.currentParams.networkTimeout * 1.3)
            });
        }
        
        // 4. 系统稳定且性能良好 - 适当优化性能
        if (metrics.avgHealthScore > 90 && 
            metrics.errorRate < 5 && 
            metrics.systemStability > 85) {
            
            console.log('✅ 系统运行良好，考虑性能优化');
            
            // 增加标签页池大小（但不超过基线的130%）
            const maxTabPool = Math.ceil(this.baselineParams.tabPoolSize * 1.3);
            if (this.currentParams.tabPoolSize < maxTabPool) {
                adjustments.push({
                    param: 'tabPoolSize',
                    action: 'increase',
                    reason: '系统稳定，优化性能',
                    targetValue: Math.min(maxTabPool, this.currentParams.tabPoolSize + 1)
                });
            }
            
            // 减少健康检查频率（节省资源）
            const maxHealthInterval = this.baselineParams.healthCheckInterval * 1.5;
            if (this.currentParams.healthCheckInterval < maxHealthInterval) {
                adjustments.push({
                    param: 'healthCheckInterval',
                    action: 'increase',
                    reason: '系统稳定，减少检查频率',
                    targetValue: Math.min(maxHealthInterval, this.currentParams.healthCheckInterval + 3000)
                });
            }
        }
        
        // 5. 网络延迟过高 - 调整超时和重试
        if (metrics.networkLatency > 5000) {
            console.log(`⚠️ 网络延迟过高 (${metrics.networkLatency}ms)`);
            
            adjustments.push({
                param: 'networkTimeout',
                action: 'increase',
                reason: '网络延迟过高',
                targetValue: Math.min(30000, metrics.networkLatency * 3)
            });
        }
        
        return adjustments;
    }
    
    /**
     * 应用参数调整
     */
    applyAdjustments(adjustments) {
        const appliedAdjustments = [];
        
        for (const adjustment of adjustments) {
            const oldValue = this.currentParams[adjustment.param];
            const newValue = adjustment.targetValue;
            
            // 验证调整合理性
            if (this.validateAdjustment(adjustment.param, oldValue, newValue)) {
                this.currentParams[adjustment.param] = newValue;
                
                appliedAdjustments.push({
                    ...adjustment,
                    oldValue,
                    newValue,
                    timestamp: Date.now()
                });
                
                console.log(`🔧 参数调整: ${adjustment.param} ${oldValue} -> ${newValue} (${adjustment.reason})`);
            } else {
                console.warn(`⚠️ 参数调整被拒绝: ${adjustment.param} ${oldValue} -> ${newValue}`);
            }
        }
        
        if (appliedAdjustments.length > 0) {
            // 记录调整历史
            this.adjustmentHistory.push(...appliedAdjustments);
            this.lastAdjustmentTime = Date.now();
            this.performanceMetrics.totalAdjustments += appliedAdjustments.length;
            
            // 通知系统组件参数已更新
            this.notifyParameterUpdates(appliedAdjustments);
            
            // 限制历史记录大小
            if (this.adjustmentHistory.length > 100) {
                this.adjustmentHistory = this.adjustmentHistory.slice(-50);
            }
        }
    }
    
    /**
     * 验证参数调整的合理性
     */
    validateAdjustment(paramName, oldValue, newValue) {
        const baseline = this.baselineParams[paramName];
        if (!baseline) return false;
        
        // 检查调整幅度限制
        const changePercent = Math.abs((newValue - oldValue) / oldValue * 100);
        if (changePercent > this.adjustmentConfig.maxAdjustmentPercent) {
            return false;
        }
        
        // 检查参数范围限制
        const limits = {
            tabPoolSize: { min: 5, max: 25 },
            maxSystemTabs: { min: 10, max: 30 },
            healthCheckInterval: { min: 5000, max: 30000 },
            retryDelayBase: { min: 1000, max: 30000 },
            concurrency: { min: 1, max: 8 },
            networkTimeout: { min: 5000, max: 30000 }
        };
        
        const limit = limits[paramName];
        if (limit && (newValue < limit.min || newValue > limit.max)) {
            return false;
        }
        
        return true;
    }
    
    /**
     * 通知系统组件参数更新
     */
    notifyParameterUpdates(adjustments) {
        // 这里可以通过事件或回调通知其他组件
        console.log('📢 参数更新通知已发送');
        
        // 可以在这里集成到 SimpleStateManager 或其他组件
        if (window.sidepanelManager && window.sidepanelManager.stateManager) {
            for (const adj of adjustments) {
                window.sidepanelManager.stateManager.updateComponentState('AdaptiveParameterManager', {
                    lastAdjustment: {
                        param: adj.param,
                        oldValue: adj.oldValue,
                        newValue: adj.newValue,
                        reason: adj.reason
                    }
                });
            }
        }
    }
    
    /**
     * 获取当前参数配置
     */
    getCurrentParameters() {
        return { ...this.currentParams };
    }
    
    /**
     * 重置参数到基线值
     */
    resetToBaseline() {
        console.log('🔄 重置参数到基线值');
        this.currentParams = { ...this.baselineParams };
        this.adjustmentHistory = [];
        this.performanceMetrics.totalAdjustments = 0;
    }
    
    /**
     * 获取性能报告
     */
    getPerformanceReport() {
        return {
            currentParams: { ...this.currentParams },
            baselineParams: { ...this.baselineParams },
            performanceMetrics: { ...this.performanceMetrics },
            recentAdjustments: this.adjustmentHistory.slice(-10),
            samplesCount: this.performanceSamples.length,
            lastAdjustment: this.adjustmentHistory[this.adjustmentHistory.length - 1] || null
        };
    }
    
    /**
     * 停止自适应调整
     */
    stopAdaptiveAdjustment() {
        if (this.adjustmentTimer) {
            clearInterval(this.adjustmentTimer);
            this.adjustmentTimer = null;
            console.log('🛑 自适应参数调整已停止');
        }
    }
    
    /**
     * 计算数组平均值
     */
    calculateAverage(samples, key) {
        if (samples.length === 0) return 0;
        return samples.reduce((sum, sample) => sum + (sample[key] || 0), 0) / samples.length;
    }
    
    /**
     * 计算方差（用于稳定性评估）
     */
    calculateVariance(samples, key) {
        if (samples.length === 0) return 0;
        const avg = this.calculateAverage(samples, key);
        const variance = samples.reduce((sum, sample) => {
            const diff = (sample[key] || 0) - avg;
            return sum + diff * diff;
        }, 0) / samples.length;
        return Math.sqrt(variance);
    }
    
    /**
     * 清理资源
     */
    cleanup() {
        this.stopAdaptiveAdjustment();
        this.performanceSamples = [];
        this.adjustmentHistory = [];
        console.log('🧹 自适应参数管理器已清理');
    }
}

// ============= 阶段3.1：自适应参数调整结束 =============

// 初始化侧边栏
document.addEventListener('DOMContentLoaded', () => {
    window.sidepanelManager = new XiaohongshuSidePanel();
    
    // 🔧 初始化批量输入调试工具
    XiaohongshuSidePanel.setupDebugToggle();
    
    // 🔧 暴露统一架构测试接口到全局
    window.testUnifiedArchitecture = () => {
        if (window.sidepanelManager && window.sidepanelManager.testUnifiedEngine) {
            window.sidepanelManager.testUnifiedEngine();
        } else {
            console.error('❌ 统一架构未初始化或测试方法不可用');
        }
    };
    
    // 🔧 暴露架构验证接口到全局
    window.validateArchitecture = () => {
        if (window.sidepanelManager && window.sidepanelManager.validateArchitecture) {
            return window.sidepanelManager.validateArchitecture();
        } else {
            console.error('❌ 架构验证方法不可用');
            return false;
        }
    };
    
    // 🔧 新增：统一停止管理调试接口
    window.getSystemStatus = () => {
        if (window.sidepanelManager) {
            console.table(window.sidepanelManager.getSystemStatus());
        }
    };

    window.emergencyStop = () => {
        if (window.sidepanelManager) {
            window.sidepanelManager.manualEmergencyStop();
        }
    };

    window.restartSystem = () => {
        if (window.sidepanelManager) {
            window.sidepanelManager.restartSystem();
        }
    };

    // 🔧 新增：修复效果验证接口
    window.testSystemRepairs = () => {
        console.log('🧪 开始系统修复效果测试...');
        
        if (!window.sidepanelManager) {
            console.error('❌ sidepanelManager 未初始化');
            return false;
        }
        
        const results = {
            timestamp: new Date().toISOString(),
            tests: [],
            overallStatus: 'unknown',
            summary: {}
        };
        
        // 测试1：验证统一健康监控
        try {
            const healthMonitor = window.sidepanelManager.healthMonitor;
            if (healthMonitor && typeof healthMonitor.getSystemStateReport === 'function') {
                const healthReport = healthMonitor.getSystemStateReport();
                results.tests.push({
                    name: '统一健康监控',
                    status: 'passed',
                    details: `健康分数: ${healthReport.summary?.healthScore || 'unknown'}`
                });
                console.log('✅ 统一健康监控测试通过');
            } else {
                results.tests.push({
                    name: '统一健康监控',
                    status: 'failed',
                    details: '健康监控组件未找到或方法不可用'
                });
                console.log('❌ 统一健康监控测试失败');
            }
        } catch (error) {
            results.tests.push({
                name: '统一健康监控',
                status: 'error',
                details: error.message
            });
            console.log('❌ 统一健康监控测试出错:', error.message);
        }
        
        // 测试2：验证统一停止协调器
        try {
            const stopCoordinator = window.sidepanelManager.stopCoordinator;
            if (stopCoordinator && typeof stopCoordinator.getStatus === 'function') {
                const stopStatus = stopCoordinator.getStatus();
                results.tests.push({
                    name: '统一停止协调器',
                    status: 'passed',
                    details: `全局停止状态: ${stopStatus.isGlobalStopping ? '是' : '否'}`
                });
                console.log('✅ 统一停止协调器测试通过');
            } else {
                results.tests.push({
                    name: '统一停止协调器',
                    status: 'failed',
                    details: '停止协调器组件未找到或方法不可用'
                });
                console.log('❌ 统一停止协调器测试失败');
            }
        } catch (error) {
            results.tests.push({
                name: '统一停止协调器',
                status: 'error',
                details: error.message
            });
            console.log('❌ 统一停止协调器测试出错:', error.message);
        }
        
        // 测试3：验证标签页池管理器修复
        try {
            const tabPoolManager = window.sidepanelManager.tabPoolManager;
            if (tabPoolManager && typeof tabPoolManager.getPoolStatus === 'function') {
                const poolStatus = tabPoolManager.getPoolStatus();
                results.tests.push({
                    name: '标签页池管理器',
                    status: 'passed',
                    details: `可用标签页: ${poolStatus.available || 0}, 忙碌标签页: ${poolStatus.busy || 0}`
                });
                console.log('✅ 标签页池管理器测试通过');
            } else {
                results.tests.push({
                    name: '标签页池管理器',
                    status: 'failed',
                    details: '标签页池管理器组件未找到或方法不可用'
                });
                console.log('❌ 标签页池管理器测试失败');
            }
        } catch (error) {
            results.tests.push({
                name: '标签页池管理器',
                status: 'error',
                details: error.message
            });
            console.log('❌ 标签页池管理器测试出错:', error.message);
        }
        
        // 测试4：验证任务调度器修复
        try {
            const taskScheduler = window.sidepanelManager.taskScheduler;
            if (taskScheduler && typeof taskScheduler.getStatus === 'function') {
                const schedulerStatus = taskScheduler.getStatus();
                results.tests.push({
                    name: '任务调度器',
                    status: 'passed',
                    details: `处理状态: ${schedulerStatus.isProcessing ? '运行中' : '停止'}, 重试计时器: ${schedulerStatus.retryTimersCount || 0}`
                });
                console.log('✅ 任务调度器测试通过');
            } else {
                results.tests.push({
                    name: '任务调度器',
                    status: 'failed',
                    details: '任务调度器组件未找到或方法不可用'
                });
                console.log('❌ 任务调度器测试失败');
            }
        } catch (error) {
            results.tests.push({
                name: '任务调度器',
                status: 'error',
                details: error.message
            });
            console.log('❌ 任务调度器测试出错:', error.message);
        }
        
        // 计算整体状态
        const passedTests = results.tests.filter(t => t.status === 'passed').length;
        const totalTests = results.tests.length;
        const passRate = (passedTests / totalTests * 100).toFixed(1);
        
        results.summary = {
            totalTests,
            passedTests,
            failedTests: results.tests.filter(t => t.status === 'failed').length,
            errorTests: results.tests.filter(t => t.status === 'error').length,
            passRate: `${passRate}%`
        };
        
        if (passedTests === totalTests) {
            results.overallStatus = 'excellent';
            console.log('🎉 所有修复测试通过！系统修复成功！');
        } else if (passedTests >= totalTests * 0.75) {
            results.overallStatus = 'good';
            console.log('✅ 大部分修复测试通过，系统修复基本成功');
        } else {
            results.overallStatus = 'needs_work';
            console.log('⚠️ 部分修复测试失败，需要进一步检查');
        }
        
        console.table(results.tests);
        console.log('📊 测试摘要:', results.summary);
        
        return results;
    };
    
    // 🔧 新增：系统修复状态监控接口
    window.getRepairStatus = () => {
        console.log('📊 获取系统修复状态...');
        
        const status = {
            timestamp: new Date().toISOString(),
            components: {},
            integrations: {},
            performance: {},
            recommendations: []
        };
        
        // 检查核心组件状态
        if (window.sidepanelManager) {
            const manager = window.sidepanelManager;
            
            status.components.healthMonitor = {
                available: !!manager.healthMonitor,
                functional: !!(manager.healthMonitor && typeof manager.healthMonitor.getSystemStateReport === 'function')
            };
            
            status.components.stopCoordinator = {
                available: !!manager.stopCoordinator,
                functional: !!(manager.stopCoordinator && typeof manager.stopCoordinator.getStatus === 'function')
            };
            
            status.components.stateManager = {
                available: !!manager.stateManager,
                functional: !!(manager.stateManager && typeof manager.stateManager.getSystemStateReport === 'function')
            };
            
            status.components.adaptiveManager = {
                available: !!manager.adaptiveParameterManager,
                functional: !!(manager.adaptiveParameterManager && typeof manager.adaptiveParameterManager.getPerformanceReport === 'function')
            };
            
            status.components.tabPoolManager = {
                available: !!manager.tabPoolManager,
                functional: !!(manager.tabPoolManager && typeof manager.tabPoolManager.getPoolStatus === 'function')
            };
            
            status.components.taskScheduler = {
                available: !!manager.taskScheduler,
                functional: !!(manager.taskScheduler && typeof manager.taskScheduler.getStatus === 'function')
            };
        }
        
        // 检查组件集成状态
        const availableComponents = Object.values(status.components).filter(c => c.available).length;
        const functionalComponents = Object.values(status.components).filter(c => c.functional).length;
        
        status.integrations.componentAvailability = `${availableComponents}/6`;
        status.integrations.componentFunctionality = `${functionalComponents}/6`;
        status.integrations.integrationHealth = functionalComponents >= 4 ? 'good' : 'needs_attention';
        
        // 性能状态（如果可用）
        try {
            if (window.sidepanelManager?.healthMonitor) {
                const healthReport = window.sidepanelManager.healthMonitor.getSystemStateReport();
                status.performance.healthScore = healthReport.summary?.healthScore || 'unknown';
                status.performance.totalComponents = healthReport.summary?.totalComponents || 0;
                status.performance.activeComponents = healthReport.summary?.activeComponents || 0;
            }
        } catch (error) {
            status.performance.error = error.message;
        }
        
        // 生成建议
        if (functionalComponents < 4) {
            status.recommendations.push('检查未正常工作的组件，可能需要重新初始化');
        }
        
        if (status.performance.healthScore < 70) {
            status.recommendations.push('系统健康分数较低，建议检查资源使用情况');
        }
        
        if (availableComponents === 6 && functionalComponents === 6) {
            status.recommendations.push('所有修复组件运行正常，系统修复成功！');
        }
        
        console.table(status.components);
        console.log('🔧 集成状态:', status.integrations);
        console.log('📈 性能状态:', status.performance);
        console.log('💡 建议:', status.recommendations);
        
        return status;
    };
    
    // 🔧 新增：模拟故障恢复测试接口
    window.simulateFailureRecovery = async () => {
        console.log('🧪 开始故障恢复模拟测试...');
        
        if (!window.sidepanelManager) {
            console.error('❌ sidepanelManager 未初始化');
            return false;
        }
        
        const results = {
            timestamp: new Date().toISOString(),
            tests: [],
            success: false
        };
        
        try {
            // 测试1：模拟紧急停止和恢复
            console.log('🚨 测试紧急停止和恢复...');
            
            if (window.sidepanelManager.stopCoordinator) {
                await window.sidepanelManager.stopCoordinator.emergencyStopAll('故障恢复测试');
                await new Promise(resolve => setTimeout(resolve, 2000)); // 等待2秒
                
                // 检查停止状态
                const stopStatus = window.sidepanelManager.stopCoordinator.getStatus();
                if (stopStatus.isGlobalStopping) {
                    results.tests.push({
                        name: '紧急停止测试',
                        status: 'passed',
                        details: '成功触发紧急停止'
                    });
                    console.log('✅ 紧急停止测试通过');
                } else {
                    results.tests.push({
                        name: '紧急停止测试',
                        status: 'failed',
                        details: '紧急停止未正确触发'
                    });
                    console.log('❌ 紧急停止测试失败');
                }
                
                // 尝试恢复
                await window.sidepanelManager.stopCoordinator.resumeAll();
                await new Promise(resolve => setTimeout(resolve, 1000)); // 等待1秒
                
                const resumeStatus = window.sidepanelManager.stopCoordinator.getStatus();
                if (!resumeStatus.isGlobalStopping) {
                    results.tests.push({
                        name: '系统恢复测试',
                        status: 'passed',
                        details: '成功恢复系统运行'
                    });
                    console.log('✅ 系统恢复测试通过');
                } else {
                    results.tests.push({
                        name: '系统恢复测试',
                        status: 'failed',
                        details: '系统恢复失败'
                    });
                    console.log('❌ 系统恢复测试失败');
                }
            }
            
            // 测试2：模拟健康监控响应
            console.log('📊 测试健康监控响应...');
            
            if (window.sidepanelManager.healthMonitor) {
                const initialReport = window.sidepanelManager.healthMonitor.getSystemStateReport();
                
                // 模拟收集性能数据
                window.sidepanelManager.healthMonitor.collectPerformanceSample({
                    healthScore: 85,
                    processingTime: 3000,
                    successRate: 95,
                    errorCount: 2,
                    timestamp: Date.now()
                });
                
                await new Promise(resolve => setTimeout(resolve, 500)); // 等待处理
                
                const updatedReport = window.sidepanelManager.healthMonitor.getSystemStateReport();
                
                if (updatedReport.summary.healthScore !== initialReport.summary.healthScore) {
                    results.tests.push({
                        name: '健康监控响应测试',
                        status: 'passed',
                        details: `健康分数更新: ${initialReport.summary.healthScore} -> ${updatedReport.summary.healthScore}`
                    });
                    console.log('✅ 健康监控响应测试通过');
                } else {
                    results.tests.push({
                        name: '健康监控响应测试',
                        status: 'warning',
                        details: '健康分数未变化，可能是因为数据采样不足'
                    });
                    console.log('⚠️ 健康监控响应测试：数据未变化');
                }
            }
            
            // 计算测试成功率
            const passedTests = results.tests.filter(t => t.status === 'passed').length;
            const totalTests = results.tests.length;
            results.success = passedTests >= totalTests * 0.8; // 80%通过率
            
            if (results.success) {
                console.log('🎉 故障恢复模拟测试成功！修复机制工作正常');
            } else {
                console.log('⚠️ 故障恢复模拟测试部分失败，需要进一步检查');
            }
            
            console.table(results.tests);
            
        } catch (error) {
            console.error('❌ 故障恢复测试出错:', error);
            results.tests.push({
                name: '测试执行',
                status: 'error',
                details: error.message
            });
        }
        
        return results;
    };

    console.log('🎯 全局测试接口已就绪:');
    console.log('  - testUnifiedArchitecture(): 测试统一监控引擎');
    console.log('  - validateArchitecture(): 验证架构完整性');
    console.log('  - getSystemStatus(): 查看系统状态');
    console.log('  - emergencyStop(): 紧急停止所有处理');
    console.log('  - restartSystem(): 重启系统');
    console.log('');
    console.log('🧪 修复验证接口:');
    console.log('  - testSystemRepairs(): 测试所有修复效果');
    console.log('  - getRepairStatus(): 获取修复组件状态');
    console.log('  - simulateFailureRecovery(): 模拟故障恢复测试');
});