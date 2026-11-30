# 京都冬楓五日手帖（2026/12/03 – 12/07）

專為手機與電腦設計的多頁式純靜態旅遊行程網站，可直接發佈至 **GitHub Pages**，免建置步驟、也支援本機雙擊 `index.html` 離線開啟。

## 頁面結構

- `index.html` — 五日行程總覽、已預約項目卡片、12 月初京都季節攻略、可自動記憶的行前清單
- `day1.html` — Day 1（12/03 週四）林口出發 → 桃園機場 CI156 → 關西機場 → 勝尾寺 → 京都飯店
- `day2.html` — Day 2（12/04 週五）嵐山（嵯峨野小火車・保津川遊船・天龍寺・竹林小徑・常寂光寺）
- `day3.html` — Day 3（12/05 週六）錦市場 → Tekuteku 四条烏丸和服（12:30）→ 南禪寺・永觀堂・哲學之道・銀閣寺
- `day4.html` — Day 4（12/06 週日）叡山電鐵展望列車 KIRARA → 貴船神社 → 午後彈性（下鴨神社／鴨川／採買）
- `day5.html` — Day 5（12/07 週一）京都車站伴手禮 → JR HARUKA → 關西機場 CI153 → 桃園機場
- `bookings.html` — 航班、機場接送、和服租借憑證集中頁＋現場出示用日文對話小卡（支援一鍵複製與列印）

## 如何快速修改行程或補上飯店資訊

所有行程文字、時間、景點介紹、餐廳推薦與預約資訊都集中在單一檔案：

- `js/data.js`

日後調整時間、補上京都飯店名稱或新增餐廳時，只需編輯 `js/data.js` 即可同步更新所有頁面。

## 隱私保護說明

`js/data.js` 內的林口詳細門牌、聯絡電話與 Email 均已遮罩處理，僅保留時間、車型、航班、訂單編號與和服店鋪資訊，可直接安全發佈至 Public GitHub Pages。

## 發佈到 GitHub Pages 步驟

```bash
cd /usr/local/google/home/huangyichao/travel_kyoto
git init
git add .
git commit -m "Initial Kyoto 2026 5-day travel guide"
git branch -M main
git remote add origin https://github.com/<你的帳號>/<repo名稱>.git
git push -u origin main
```

接著在 GitHub Repository 的 **Settings → Pages → Build and deployment**：
- Source 選擇 **Deploy from a branch**
- Branch 選擇 **`main`**、資料夾選擇 **`/ (root)`** → 按 **Save**
- 約 1–2 分鐘後即可透過 `https://<你的帳號>.github.io/<repo名稱>/` 在手機上查看！
