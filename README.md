# 瑞恩中醫診所｜醫師薪資簿

[開啟醫師薪資簿](https://roroo0902.github.io/physician-payroll-portal/)

薪資主表擁有者使用 Google 帳號登入後，可選擇醫師與月份，查看試算或核定金額、診務人次、六類計薪明細及待核對項目。「開啟當月試算表」可直接前往相應分頁。月結建表、編輯及核定仍在 Google 試算表中操作。

GitHub Pages 從 main 分支根目錄發佈靜態前端。登入後，頁面以唯讀權限查詢 Google Drive 與 Google Sheets。個人薪資與帳號資料只在登入期間的頁面記憶體中處理。

資料解析回歸測試可執行 `node --test tests/*.test.mjs`。
