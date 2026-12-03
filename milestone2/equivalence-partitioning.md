# 3.1 Test Design Techniques

## 3.1.1 Equivalence Partitioning

### A. Test Condition and Test Coverage for Equivalence Partitioning

(1) User Registration

_Table: Equivalence Partitioning of Password Length_

| Test Condition ID | Test Condition | Test Coverage ID | Test Coverage | Example of Test Data |
|---|---|---|---|---|
| TCON-01-001 | 0 characters <= Password < 8 characters | TCOV-01-001 | 0 characters <= Password < 8 characters (Invalid) | Pass1 |
| TCON-01-002 | Password >= 8 characters | TCOV-01-002 | Password >= 8 characters (Valid) | Password123 |

(2) Product Search

_Table: Equivalence Partitioning of Search Keyword Length_

| Test Condition ID | Test Condition | Test Coverage ID | Test Coverage | Example of Test Data |
|---|---|---|---|---|
| TCON-02-001 | Keyword = 0 characters | TCOV-02-001 | Keyword = 0 characters (Invalid) | "" (empty string) |
| TCON-02-002 | Keyword >= 1 character | TCOV-02-002 | Keyword >= 1 character (Valid) | milk |

_Table: Equivalence Partitioning of Minimum Price Filter_

| Test Condition ID | Test Condition | Test Coverage ID | Test Coverage | Example of Test Data |
|---|---|---|---|---|
| TCON-02-003 | Minimum price < 0 | TCOV-02-003 | Minimum price < 0 (Invalid) | -5 |
| TCON-02-004 | Minimum price >= 0 | TCOV-02-004 | Minimum price >= 0 (Valid) | 10 |

(3) Price Alert Creation

_Table: Equivalence Partitioning of Target Price_

| Test Condition ID | Test Condition | Test Coverage ID | Test Coverage | Example of Test Data |
|---|---|---|---|---|
| TCON-03-001 | Target price < 0 | TCOV-03-001 | Target price < 0 (Invalid) | -1.50 |
| TCON-03-002 | Target price >= 0 | TCOV-03-002 | Target price >= 0 (Valid) | 12.90 |

_Table: Equivalence Partitioning of Alert Cooldown Minutes_

| Test Condition ID | Test Condition | Test Coverage ID | Test Coverage | Example of Test Data |
|---|---|---|---|---|
| TCON-03-003 | Cooldown < 1 minute | TCOV-03-003 | Cooldown < 1 minute (Invalid) | 0 |
| TCON-03-004 | 1 <= Cooldown <= 43200 minutes | TCOV-03-004 | 1 <= Cooldown <= 43200 minutes (Valid) | 1440 |
| TCON-03-005 | Cooldown > 43200 minutes | TCOV-03-005 | Cooldown > 43200 minutes (Invalid) | 50000 |

(4) Cart Item Addition

_Table: Equivalence Partitioning of Item Quantity_

| Test Condition ID | Test Condition | Test Coverage ID | Test Coverage | Example of Test Data |
|---|---|---|---|---|
| TCON-04-001 | Quantity < 1 | TCOV-04-001 | Quantity < 1 (Invalid) | 0 |
| TCON-04-002 | Quantity >= 1 | TCOV-04-002 | Quantity >= 1 (Valid) | 3 |

(5) SARA Basket Recommendation

_Table: Equivalence Partitioning of Budget_

| Test Condition ID | Test Condition | Test Coverage ID | Test Coverage | Example of Test Data |
|---|---|---|---|---|
| TCON-05-001 | Budget < RM1 | TCOV-05-001 | Budget < RM1 (Invalid) | 0 |
| TCON-05-002 | Budget >= RM1 | TCOV-05-002 | Budget >= RM1 (Valid) | 100 |

(6) Spending Transaction Recording

_Table: Equivalence Partitioning of Total Amount_

