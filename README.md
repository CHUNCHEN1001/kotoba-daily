# 詞日 Kotoba Daily

Angular 20 單字卡，採用 esbuild 與 Angular JIT。個人學習紀錄存於 IndexedDB 的 kotoba-daily-v1，未上傳至伺服器。教材公開可讀，不要提交個人備份。第一次完整載入後再離線使用。更換瀏覽器、主畫面版本或裝置前，請由設定匯出備份，還原時會取代本機紀錄。

## 開發與測試

使用 Node.js 22 或 24，執行 npm ci、npm run build。以 python -m http.server 8080 -d dist 啟動，開啟 http://localhost:8080/ 。請使用 localhost 或 HTTPS 以啟用離線功能。

執行 npm test，在 Linux 使用隨附的 Chromium 套件，其他平台設定 CHROME 環境變數指定瀏覽器執行檔路徑。測試使用獨立暫存瀏覽器，建立十萬筆資料，輸出寫入耗時、索引查詢與頁面重新載入時間。測試資料不會進入部署版本。

## 使用

選擇日文或英文與程度，預設各 20 個新字。優先顯示所選等級到期卡片，翻面後以四級評分交給 ts-fsrs 排程。隨機測驗每輪十題。單字庫可搜尋、收藏、練習錯題及檢視熟練度。收藏不會自動列入已學。設定中可匯出或還原進度。詳細作答保留九十天，每日統計與個別卡片狀態持續保留。請在同一時間以一個分頁學習。

## 資料

public/words.json 欄位依序為穩定 ID、原文、讀音或音標、繁中釋義、級別集合、日文的英文提示。英文同形詞合併，共用學習進度。教材來源、改編及授權請見 public/sources.html、public/NOTICE.md、public/ECDICT.txt。N5 已逐項調整中文，其他詞義多由字典自動配對，仍有錯譯可能。分級僅供參考。

## 發布

已建置版本位於 docs。使用 GitHub Pages 的 Deploy from a branch，指定 main 的 /docs。修改教材或程式後重新執行 npm run build，再將 dist 內容完整複製到 docs，連同來源一起提交。每次重新建置會更新快取版本，更新後請關閉其他分頁再重開。

## 測試結果

2026-12-28，Linux 開發環境 Chromium 138.0.7204.0，Playwright 無頭模式。390 × 844 與 1280 × 880 視窗。測試包含收藏、翻面與評分、離線重載、語言切換、隨機測驗、搜尋及備份還原。全部通過。最終測試用實際及模擬 ID，IndexedDB 的 progress 物件儲存區實際計數 100,000 筆。

| 測試 | 時間 |
|---|---:|
| 一次大量寫入模擬紀錄 | 26.67 秒 |
| due 索引取得 50 筆，中位數（50 次） | 0.70 毫秒 |
| 同上，第 95 百分位 | 21.40 毫秒 |
| 有快取的頁面重載至卡片可見（單次） | 1.134 秒 |

索引測試單獨衡量 IndexedDB，不等於整頁渲染時間。啟動時以每批千筆讀取，保留有對應教材的狀態，日常切換與複習在記憶體篩選目前級別。十萬筆為壓力測試，實際教材共 16,836 筆。未在實體 iPhone 測量，瀏覽器與裝置效能可能不同。

## Windows 一次性發布工具

電腦需已裝 Git 與 GitHub CLI。將專案壓縮檔解壓到新目錄，確認帳號正確、目標儲存庫尚未建立後，可在 PowerShell 執行 ./deploy.ps1。腳本會建立公開的 CHUNCHEN1001/kotoba-daily 並設定 Pages，未在遠端驗證。已有儲存庫時請勿執行。

## 語音與音調

在設定選擇日文、美式英文或英式英文的裝置語音。預設優先本機，手動選擇的線上語音在離線時會嘗試改用本機。試聽一次，自動朗讀預設關閉。設定存於原有 IndexedDB，舊備份缺少語音欄位時自動套用預設。node voice-test.mjs 使用模擬 Web Speech API 測試，需先 npm run build。

日文音調由 Uros O. 的 [Kanjium](https://github.com/mifunetoshiro/kanjium) 提供，依 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 分享改編的音調資料。使用 python pitch.py accents.txt 讀取 data/source_files/raw/accents.txt，正規化字形及假名後按詞形和讀音配對，保留多個音調型。共配對 6,574 / 7,808 筆。圖表顯示字典音調，未控制合成語音的逐拍音高。
