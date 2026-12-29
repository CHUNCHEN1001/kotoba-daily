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

日文固定播放まお（ノーマル）合成的單字 MP3，保持單字 ID 對應，第一種音型為示範。語速、慢速、重複次數及自動朗讀同時作用於日文與英文。英文沿用裝置語音，可選美式或英式。日文無法取檔時會提示下載，不會換成裝置的另一種聲音。

首次連線需等網站快取完成。在「設定 → 日文離線發音」分級下載，顯示「已下載」後可斷網。手機鎖屏或中斷時可能需要按續傳。每一小包以 SHA-256 驗證，已下載的檔案存於獨立的 Cache Storage。更新網頁不會移除內容相同的音檔。移除級別不影響 IndexedDB，學習備份也不包含音檔。瀏覽器仍可能清除網站儲存資料，請定期匯出備份。

### 資料及建置

- pitch.json 的主鍵為教材 ID。保留原有 Kanjium 音型順序，pitch-sources.json 記錄補充來源。K 為 Kanjium 同形假名、片假名或對應詞形，U 為 UniDic-lite 1.0.8，J 為 pyopenjtalk-plus 0.4.1.post11 分析，P 為讀音或多詞片語的低信心推定。推定不等於詞典核定。音調資料改編自 Uros O. 的 [Kanjium](https://github.com/mifunetoshiro/kanjium)，依 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 分享。詳見 public/sources.html。
- 日文合成使用 AivisSpeech まお 1.2.0（ACML 1.0）與 Style-Bert-VITS2、日文 DeBERTa、ONNX Runtime。沿用試聽的 27 筆原始 WAV，其餘依假名及首選音型批次推論。以 Julius segmentation-kit 強制對齊，Praat PSOLA 以原聲的基頻中位數為中心修正，目標高低相距 4.6 半音，每拍下降 0.15 半音，保留部分拍內變化。屬非官方合成示範。
- 量測解碼後的 24 kHz MP3。每 5 ms 取樣，使用母音或撥音中央 70% 的有聲基頻中位數。升降至少 1 半音，同高低相差至多 2 半音。單拍、促音、有效點不足 3 個、90–600 Hz 與 120–720 Hz 分析判定不同或相差逾 0.45 八度者待核。此篩檢無法單獨辨識平板與尾高，也不驗證詞義及音素正確性。
- public/ja 每個檔案為同級別數段獨立 MP3 的串接，audio-index.json 記錄級別、檔長、雜湊及單字片段的檔案索引、起點、長度、量測狀態（p 符合、u 待核、d 偏差）。這些檔案已預先產生，網頁建置不需下載模型。更改讀音或主音型時應同步重製相應音檔與索引。
- 執行 node verify-audio.mjs 檢查所有檔案、位置、級別、拍數與雜湊。執行 npm run build、node voice-test.mjs、node offline-test.mjs、npm test 測試播放、損壞檔案處理、暫停續傳、離線重開、英文語音與舊設定相容性。

更新詞典時，python pitch.py accents.txt 只產生 pitch-candidates.json 供比對，避免覆蓋補入音型與既有發音的對應。