| Test Condition ID | Test Condition | Test Coverage ID | Test Coverage | Example of Test Data |
|---|---|---|---|---|
| TCON-06-001 | Total amount < 0 | TCOV-06-001 | Total amount < 0 (Invalid) | -20.00 |
| TCON-06-002 | Total amount >= 0 | TCOV-06-002 | Total amount >= 0 (Valid) | 56.80 |

---

### B. Test Identification for Equivalence Partitioning

_Table: Test Identification for Equivalence Partitioning_

| Test Cases ID | Test Condition | Test Coverage | Example of Test Data |
|---|---|---|---|
| TC-01-001 | Verify password length (within 0 to 7 characters) | TCOV-01-001 | Pass1 |
| TC-01-002 | Verify password length (more than 7 characters) | TCOV-01-002 | Password123 |
| TC-02-001 | Verify search keyword length (empty keyword) | TCOV-02-001 | "" (empty string) |
| TC-02-002 | Verify search keyword length (at least 1 character) | TCOV-02-002 | milk |
| TC-02-003 | Verify minimum price filter (less than 0) | TCOV-02-003 | -5 |
| TC-02-004 | Verify minimum price filter (0 or more) | TCOV-02-004 | 10 |
| TC-03-001 | Verify alert target price (less than 0) | TCOV-03-001 | -1.50 |
| TC-03-002 | Verify alert target price (0 or more) | TCOV-03-002 | 12.90 |
| TC-03-003 | Verify alert cooldown minutes (less than 1) | TCOV-03-003 | 0 |
| TC-03-004 | Verify alert cooldown minutes (within 1 to 43200) | TCOV-03-004 | 1440 |
| TC-03-005 | Verify alert cooldown minutes (more than 43200) | TCOV-03-005 | 50000 |
| TC-04-001 | Verify cart item quantity (less than 1) | TCOV-04-001 | 0 |
| TC-04-002 | Verify cart item quantity (1 or more) | TCOV-04-002 | 3 |
| TC-05-001 | Verify recommendation budget (less than RM1) | TCOV-05-001 | 0 |
| TC-05-002 | Verify recommendation budget (RM1 or more) | TCOV-05-002 | 100 |
| TC-06-001 | Verify spending total amount (less than 0) | TCOV-06-001 | -20.00 |
| TC-06-002 | Verify spending total amount (0 or more) | TCOV-06-002 | 56.80 |

---

### C. Test Cases for Equivalence Partitioning

_Table: Test Case for Verify Password Length (within 0 to 7 characters)_

| Test Case ID | TC-01-001 | | |
|---|---|---|---|
| **Related Feature ID** | F001 – User Registration | | |
| **Description** | Verify password length (within 0 to 7 characters) | | |
| **Covered Test Coverage Items** | TCOV-01-001 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Password: "Pass1" | The system should display an error message "Password must be at least 8 characters". The registration process should not proceed. | The system displays the error message "Password must be at least 8 characters". The user is prevented from registering. | The system allows the user to register with the password "Pass1" without displaying any error message. |

_Table: Test Case for Verify Password Length (more than 7 characters)_

| Test Case ID | TC-01-002 | | |
|---|---|---|---|
| **Related Feature ID** | F001 – User Registration | | |
| **Description** | Verify password length (more than 7 characters) | | |
| **Covered Test Coverage Items** | TCOV-01-002 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Password: "Password123" | The system should accept the password and create the user account. Access token and refresh token should be returned. | The system creates the account and returns the access token and refresh token. | The system rejects the valid password "Password123" or displays an error message. |

_Table: Test Case for Verify Search Keyword Length (empty keyword)_

| Test Case ID | TC-02-001 | | |
|---|---|---|---|
| **Related Feature ID** | F002 – Product Search | | |
| **Description** | Verify search keyword length (empty keyword) | | |
| **Covered Test Coverage Items** | TCOV-02-001 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Keyword: "" (empty string) | The system should display an error message "q must be longer than or equal to 1 characters". No search is performed. | The system returns a 400 Bad Request response with the validation error message and does not perform the search. | The system performs the search with an empty keyword and returns results. |

