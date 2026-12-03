# 2.2 Test Monitoring

## 2.2.1 Test Case Summary

_Table: Statement Coverage Analysis_

| Class | Method | No. of statements | No. of test case |
|---|---|---|---|
| AuthService | register | 4 if statements, 1 if-else statement | 5 |
| | login | 2 if statements | 3 |
| | resetPassword | 2 if statements | 3 |
| | forgotPassword | 2 if statements | 3 |
| SearchService | search | 1 if-else statement | 2 |
| AlertRulesService | create | 2 if statements | 3 |
| CartItemsService | addItem | 1 if statement | 2 |
| | compare | 5 if statements | 5 |
| PriceHistoriesService | findDailyByProductIdAndDateRange | 1 if-else statement | 2 |
| PricePredictionsService | findLatestByProductId | 2 if statements | 3 |
| StoresService | findNearby | 1 loop, 1 if statement | 2 |
| AidEligibilityService | findProductEligibility | 3 if statements | 4 |
| | findSupermarketEligibility | 2 if statements | 3 |
| | createProductEligibility | 3 if statements | 4 |
| | createSupermarketEligibility | 3 if statements | 4 |
| SaraRecommendationService | getRecommendations | 4 if statements | 4 |
| SpendingAnalyticsService | getMonthlySummary | 1 if-else statement | 2 |
| | getCategoryBreakdown | 1 if-else statement | 2 |
| | getStoreBreakdown | 1 if-else statement | 2 |
| RecommendationsService | getRecommendations | 2 if statements, 1 loop | 2 |
| IngestionController | triggerIngestion | 1 if statement | 2 |
| ImportsService | uploadPricecatcher | 1 if statement | 2 |
| HealthService | check | 1 if-else-if statement | 3 |

_Table: Decision Coverage Analysis_

| Class | Method | No. of decision point | No. of test case |
|---|---|---|---|
| AuthService | register | 5 | 6 |
| | login | 2 | 3 |
| | resetPassword | 2 | 3 |
| | forgotPassword | 2 | 3 |
| SearchService | search | 1 | 2 |
| AlertRulesService | create | 2 | 3 |
| CartItemsService | addItem | 1 | 2 |
| | compare | 5 | 5 |
| PriceHistoriesService | findDailyByProductIdAndDateRange | 1 | 2 |
| PricePredictionsService | findLatestByProductId | 2 | 3 |
| StoresService | findNearby | 2 | 2 |
| AidEligibilityService | findProductEligibility | 3 | 4 |
| | findSupermarketEligibility | 2 | 3 |
| | createProductEligibility | 3 | 4 |
| | createSupermarketEligibility | 3 | 4 |
| SaraRecommendationService | getRecommendations | 4 | 4 |
| SpendingAnalyticsService | getMonthlySummary | 1 | 2 |
| | getCategoryBreakdown | 1 | 2 |
| | getStoreBreakdown | 1 | 2 |
| RecommendationsService | getRecommendations | 3 | 2 |
| IngestionController | triggerIngestion | 1 | 2 |
| ImportsService | uploadPricecatcher | 1 | 2 |
| HealthService | check | 2 | 3 |

_Table: Path Coverage Analysis_

| Class | Method | No. of paths | No. of test case |
|---|---|---|---|
| AuthService | register | 6 | 6 |
| | login | 3 | 3 |
| | resetPassword | 3 | 3 |
| | forgotPassword | 3 | 3 |
| SearchService | search | 2 | 2 |
| AlertRulesService | create | 3 | 3 |
| CartItemsService | addItem | 2 | 2 |
| | compare | 10 | 10 |
| PriceHistoriesService | findDailyByProductIdAndDateRange | 2 | 2 |
| PricePredictionsService | findLatestByProductId | 3 | 3 |
| StoresService | findNearby | 3 | 3 |
| AidEligibilityService | findProductEligibility | 4 | 4 |
| | findSupermarketEligibility | 3 | 3 |
| | createProductEligibility | 4 | 4 |
| | createSupermarketEligibility | 4 | 4 |
| SaraRecommendationService | getRecommendations | 7 | 7 |
| SpendingAnalyticsService | getMonthlySummary | 2 | 2 |
| | getCategoryBreakdown | 2 | 2 |
| | getStoreBreakdown | 2 | 2 |
| RecommendationsService | getRecommendations | 3 | 3 |
| IngestionController | triggerIngestion | 2 | 2 |
| ImportsService | uploadPricecatcher | 2 | 2 |
| HealthService | check | 3 | 3 |
