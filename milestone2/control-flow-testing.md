# 2.1.1 Control Flow-Based Testing

Control flow testing models the control flow of a program and is classified as a method of structural white box testing (Hamilton, 2024). The testing team must be familiar with the software's structure, design, code and implementation in order to apply it effectively. By identifying execution paths and writing unit cases based on those paths, the technique allows test execution to be carried out using computer codes. Control flow diagrams are used to visualise the program's general flow, enabling examination of the different pathways and the test cases that arise from them. Testing covers every node and edge of the control flow graph, which ensures appropriate code coverage and helps satisfy the structured data requirements used for testing (Ammann and Offutt, 2016).

_Table: Methods to be tested using Control Flow-Based Testing_

| #   | Method                           | Method Description                                                                                                                    |
| --- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | register                         | The method is used to allow a new consumer to create an account by submitting name, email and password.                               |
| 2   | login                            | The method is used to allow users to authenticate their credentials and receive an access token.                                      |
| 3   | forgotPassword                   | The method is used to allow users to initiate a password reset by submitting their registered email.                                  |
| 4   | resetPassword                    | The method is used to allow users to set a new password using a valid reset token.                                                    |
| 5   | searchProducts                   | The method is used to allow users to search for grocery products by keyword, category and price range.                                |
| 6   | findDailyByProductIdAndDateRange | The method is used to allow users to retrieve daily aggregated price history for a product within a date range.                       |
| 7   | findLatestByProductId            | The method is used to allow users to retrieve the most recent price prediction for a selected product.                                |
| 8   | create (alert-rules)             | The method is used to allow users to create a price alert rule with a target price threshold for a product.                           |
| 9   | addItem                          | The method is used to allow users to add a selected product into their virtual shopping cart.                                         |
| 10  | compare                          | The method is used to allow users to compare the total cart cost across multiple retailers.                                           |
| 11  | findNearby                       | The method is used to allow users to retrieve supermarket store locations within a specified proximity radius.                        |
| 12  | findProductEligibility           | The method is used to allow users to retrieve all grocery products eligible under a government aid program.                           |
| 13  | findSupermarketEligibility       | The method is used to allow users to retrieve all supermarkets approved as financial aid partner stores.                              |
| 14  | getProductRecommendations        | The method is used to allow users to retrieve a budget-constrained product basket based on aid eligibility.                           |
| 15  | getMonthlySummary                | The method is used to allow users to retrieve a monthly summary of their grocery spending.                                            |
| 16  | getCategoryBreakdown             | The method is used to allow users to retrieve a breakdown of their spending grouped by product category.                              |
| 17  | getStoreBreakdown                | The method is used to allow users to retrieve a breakdown of their spending grouped by store.                                         |
| 18  | getRecommendations               | The method is used to allow users to receive personalized spending recommendations based on purchase history and market prices.       |
| 19  | triggerIngestion                 | The method is used to allow administrators to trigger a web scraping job to collect the latest product prices from retailer websites. |
| 20  | uploadPricecatcher               | The method is used to allow administrators to upload an OpenDOSM pricecatcher data file for batch price import.                       |
| 21  | createProductEligibility         | The method is used to allow administrators to mark a product as eligible under a government financial aid program.                    |
| 22  | createSupermarketEligibility     | The method is used to allow administrators to mark a supermarket as an approved financial aid partner store.                          |
| 23  | getHealth                        | The method is used to allow administrators to monitor the connectivity, uptime and health status of all system services.              |
