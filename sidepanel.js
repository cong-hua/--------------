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
 * 飞书API封装类
 */
class FeishuAPI {
    constructor() {
        this.accessToken = null;
        this.tokenExpiry = null;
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
    async testConnection(appId, appSecret, appToken, tableId) {
        try {
            console.log('🔍 开始测试飞书连接...');
            console.log('📋 App Token:', appToken ? `${appToken.substring(0, 12)}...` : '未提供');
            console.log('📋 Table ID:', tableId ? `${tableId.substring(0, 12)}...` : '未提供');
            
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
    async getExistingRecords(appId, appSecret, appToken, tableId, productIdField = '商品ID') {
        try {
            const token = await this.ensureValidToken(appId, appSecret);
            const existingIds = new Set();
            let hasMore = true;
            let pageToken = '';

            while (hasMore) {
                const url = new URL(`https://open.feishu.cn/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/records`);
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
                    data.data.items.forEach(record => {
                        const productId = record.fields[productIdField];
                        if (productId) {
                            existingIds.add(String(productId));
                        }
                    });

                    hasMore = data.data.has_more;
                    pageToken = data.data.page_token || '';
                } else {
                    throw new Error(`获取现有记录失败: ${data.msg}`);
                }
            }

            return Array.from(existingIds);
        } catch (error) {
            console.error('获取现有记录失败:', error);
            throw error;
        }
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
        
        // 商品链接 - 文本类型 (也可以是超链接类型)
        if (excelRow['商品链接']) {
            const linkValue = String(excelRow['商品链接']).trim();
            // 确保链接格式正确，但作为文本存储
            if (linkValue && !linkValue.toLowerCase().startsWith('http')) {
                record['商品链接'] = 'https://' + linkValue;
            } else {
                record['商品链接'] = linkValue;
            }
            console.log('✅ 映射商品链接 (文本):', record['商品链接'].length > 50 ? record['商品链接'].substring(0, 47) + '...' : record['商品链接']);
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
            // 只有当数据是纯数字或可转换为数字时才处理
            if (typeof salesValue === 'number') {
                record['商品销量'] = Math.round(salesValue);
                console.log('✅ 映射商品销量 (数字):', record['商品销量']);
            } else {
                // 尝试从文本中提取数字
                const salesStr = String(salesValue).replace(/[+人购买万千,\s]/g, '');
                let salesNum = parseFloat(salesStr);
                
                if (!isNaN(salesNum) && salesNum >= 0) {
                    // 处理万、千等单位
                    const originalStr = String(salesValue);
                    if (originalStr.includes('万')) {
                        salesNum = salesNum * 10000;
                    } else if (originalStr.includes('千')) {
                        salesNum = salesNum * 1000;
                    }
                    record['商品销量'] = Math.round(salesNum);
                    console.log('✅ 映射商品销量 (数字，从文本转换):', record['商品销量'], '原始:', salesValue);
                }
            }
        }
        
        // 店铺销量 - 数字类型
        if (excelRow['店铺销量'] && String(excelRow['店铺销量']).trim() !== 'none') {
            const storeSalesValue = excelRow['店铺销量'];
            // 只有当数据是纯数字或可转换为数字时才处理
            if (typeof storeSalesValue === 'number') {
                record['店铺销量'] = Math.round(storeSalesValue);
                console.log('✅ 映射店铺销量 (数字):', record['店铺销量']);
            } else {
                // 尝试从文本中提取数字
                const storeSalesStr = String(storeSalesValue).replace(/[+人购买万千,\s]/g, '');
                let storeSalesNum = parseFloat(storeSalesStr);
                
                if (!isNaN(storeSalesNum) && storeSalesNum >= 0) {
                    // 处理万、千等单位
                    const originalStr = String(storeSalesValue);
                    if (originalStr.includes('万')) {
                        storeSalesNum = storeSalesNum * 10000;
                    } else if (originalStr.includes('千')) {
                        storeSalesNum = storeSalesNum * 1000;
                    }
                    record['店铺销量'] = Math.round(storeSalesNum);
                    console.log('✅ 映射店铺销量 (数字，从文本转换):', record['店铺销量'], '原始:', storeSalesValue);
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
            if (['商品ID', '商品名称', '商品链接', '店铺名称', '备注'].includes(field)) {
                // 纯文本字段
                if (fieldType === 'string') {
                    typeValidation.文本字段.push(`${field}: "${value.length > 20 ? value.substring(0, 17) + '...' : value}"`);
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
            '商品ID', '商品名称', '商品链接', '店铺名称', '备注'
        ];
        textFields.forEach(field => {
            if (record[field] !== undefined && typeof record[field] !== 'string') {
                errors.push(`${field}必须为文本格式`);
            }
        });
        
        // 链接格式检查（文本字段，只做基本检查）
        if (record['商品链接']) {
            const linkValue = String(record['商品链接']).trim();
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
     * 获取存储的配置
     */
    async getStoredConfig() {
        return new Promise((resolve) => {
            chrome.storage.local.get(['feishuConfig'], (result) => {
                resolve(result.feishuConfig || {});
            });
        });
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
        console.log('开始数据验证，数据量:', data.length);
        
        if (!Array.isArray(data) || data.length === 0) {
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
        
        this.init();
    }

    /**
     * 初始化侧边栏
     */
    async init() {
        await this.loadSettings();
        await this.loadHistory();
        await this.loadFeishuConfig();
        this.bindEvents();
        this.updateUI();
        
        // 检查当前标签页是否为小红书页面
        this.checkCurrentPage();
        
        console.log('小红书数据监控助手已启动');
    }

    /**
     * 绑定事件监听器
     */
    bindEvents() {
        // 主要按钮
        document.getElementById('extractBtn').addEventListener('click', () => this.extractFromUrl());
        document.getElementById('extractCurrentBtn').addEventListener('click', () => this.extractCurrentPage());
        document.getElementById('clearBtn').addEventListener('click', () => this.clearInput());
        document.getElementById('pasteBtn').addEventListener('click', () => this.pasteFromClipboard());
        
        // 结果操作按钮
        document.getElementById('copyAllBtn').addEventListener('click', () => this.copyAllResults());
        document.getElementById('exportBtn').addEventListener('click', () => this.exportResults());
        document.getElementById('newExtractBtn').addEventListener('click', () => this.newExtract());
        
        // 复制按钮
        document.querySelectorAll('.copy-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.copyResult(e.target.dataset.copy));
        });
        
        // 历史记录
        document.getElementById('clearHistoryBtn').addEventListener('click', () => this.clearHistory());
        
        // 设置
        document.getElementById('autoExtract').addEventListener('change', () => this.saveSettings());
        document.getElementById('soundNotification').addEventListener('change', () => this.saveSettings());
        
        // 帮助和反馈
        document.getElementById('helpBtn').addEventListener('click', () => this.showHelp());
        document.getElementById('feedbackBtn').addEventListener('click', () => this.showFeedback());
        
        // 飞书配置相关
        document.getElementById('testConnectionBtn').addEventListener('click', () => this.testFeishuConnection());
        document.getElementById('saveConfigBtn').addEventListener('click', () => this.saveFeishuConfig());
        
        // 文件上传相关
        document.getElementById('excelFileInput').addEventListener('change', (e) => this.handleFileSelect(e));
        document.getElementById('uploadDataBtn').addEventListener('click', () => this.uploadDataToFeishu());
        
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
     * 验证URL是否为小红书商品链接
     */
    validateUrl() {
        const urlInput = document.getElementById('productUrl');
        const extractBtn = document.getElementById('extractBtn');
        const url = urlInput.value.trim();
        
        if (url === '') {
            extractBtn.disabled = true;
            urlInput.classList.remove('valid', 'invalid');
            return false;
        }
        
        if (this.isXiaohongshuUrl(url)) {
            extractBtn.disabled = false;
            urlInput.classList.add('valid');
            urlInput.classList.remove('invalid');
            return true;
        } else {
            extractBtn.disabled = true;
            urlInput.classList.add('invalid');
            urlInput.classList.remove('valid');
            return false;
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
     * 从输入的URL提取数据
     */
    async extractFromUrl() {
        const urlInput = document.getElementById('productUrl');
        const url = urlInput.value.trim();
        
        if (!this.validateUrl()) {
            this.showToast('请输入有效的小红书商品链接', 'error');
            return;
        }
        
        if (this.isExtracting) {
            this.showToast('正在提取中，请等待...', 'warning');
            return;
        }
        
        try {
            this.setExtracting(true);
            this.updateStatus('loading', '正在打开商品页面...', 20);
            
            // 创建新标签页并跳转
            const tab = await chrome.tabs.create({ url, active: false });
            
            this.updateStatus('loading', '等待页面加载...', 40);
            
            // 等待页面加载完成
            await this.waitForTabLoad(tab.id);
            
            this.updateStatus('loading', '正在提取数据...', 60);
            
            // 注入content script并提取数据
            await this.injectAndExtract(tab.id);
            
        } catch (error) {
            console.error('提取失败:', error);
            this.updateStatus('error', `提取失败: ${error.message}`, 0);
            this.showToast('数据提取失败，请重试', 'error');
            this.setExtracting(false);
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
     * 更新状态
     */
    updateStatus(type, message, progress = 0) {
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
        document.getElementById('productUrl').value = '';
        this.validateUrl();
    }

    /**
     * 从剪贴板粘贴
     */
    async pasteFromClipboard() {
        try {
            const text = await navigator.clipboard.readText();
            if (text && this.isXiaohongshuUrl(text)) {
                document.getElementById('productUrl').value = text;
                this.validateUrl();
                this.showToast('链接已粘贴', 'success');
            } else {
                this.showToast('剪贴板中没有有效的小红书链接', 'warning');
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
            const result = await chrome.storage.sync.get(['settings']);
            const settings = result.settings || {
                autoExtract: false,
                soundNotification: true
            };
            
            document.getElementById('autoExtract').checked = settings.autoExtract;
            document.getElementById('soundNotification').checked = settings.soundNotification;
        } catch (error) {
            console.error('加载设置失败:', error);
        }
    }

    /**
     * 保存设置
     */
    async saveSettings() {
        const settings = {
            autoExtract: document.getElementById('autoExtract').checked,
            soundNotification: document.getElementById('soundNotification').checked
        };
        
        try {
            await chrome.storage.sync.set({ settings });
            this.showToast('设置已保存', 'success');
        } catch (error) {
            console.error('保存设置失败:', error);
            this.showToast('设置保存失败', 'error');
        }
    }

    /**
     * 获取设置
     */
    async getSettings() {
        try {
            const result = await chrome.storage.sync.get(['settings']);
            return result.settings || {
                autoExtract: false,
                soundNotification: true
            };
        } catch (error) {
            console.error('获取设置失败:', error);
            return { autoExtract: false, soundNotification: true };
        }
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
            const result = await chrome.storage.sync.get(['feishuConfig']);
            this.feishuConfig = result.feishuConfig || {};
            
            // 填充表单字段
            if (this.feishuConfig.appId) {
                document.getElementById('feishuAppId').value = this.feishuConfig.appId;
            }
            if (this.feishuConfig.appSecret) {
                document.getElementById('feishuAppSecret').value = this.feishuConfig.appSecret;
            }
            if (this.feishuConfig.appToken) {
                document.getElementById('feishuAppToken').value = this.feishuConfig.appToken;
            }
            if (this.feishuConfig.tableId) {
                document.getElementById('feishuTableId').value = this.feishuConfig.tableId;
            }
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

        if (!appId || !appSecret || !appToken || !tableId) {
            this.showToast('请填写完整的飞书配置信息', 'warning');
            return;
        }

        this.feishuConfig = { appId, appSecret, appToken, tableId };

        try {
            await chrome.storage.sync.set({ feishuConfig: this.feishuConfig });
            this.showToast('飞书配置已保存', 'success');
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

        if (!appId || !appSecret || !appToken || !tableId) {
            this.showToast('请填写完整的飞书配置信息', 'warning');
            return;
        }

        const statusElement = document.getElementById('connectionStatus');
        statusElement.className = 'connection-status loading show';
        statusElement.innerHTML = '<span>🔄</span><span>正在测试连接...</span>';

        try {
            const result = await this.feishuAPI.testConnection(appId, appSecret, appToken, tableId);

            if (result.success) {
                statusElement.className = 'connection-status success show';
                statusElement.innerHTML = `<span>✅</span><span>${result.message}</span>`;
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
        
        uploadBtn.disabled = false;
        this.showToast('文件选择成功，点击上传数据开始处理', 'success');
    }

    /**
     * 上传数据到飞书
     */
    async uploadDataToFeishu() {
        if (this.isUploading) {
            this.showToast('正在上传中，请等待...', 'warning');
            return;
        }

        // 检查飞书配置
        if (!this.feishuConfig || !this.feishuConfig.appId) {
            this.showToast('请先配置并保存飞书信息', 'warning');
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
            
            if (parseResult.valid === 0) {
                throw new Error('Excel文件中没有有效数据');
            }

            // 2. 数据映射和验证
            this.showUploadProgress(30, '处理和验证数据...');
            const mappedRecords = [];
            const validationErrors = [];
            const validationWarnings = [];
            
            console.log('🔄 开始数据映射和验证...');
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

            // 3. 获取现有记录用于去重
            this.showUploadProgress(50, '检查重复记录...');
            const { appId, appSecret, appToken, tableId } = this.feishuConfig;
            const existingIds = await this.feishuAPI.getExistingRecords(appId, appSecret, appToken, tableId);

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
     * 显示帮助
     */
    showHelp() {
        this.showToast('帮助文档功能开发中...', 'info');
    }

    /**
     * 显示反馈
     */
    showFeedback() {
        this.showToast('反馈功能开发中...', 'info');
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
}

// 初始化侧边栏
document.addEventListener('DOMContentLoaded', () => {
    new XiaohongshuSidePanel();
});