# 2.2.3 Test Result for API Testing

All ValueTrack API endpoints were executed through the Postman Collection Runner against the local development environment. The collection covers 33 requests across authentication, product search, price history, price prediction, alert rules, cart comparison, store lookup, spending analytics, financial aid eligibility, administrative job control and system health. A total of 141 test assertions were executed in a single iteration and all of them passed with no failures or skipped tests, with an average response time of 107 ms.

The following snapshots show the test result for each API endpoint executed in Postman.

_Figure 1: Test Result for each API endpoint executed in Postman Snapshot (1)_

(Insert screenshot of `postman-snapshot-1.html` — Authentication endpoints: Register, Sign In, Refresh Token, Get Profile, Forgot Password, Reset Password)

_Figure 2: Test Result for each API endpoint executed in Postman Snapshot (2)_

(Insert screenshot of `postman-snapshot-2.html` — Search Products, Daily Price History, Latest Price Prediction, Create Alert Rule, List Alert Rules, List Alert Events)

_Figure 3: Test Result for each API endpoint executed in Postman Snapshot (3)_

(Insert screenshot of `postman-snapshot-3.html` — Get or Create Cart, Add Cart Item, Update Cart Item, Remove Cart Item, Compare Cart, Check Availability, List Stores)

_Figure 4: Test Result for each API endpoint executed in Postman Snapshot (4)_

(Insert screenshot of `postman-snapshot-4.html` — Record Spending, Monthly Spending Summary, Spending by Category, Spending by Store, Spending Recommendations)

_Figure 5: Test Result for each API endpoint executed in Postman Snapshot (5)_

(Insert screenshot of `postman-snapshot-5.html` — Aid Eligible Products, Aid Partner Supermarkets, Aid Product Recommendations, Create Product Eligibility, Create Supermarket Eligibility, Trigger Ingestion, Upload Pricecatcher File, List Jobs, Health Check)