_Table: Test Case for Verify Search Keyword Length (at least 1 character)_

| Test Case ID | TC-02-002 | | |
|---|---|---|---|
| **Related Feature ID** | F002 – Product Search | | |
| **Description** | Verify search keyword length (at least 1 character) | | |
| **Covered Test Coverage Items** | TCOV-02-002 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Keyword: "milk" | The system should perform the search and return a paginated list of products matching the keyword. | The system returns a 200 OK response with products matching the keyword "milk". | The system rejects the valid keyword or returns an error message. |

_Table: Test Case for Verify Minimum Price Filter (less than 0)_

| Test Case ID | TC-02-003 | | |
|---|---|---|---|
| **Related Feature ID** | F002 – Product Search | | |
| **Description** | Verify minimum price filter (less than 0) | | |
| **Covered Test Coverage Items** | TCOV-02-003 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Minimum price: -5 | The system should display an error message "minPrice must not be less than 0". No search is performed. | The system returns a 400 Bad Request response with the validation error message. | The system performs the search with a negative minimum price filter. |

_Table: Test Case for Verify Minimum Price Filter (0 or more)_

| Test Case ID | TC-02-004 | | |
|---|---|---|---|
| **Related Feature ID** | F002 – Product Search | | |
| **Description** | Verify minimum price filter (0 or more) | | |
| **Covered Test Coverage Items** | TCOV-02-004 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Minimum price: 10 | The system should perform the search and return only products priced at RM10 or above. | The system returns a 200 OK response and every result has a price of RM10 or more. | The system rejects the valid filter value or returns products priced below RM10. |

_Table: Test Case for Verify Alert Target Price (less than 0)_

| Test Case ID | TC-03-001 | | |
|---|---|---|---|
| **Related Feature ID** | F003 – Price Alert Creation | | |
| **Description** | Verify alert target price (less than 0) | | |
| **Covered Test Coverage Items** | TCOV-03-001 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Target price: -1.50 | The system should display an error message "targetPrice must not be less than 0". The alert rule should not be created. | The system returns a 400 Bad Request response and no alert rule is saved. | The system creates an alert rule with a negative target price. |

_Table: Test Case for Verify Alert Target Price (0 or more)_

| Test Case ID | TC-03-002 | | |
|---|---|---|---|
| **Related Feature ID** | F003 – Price Alert Creation | | |
| **Description** | Verify alert target price (0 or more) | | |
| **Covered Test Coverage Items** | TCOV-03-002 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Target price: 12.90 | The system should create the alert rule with the target price RM12.90 and set it to active. | The system returns a 201 Created response with the saved rule containing the target price RM12.90. | The system rejects the valid target price or saves a different value. |

_Table: Test Case for Verify Alert Cooldown Minutes (less than 1)_

| Test Case ID | TC-03-003 | | |
|---|---|---|---|
| **Related Feature ID** | F003 – Price Alert Creation | | |
| **Description** | Verify alert cooldown minutes (less than 1) | | |
| **Covered Test Coverage Items** | TCOV-03-003 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Cooldown minutes: 0 | The system should display an error message "cooldownMinutes must not be less than 1". The alert rule should not be created. | The system returns a 400 Bad Request response and no alert rule is saved. | The system creates an alert rule with a cooldown of 0 minutes. |

_Table: Test Case for Verify Alert Cooldown Minutes (within 1 to 43200)_

| Test Case ID | TC-03-004 | | |
|---|---|---|---|
| **Related Feature ID** | F003 – Price Alert Creation | | |
| **Description** | Verify alert cooldown minutes (within 1 to 43200) | | |
| **Covered Test Coverage Items** | TCOV-03-004 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Cooldown minutes: 1440 | The system should create the alert rule with a cooldown of 1440 minutes (1 day). | The system returns a 201 Created response with the saved rule containing the cooldown of 1440 minutes. | The system rejects the valid cooldown value or saves a different value. |

_Table: Test Case for Verify Alert Cooldown Minutes (more than 43200)_

