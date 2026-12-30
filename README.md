# 特殊器材借用系統

**Equipment Loan System**

麥克風、攝影機、投影機這類外借器材，借用人在線上選日期、選器材、印申請單，承辦人依編號點交和點收。用 **Google 試算表 + Google Apps Script** 做成，不用買主機，也不用付費。

- **系統介紹**：<https://lag-master.github.io/Equipment-Loan-System/>
- **結構與功能**：<https://lag-master.github.io/Equipment-Loan-System/structure.html>
  42 項功能怎麼用、資料存在哪裡、帳號權限怎麼分，每一項都有畫面。
- **安裝教學**：<https://lag-master.github.io/Equipment-Loan-System/install.html>
  從一份空白試算表開始，每一步都有畫面。

![申請頁：選好日期就看得到還能借幾台](img/share.jpg)

## 它做什麼

| 誰 | 做什麼 |
|---|---|
| **借用人** | 選好日期就看得到還能借幾台，線上填資料，印出申請單給老師或單位簽章。不用登入。 |
| **承辦人、工讀生** | 收到紙本後依編號點交，歸還時逐項核對配件。逾期、未提領會標出來。 |
| **管理員** | 管理器材、盤點、看統計報表，設定學期和不開放借用的日子。 |
| **最高管理員** | 包含管理員的功能，另外發布公告，調整辦法、紙本申請單、申請單位和外觀，管理後台帳號和各角色的權限。 |

## 它怎麼運作

```mermaid
flowchart LR
  A["申請頁<br/>public.html"] -- 送出申請 --> B["伺服器程式<br/>code.gs"]
  B -- 先保留器材 --> C["待處理申請"]
  C -- 收到紙本簽章 --> D["後台<br/>admin.html"]
  D -- 取件、歸還 --> B
  B -- 寫入紀錄 --> E["Google 試算表"]
```

## 從零安裝（文字版）

想對照畫面一步一步做，請看[安裝教學](https://lag-master.github.io/Equipment-Loan-System/install.html)。

1. 打開 <https://sheets.new>，把試算表改名為「特殊器材借用系統」。
2. 「擴充功能 → Apps Script」，把 [`install/code.gs`](install/code.gs) 全部內容貼到「程式碼.gs」。
3. 按「＋ → 指令碼」新增 `器材資料`，貼上 [`install/seed.gs`](install/seed.gs)。裡面是範例器材，和帳號頭像用的插圖。
4. 按「＋ → HTML」新增 `common`、`public`、`admin` 三個檔案，分別貼上 [`common.html`](install/common.html)、[`public.html`](install/public.html)、[`admin.html`](install/admin.html)。檔名不要打 .html。儲存。
5. 回試算表重新整理，按「器材借用系統 → 1. 初始化」，依畫面同意權限，再設定第一個後台帳號。輸入框要用滑鼠按「確定」，按 Enter 沒有反應。
6. 回 Apps Script，「部署 → 新增部署作業 → 網頁應用程式」，執行身分選「我」，誰可以存取選「所有人」。
7. 把得到的網址（/exec 結尾）貼到「設定」工作表的「網頁網址」。這就是申請頁。
8. 打開「網址 + `?view=admin`」登入後台，在「外觀設定」、「紙本申請單」、「學期設定」、「申請單位」和「器材管理」改成自己的內容。

借用人會填校內分機的話，`common.html` 裡的 `EXT_PRE`（總機前段）也要改成自己單位的。

## 更新程式

1. 用新版內容蓋掉要更新的檔案，儲存。
2. 「部署 → **管理部署作業**」→ 鉛筆圖示 → 版本選「**建立新版本**」→「部署」。

> 不要用「新增部署作業」更新，那樣會產生新網址，公布出去的網址還是舊版。

改過 `EXT_PRE` 的話，貼上新版後要再改一次。

## 費用與安全

- 只使用 Google 免費功能。
- 系統不會寄 Email 或簡訊，新申請要打開後台看。
- 試算表裡有借用人的姓名和電話，不要分享出去。
- 後台要帳號密碼，連錯 5 次暫停登入 15 分鐘。試算表裡只存加鹽雜湊後的結果，看不到密碼原文。
- 同一支電話每小時最多送出 5 次申請。

## 檔案

| 檔案 | 內容 |
|---|---|
| `install/` | **安裝用**的五個程式檔 |
| `index.html`、`structure.html`、`install.html` | 系統介紹、結構與功能、安裝教學三個頁面 |
| `img/`、`guide/` | 頁面用的圖片 |

畫面裡的單位、人名、電話和器材都是虛構的，器材圖是自己畫的插圖。