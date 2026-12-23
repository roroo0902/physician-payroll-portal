# 瑞恩中醫診所｜醫師薪資簿

[開啟醫師薪資簿](https://roroo0902.github.io/physician-payroll-portal/book/)

醫師與管理者從同一入口登入。請按「進入薪資簿」，先選本人要使用的 Google 帳號，再選「使用個人 Gmail 登入」或「診所帳號登入」。個人 Gmail 需先在診所登記。醫師只能查閱本人已發布的薪資。登入、核對身分、薪資查詢及寄信均由 Google 端處理。

分享時請使用「複製網址」或「手機掃碼」。請勿分享驗證中的網頁網址。

iPhone 如在 App 內開啟，請點右下角指南針改用 Safari。也可使用 [LINE 專用連結](https://roroo0902.github.io/physician-payroll-portal/book/?openExternalBrowser=1)。如 Google 顯示「目前無法開啟這個檔案」，請返回薪資簿或點選[登入協助](https://roroo0902.github.io/physician-payroll-portal/book/?openExternalBrowser=1#login-help)，按「複製正確的登入網址」。在 Safari 私密瀏覽、Firefox 隱私視窗或 Edge InPrivate 視窗貼上網址，只登入這次要使用的帳號。

## [原有月結查詢](https://roroo0902.github.io/physician-payroll-portal/)

薪資主表擁有者使用 Google 帳號登入後，可選擇醫師與月份，查看試算或核定金額、診務人次、六類計薪明細及待核對項目。「開啟當月試算表」可直接前往相應分頁。月結建表、編輯及核定仍在 Google 試算表中操作。

GitHub Pages 從 main 分支根目錄發佈靜態前端。原有的月結查詢頁以唯讀權限查詢 Google Drive 與 Google Sheets。兩個入口沿用各自的資料來源與登入流程。

資料解析回歸測試可執行 `node --test tests/*.test.mjs`。
