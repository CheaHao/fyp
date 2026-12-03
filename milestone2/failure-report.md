# 5 FAILURE REPORT, ANALYSIS & CORRECTIVE ACTIONS

_Table: Failure Report for TC-U007-02_

| Test Case ID | TC-U007-02 |
|---|---|
| **Test Case** | Verify that the price history chart includes the current day's prices |
| **Expected Result** | • The chart's last data point is the current day.<br>• Prices recorded today appear in the daily price history chart. |
| **Actual Result** | • The current day's prices were missing from the chart even though new prices were recorded today. |
| **Initial Test Result** | Fail [Round 1 of Testing] |
| **Final Test Result** | Pass |
| **Analysis of Failure** | |
| The daily price history query filtered records with observed_at <= endDate, where endDate was a bare date that defaults to midnight (00:00). Any price observed after midnight on the end day was excluded, so the current day never appeared in the chart. | |
| **Corrective Action** | |
| The date-boundary comparison was updated so the end date covers the full day. The chart now includes every price recorded up to the end of the selected range, including the current day. | |

_Table: Failure Report for TC-U008-01_

| Test Case ID | TC-U008-01 |
|---|---|
| **Test Case** | Verify that a price prediction is displayed for a product with sufficient price history |
| **Expected Result** | • Predicted price trend displayed with the confidence interval (lower and upper bounds). |
| **Actual Result** | • No prediction was displayed.<br>• The forecast service failed with "AttributeError: 'Prophet' object has no attribute 'stan_backend'" and no prediction records were written. |
| **Initial Test Result** | Fail [Round 1 of Testing] |
| **Final Test Result** | Pass |
| **Analysis of Failure** | |
| The forecast service pinned prophet 1.1.x, which is incompatible with cmdstanpy version 1.2 and above. When a forecast job ran, Prophet crashed during model initialization, so the prediction job failed silently and the product page had no prediction to display. | |
| **Corrective Action** | |
| The prophet dependency was upgraded to 1.2.1 with cmdstanpy pinned to a compatible version range. Forecast jobs now complete successfully and the prediction is displayed with its confidence interval. | |

_Table: Failure Report for TC-U009-01_

| Test Case ID | TC-U009-01 |
|---|---|
| **Test Case** | Verify that triggering the ingestion job updates product prices after completion |
| **Expected Result** | • Job queued with a job ID.<br>• Product prices updated in the database after the job completes. |
| **Actual Result** | • The job was queued but remained in "pending" status indefinitely.<br>• Product prices were never updated. |
| **Initial Test Result** | Fail [Round 1 of Testing] |
| **Final Test Result** | Pass |
| **Analysis of Failure** | |
| The worker container was repeatedly killed by the out-of-memory killer. The Node.js heap limit was configured higher than the container's memory limit, and all retailer scraping adapters ran in parallel, so memory usage spiked above the container limit during scraping and the worker died before completing any job, leaving jobs stuck in pending status. | |
| **Corrective Action** | |
| The worker heap limit was reduced below the container memory limit and the scraping adapters were changed to run with bounded parallelism instead of all at once. The worker now completes ingestion jobs reliably and product prices update after each run. | |
