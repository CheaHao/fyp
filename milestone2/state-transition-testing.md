# 3.1.2 State Transition Testing

## A. State Diagram and State Transition Table

(1) Price Alert Creation

_Figure: State Diagram for Price Alert Creation_ (screenshot of `alert-state-diagram.html`)

_Table: Price Alert Creation State Table_

| State \ Input | Invalid Credentials (IC) | Valid Credentials (VC) | Click "Set Alert" (SA) | Submit (S) |
|---|---|---|---|---|
| **Signing In (S1)** | S1/EM TCOV-03-006 | S2/PD TCOV-03-007 | S1/- | S1/- |
| **Viewing Product Details (S2)** | S2/- | S2/- | S3/AF TCOV-03-008 | S2/- |
| **Filling Alert Form (S3)** | S3/- | S3/- | S3/- | S4/AC TCOV-03-009 |

_Table: Price Alert Creation State Coverage_

| Test Coverage ID | Test Coverage |
|---|---|
| TCOV-03-006 | S1 to S1 with input IC |
| TCOV-03-007 | S1 to S2 with input VC |
| TCOV-03-008 | S2 to S3 with input SA |
| TCOV-03-009 | S3 to S4 with input S |

(2) Cart Comparison

_Figure: State Diagram for Cart Comparison_ (screenshot of `cart-comparison-state-diagram.html`)

_Table: Cart Comparison State Table_

| State \ Input | Invalid Credentials (IC) | Valid Credentials (VC) | Add Item (AI) | Click "Compare" (CP) |
|---|---|---|---|---|
| **Signing In (S1)** | S1/EM TCOV-04-003 | S2/DC TCOV-04-004 | S1/- | S1/- |
| **Viewing Cart (S2)** | S2/- | S2/- | S2/CU TCOV-04-005 | S3/CR TCOV-04-006 |
| **Viewing Comparison Results (S3)** | S3/- | S3/- | S3/- | S3/- |

_Table: Cart Comparison State Coverage_

| Test Coverage ID | Test Coverage |
|---|---|
| TCOV-04-003 | S1 to S1 with input IC |
| TCOV-04-004 | S1 to S2 with input VC |
| TCOV-04-005 | S2 to S2 with input AI |
| TCOV-04-006 | S2 to S3 with input CP |

(3) Spending Transaction Recording

_Figure: State Diagram for Spending Transaction Recording_ (screenshot of `spending-state-diagram.html`)

_Table: Spending Transaction Recording State Table_

| State \ Input | Invalid Credentials (IC) | Valid Credentials (VC) | Click "Add Transaction" (AT) | Submit (S) |
|---|---|---|---|---|
| **Signing In (S1)** | S1/EM TCOV-06-003 | S2/DD TCOV-06-004 | S1/- | S1/- |
| **Viewing Spending Dashboard (S2)** | S2/- | S2/- | S3/TF TCOV-06-005 | S2/- |
| **Filling Transaction Form (S3)** | S3/- | S3/- | S3/- | S4/TS TCOV-06-006 |

_Table: Spending Transaction Recording State Coverage_

| Test Coverage ID | Test Coverage |
|---|---|
| TCOV-06-003 | S1 to S1 with input IC |
| TCOV-06-004 | S1 to S2 with input VC |
| TCOV-06-005 | S2 to S3 with input AT |
| TCOV-06-006 | S3 to S4 with input S |

---

## B. Test Identification for State Transition Testing

_Table: Test Identification for State Transition Testing_

| Test Cases ID | Test Condition | Test Coverage |
|---|---|---|
| TC-03-006 | Verify that the system shows an error message when the user enters invalid credentials on the sign-in page. | TCOV-03-006 |
| TC-03-007 | Verify that the system successfully logs in and displays the product details when valid credentials are provided. | TCOV-03-007 |
| TC-03-008 | Verify that the system displays the alert form when the "Set Alert" button is clicked. | TCOV-03-008 |
| TC-03-009 | Verify that the system saves the alert rule and confirms creation when the form is submitted. | TCOV-03-009 |
| TC-04-003 | Verify that the system shows an error message when the user enters invalid credentials on the sign-in page. | TCOV-04-003 |
| TC-04-004 | Verify that valid credentials allow access to the shopping cart. | TCOV-04-004 |
| TC-04-005 | Verify that adding a product into the cart updates the cart contents. | TCOV-04-005 |
| TC-04-006 | Verify that clicking "Compare" displays the cart comparison results across nearby supermarkets. | TCOV-04-006 |
| TC-06-003 | Verify that the system prevents login and displays an error message when invalid credentials are entered. | TCOV-06-003 |
| TC-06-004 | Verify that valid login credentials allow access to the spending dashboard. | TCOV-06-004 |
| TC-06-005 | Verify that clicking "Add Transaction" displays the transaction form for recording a new spending entry. | TCOV-06-005 |
| TC-06-006 | Verify that submitting a properly filled transaction form successfully records the spending transaction. | TCOV-06-006 |

---

## C. Test Cases for State Transition Testing

_Table: Test Case for TCOV-03-006_

| Test Case ID | TC-03-006 | | |
|---|---|---|---|
| **Related Feature ID** | F003 – Price Alert Creation | | |
| **Description** | Verify that the system shows an error message when the user enters invalid credentials on the sign-in page. | | |
| **Covered Test Coverage Items** | TCOV-03-006 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Invalid email/password | Error message is displayed; user remains on the sign-in page (S1). | System does not proceed to the product details; error message is correctly displayed. | System navigates to another page or no error is shown for invalid input. |

_Table: Test Case for TCOV-03-007_

