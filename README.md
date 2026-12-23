# 瑞恩中醫診所｜醫師薪資簿

[開啟醫師薪資簿](https://roroo0902.github.io/physician-payroll-portal/book/)

醫師與管理者從同一入口登入。按「進入薪資簿」，再按「使用 Google 帳戶登入」。也可[直接開啟 Google 登入頁](https://roroo0902.github.io/physician-payroll-portal/book/signin/)。請選擇診所登記的本人 Gmail 或授權的診所帳號。首次登入時，Google 會請你同意分享基本資料與電子郵件。醫師只能查閱本人已發布的薪資。

同一個一般視窗可以保留多個 Google 帳號。即使登入按鈕上顯示上次用的帳號，按下後仍可從清單改選帳號。在薪資簿按「登出」會清除這一分頁的資料。要切換帳號，再按「重新登入」即可。

分享時請使用「複製網址」或「手機掃碼」。請勿分享驗證中的網頁網址。

iPhone 如在 App 內開啟，請點右下角指南針改用 Safari。也可使用 [LINE 專用連結](https://roroo0902.github.io/physician-payroll-portal/book/?openExternalBrowser=1)。從舊連結看見 Google 顯示「目前無法開啟這個檔案」時，請點選[登入協助](https://roroo0902.github.io/physician-payroll-portal/book/?openExternalBrowser=1#login-help)，按「使用新版登入」。

醫師已登記 Gmail 即可登入，無須另行申請啟動信。原登入方式保留在「登入說明與疑難排解」下方。

## [原有月結查詢](https://roroo0902.github.io/physician-payroll-portal/)

薪資主表擁有者使用 Google 帳號登入後，可選擇醫師與月份，查看試算或核定金額、診務人次、六類計薪明細及待核對項目。「開啟當月試算表」可直接前往相應分頁。月結建表、編輯及核定仍在 Google 試算表中操作。

GitHub Pages 從 main 分支根目錄發佈靜態前端。原有的月結查詢頁以唯讀權限查詢 Google Drive 與 Google Sheets。兩個入口沿用各自的資料來源與登入流程。

資料解析回歸測試可執行 `node --test tests/*.test.mjs`。
