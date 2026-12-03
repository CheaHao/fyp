# 3.3 Test Execution Progress

As part of the system verification phase, black box testing techniques have been thoroughly executed to validate the system's functionality and behavior based on user requirements. The testing focused on the following key approaches:

- **Equivalence Partitioning Testing**: Input data was grouped into valid and invalid partitions to ensure the system handles a variety of scenarios consistently (Myers, Sandler and Badgett, 2011), covering registration passwords, search filters, alert thresholds, cart quantities, recommendation budgets and spending amounts.
- **State Transition Testing**: Verified the system's behavior as it transitioned between different states (ISTQB, 2023), particularly in flows involving price alert creation, cart comparison and spending transaction recording.
- **Use Case Testing**: All defined use cases were tested against their functional requirements to ensure that each flow (main, alternative, and exception) is correctly implemented.

**Execution Summary:**

- Total Test Cases Executed: 92/92 × 100% = 100%
- Passed Test Cases: 92/92 × 100% = 100%
- Failed Test Cases: 0/92 × 100% = 0%

The testing was conducted across various modules, including consumer features (e.g., search products, compare total cart cost, set price alerts), financial aid functionalities (e.g., view eligible items, generate spending guides), and administrator roles (e.g., monitor API health status, manage item and supermarket eligibility). Each test case was carefully designed to validate specific functionality, user interactions, and system responses.

The results showed excellent stability and reliability, with zero failed test cases, indicating that the system meets the expected requirements under the tested conditions. The successful execution of all test cases provides a strong indication that the system is functionally ready for deployment, subject to further performance or security evaluations if required.