| Test Case ID | TC-03-005 | | |
|---|---|---|---|
| **Related Feature ID** | F003 – Price Alert Creation | | |
| **Description** | Verify alert cooldown minutes (more than 43200) | | |
| **Covered Test Coverage Items** | TCOV-03-005 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Cooldown minutes: 50000 | The system should display an error message "cooldownMinutes must not be greater than 43200". The alert rule should not be created. | The system returns a 400 Bad Request response and no alert rule is saved. | The system creates an alert rule with a cooldown longer than 30 days. |

_Table: Test Case for Verify Cart Item Quantity (less than 1)_

| Test Case ID | TC-04-001 | | |
|---|---|---|---|
| **Related Feature ID** | F004 – Cart Item Addition | | |
| **Description** | Verify cart item quantity (less than 1) | | |
| **Covered Test Coverage Items** | TCOV-04-001 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Quantity: 0 | The system should display an error message "quantity must not be less than 1". The item should not be added to the cart. | The system returns a 400 Bad Request response and the cart remains unchanged. | The system adds an item with a quantity of 0 into the cart. |

_Table: Test Case for Verify Cart Item Quantity (1 or more)_

| Test Case ID | TC-04-002 | | |
|---|---|---|---|
| **Related Feature ID** | F004 – Cart Item Addition | | |
| **Description** | Verify cart item quantity (1 or more) | | |
| **Covered Test Coverage Items** | TCOV-04-002 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Quantity: 3 | The system should add the product into the cart with a quantity of 3. | The system returns a 201 Created response and the cart contains the item with a quantity of 3. | The system rejects the valid quantity or saves a different quantity. |

_Table: Test Case for Verify Recommendation Budget (less than RM1)_

| Test Case ID | TC-05-001 | | |
|---|---|---|---|
| **Related Feature ID** | F005 – SARA Basket Recommendation | | |
| **Description** | Verify recommendation budget (less than RM1) | | |
| **Covered Test Coverage Items** | TCOV-05-001 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Budget: 0 | The system should display an error message "budget must not be less than 1". No basket recommendation is generated. | The system returns a 400 Bad Request response and no recommendation is generated. | The system generates a basket recommendation with a budget of RM0. |

_Table: Test Case for Verify Recommendation Budget (RM1 or more)_

| Test Case ID | TC-05-002 | | |
|---|---|---|---|
| **Related Feature ID** | F005 – SARA Basket Recommendation | | |
| **Description** | Verify recommendation budget (RM1 or more) | | |
| **Covered Test Coverage Items** | TCOV-05-002 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Budget: 100 | The system should generate a basket of eligible products whose total cost does not exceed RM100. | The system returns a 200 OK response with a recommended basket totalling RM100 or less. | The system rejects the valid budget or recommends a basket exceeding RM100. |

_Table: Test Case for Verify Spending Total Amount (less than 0)_

| Test Case ID | TC-06-001 | | |
|---|---|---|---|
| **Related Feature ID** | F006 – Spending Transaction Recording | | |
| **Description** | Verify spending total amount (less than 0) | | |
| **Covered Test Coverage Items** | TCOV-06-001 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Total amount: -20.00 | The system should display an error message "totalAmount must not be less than 0". The transaction should not be recorded. | The system returns a 400 Bad Request response and no transaction is saved. | The system records a spending transaction with a negative total amount. |

_Table: Test Case for Verify Spending Total Amount (0 or more)_

| Test Case ID | TC-06-002 | | |
|---|---|---|---|
| **Related Feature ID** | F006 – Spending Transaction Recording | | |
| **Description** | Verify spending total amount (0 or more) | | |
| **Covered Test Coverage Items** | TCOV-06-002 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Total amount: 56.80 | The system should record the spending transaction with a total amount of RM56.80 and include it in the monthly analytics. | The system returns a 201 Created response and the transaction appears in the monthly spending summary. | The system rejects the valid total amount or saves a different value. |
