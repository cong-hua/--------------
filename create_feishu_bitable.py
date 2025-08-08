import requests
import json
import os

def get_access_token():
    """获取飞书访问令牌"""
    app_id = "cli_a8f740f3986fd013"
    app_secret = "sS3cLyaHZivPfjBAOSf8belscClgaxBI"
    
    url = "https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal"
    headers = {"Content-Type": "application/json; charset=utf-8"}
    data = {
        "app_id": app_id,
        "app_secret": app_secret
    }
    
    response = requests.post(url, headers=headers, json=data)
    result = response.json()
    
    if result.get("code") == 0:
        return result.get("tenant_access_token")
    else:
        print(f"获取访问令牌失败: {result}")
        return None

def create_bitable():
    """创建飞书多维表格"""
    access_token = get_access_token()
    if not access_token:
        return
    
    url = "https://open.feishu.cn/open-apis/bitable/v1/apps"
    headers = {
        "Authorization": f"Bearer {access_token}",
        "Content-Type": "application/json; charset=utf-8"
    }
    
    # 创建多维表格的数据
    data = {
        "name": "小红书商品数据监控",
        "folder_token": "",  # 可选，指定文件夹
    }
    
    response = requests.post(url, headers=headers, json=data)
    result = response.json()
    
    if result.get("code") == 0:
        app_token = result["data"]["app"]["app_token"]
        app_url = result["data"]["app"]["url"]
        
        print(f"成功创建多维表格！")
        print(f"表格名称: 小红书商品数据监控")
        print(f"App Token: {app_token}")
        print(f"访问链接: {app_url}")
        
        # 创建表格字段
        create_table_fields(access_token, app_token)
        
        return {
            "app_token": app_token,
            "app_url": app_url
        }
    else:
        print(f"创建多维表格失败: {result}")
        return None

def create_table_fields(access_token, app_token):
    """为多维表格创建字段"""
    
    # 首先获取默认表格ID
    url = f"https://open.feishu.cn/open-apis/bitable/v1/apps/{app_token}/tables"
    headers = {
        "Authorization": f"Bearer {access_token}",
        "Content-Type": "application/json; charset=utf-8"
    }
    
    response = requests.get(url, headers=headers)
    result = response.json()
    
    if result.get("code") != 0:
        print(f"获取表格列表失败: {result}")
        return
    
    table_id = result["data"]["items"][0]["table_id"]
    print(f"默认表格ID: {table_id}")
    
    # 定义字段结构
    fields = [
        {"field_name": "商品名称", "type": 1},  # 单行文本
        {"field_name": "商品链接", "type": 1},  # 单行文本 (改为文本格式)
        {"field_name": "商品ID", "type": 1},    # 单行文本
        {"field_name": "商品价格", "type": 2},   # 数字
        {"field_name": "商品销量", "type": 2},   # 数字
        {"field_name": "店铺销量", "type": 2},   # 数字
        {"field_name": "采集时间", "type": 5},   # 日期时间
        {"field_name": "店铺名称", "type": 1},   # 单行文本
        {"field_name": "好评人数", "type": 1},   # 单行文本
        {"field_name": "加购件数", "type": 1},   # 单行文本
        {"field_name": "近3个月销量", "type": 1}, # 单行文本
        {"field_name": "店铺粉丝数", "type": 1},  # 单行文本
        {"field_name": "备注", "type": 1},      # 单行文本
    ]
    
    # 创建字段
    for field in fields:
        field_url = f"https://open.feishu.cn/open-apis/bitable/v1/apps/{app_token}/tables/{table_id}/fields"
        field_data = {
            "field_name": field["field_name"],
            "type": field["type"]
        }
        
        response = requests.post(field_url, headers=headers, json=field_data)
        result = response.json()
        
        if result.get("code") == 0:
            print(f"成功创建字段: {field['field_name']}")
        else:
            print(f"创建字段失败 {field['field_name']}: {result}")

if __name__ == "__main__":
    print("正在创建飞书多维表格...")
    create_bitable()