| Test Case ID | TC-03-007 | | |
|---|---|---|---|
| **Related Feature ID** | F003 – Price Alert Creation | | |
| **Description** | Verify that the system successfully logs in and displays the product details when valid credentials are provided. | | |
| **Covered Test Coverage Items** | TCOV-03-007 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Valid email/password | System navigates to the product details page (S2). | Product details are displayed after successful login. | System shows an error or does not navigate to the product details even with valid credentials. |

_Table: Test Case for TCOV-03-008_

| Test Case ID | TC-03-008 | | |
|---|---|---|---|
| **Related Feature ID** | F003 – Price Alert Creation | | |
| **Description** | Verify that the system displays the alert form when the "Set Alert" button is clicked. | | |
| **Covered Test Coverage Items** | TCOV-03-008 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Click "Set Alert" button | System displays the alert form with target price and notification fields (S3). | Alert form is displayed when the button is clicked. | System does not respond or navigates to a different page. |

_Table: Test Case for TCOV-03-009_

| Test Case ID | TC-03-009 | | |
|---|---|---|---|
| **Related Feature ID** | F003 – Price Alert Creation | | |
| **Description** | Verify that the system saves the alert rule and confirms creation when the form is submitted. | | |
| **Covered Test Coverage Items** | TCOV-03-009 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Submit completed alert form | System saves the alert rule (S4) and shows the alert as active. | Alert rule is created and appears in the user's alert list. | Alert rule is not saved or no confirmation is shown after submission. |

_Table: Test Case for TCOV-04-003_

| Test Case ID | TC-04-003 | | |
|---|---|---|---|
| **Related Feature ID** | F004 – Cart Comparison | | |
| **Description** | Verify that the system shows an error message when the user enters invalid credentials on the sign-in page. | | |
| **Covered Test Coverage Items** | TCOV-04-003 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Invalid email/password | Error message is displayed; user remains on the sign-in page (S1). | System does not proceed to the cart; error message is correctly displayed. | System navigates to another page or no error is shown for invalid input. |

_Table: Test Case for TCOV-04-004_

| Test Case ID | TC-04-004 | | |
|---|---|---|---|
| **Related Feature ID** | F004 – Cart Comparison | | |
| **Description** | Verify that valid credentials allow access to the shopping cart. | | |
| **Covered Test Coverage Items** | TCOV-04-004 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Valid email/password | System navigates to the cart page (S2). | Cart is displayed after successful login. | System shows an error or does not navigate to the cart even with valid credentials. |

_Table: Test Case for TCOV-04-005_

| Test Case ID | TC-04-005 | | |
|---|---|---|---|
| **Related Feature ID** | F004 – Cart Comparison | | |
| **Description** | Verify that adding a product into the cart updates the cart contents. | | |
| **Covered Test Coverage Items** | TCOV-04-005 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Add a product with quantity 1 | The product appears in the cart and the cart remains displayed (S2). | Cart contents are updated with the added product. | The product is not added or the cart does not reflect the change. |

_Table: Test Case for TCOV-04-006_

| Test Case ID | TC-04-006 | | |
|---|---|---|---|
| **Related Feature ID** | F004 – Cart Comparison | | |
| **Description** | Verify that clicking "Compare" displays the cart comparison results across nearby supermarkets. | | |
| **Covered Test Coverage Items** | TCOV-04-006 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Click "Compare" button | System displays the comparison results (S3) showing the total cost per supermarket with the cheapest option ranked first. | Comparison results are displayed with totals for nearby supermarkets. | System does not display results or shows incorrect totals. |

_Table: Test Case for TCOV-06-003_

| Test Case ID | TC-06-003 | | |
|---|---|---|---|
| **Related Feature ID** | F006 – Spending Transaction Recording | | |
| **Description** | Verify that the system prevents login and displays an error message when invalid credentials are entered. | | |
| **Covered Test Coverage Items** | TCOV-06-003 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Invalid email/password | Error message is displayed; user remains on the sign-in page (S1). | System does not proceed to the spending dashboard; error message is correctly displayed. | System navigates to another page or no error is shown for invalid input. |

_Table: Test Case for TCOV-06-004_

| Test Case ID | TC-06-004 | | |
|---|---|---|---|
| **Related Feature ID** | F006 – Spending Transaction Recording | | |
| **Description** | Verify that valid login credentials allow access to the spending dashboard. | | |
| **Covered Test Coverage Items** | TCOV-06-004 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Valid email/password | System navigates to the spending dashboard (S2). | Spending dashboard is displayed after successful login. | System shows an error or does not navigate to the dashboard even with valid credentials. |

_Table: Test Case for TCOV-06-005_

| Test Case ID | TC-06-005 | | |
|---|---|---|---|
| **Related Feature ID** | F006 – Spending Transaction Recording | | |
| **Description** | Verify that clicking "Add Transaction" displays the transaction form for recording a new spending entry. | | |
| **Covered Test Coverage Items** | TCOV-06-005 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Click "Add Transaction" button | System displays the transaction form with store, date, items and amount fields (S3). | Transaction form is displayed when the button is clicked. | System does not respond or navigates to a different page. |

_Table: Test Case for TCOV-06-006_

| Test Case ID | TC-06-006 | | |
|---|---|---|---|
| **Related Feature ID** | F006 – Spending Transaction Recording | | |
| **Description** | Verify that submitting a properly filled transaction form successfully records the spending transaction. | | |
| **Covered Test Coverage Items** | TCOV-06-006 | | |
| **Input** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| Submit completed transaction form | System saves the transaction (S4) and includes it in the monthly spending summary. | Transaction is recorded and appears in the spending analytics. | Transaction is not saved or does not appear in the analytics after submission. |
