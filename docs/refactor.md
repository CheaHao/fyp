# Pending work

## A. Authentication, account, and user input handling

1. Implement full validation for **login** and **registration**

- Validate required fields properly
- Validate email format
- Enforce password rules
- Validate confirm password
- Prevent invalid, empty, malformed, or unsafe input
- Return clear validation messages to user

2. Build the **sign up page**

- Create complete registration UI
- Connect it to backend registration flow
- Handle success, failure, and validation errors properly

3. Implement **password recovery**

- Forgot password request flow
- Reset password flow
- Validation for new password input
- Proper success and failure handling

4. Review validation for all important user-facing forms, not just auth

- Preferences
- Cart-related actions
- Alerts
- Profile update
- Any admin/management forms
- Ensure data correctness and input safety throughout system

---

## B. Preference management

5. Add a **preference onboarding page**

- Show after sign up / first-time entry
- Collect user preferences needed by system logic

6. Include preference fields such as:

- search radius / distance radius
- dietary preferences
- any other fields already planned for personalization or filtering

7. Add a **preference management section** inside the app

- User can update preferences later
- Radius can be changed without re-registering
- Dietary preferences can be edited any time

8. Make sure comparison and availability logic actually use the saved preferences

- Radius must affect store filtering
- Dietary preferences should affect relevant features if applicable

---

## C. Authorization, workflow, and access control

9. Implement proper **authorization**, not just explain it in documentation or presentation

- Access must be controlled in actual system behavior
- Users should only see and do what they are allowed to do

10. Replace the current single-person **Admin-style workflow** with a real multi-user operational workflow

- Management actions should not assume one person does everything
- System should reflect real organizational use

11. Define clearly which users can access:

- which pages
- which modules
- which actions
- which approval functions
- which management functions

12. Enforce authorization at **backend level**

- Protect API endpoints
- Reject unauthorized actions properly
- Do not rely only on frontend hiding

13. Enforce authorization at **frontend level**

- Hide or disable restricted pages/actions
- Prevent users from seeing management functions they should not access

14. Ensure critical actions are restricted by authorization level

- Delete actions
- Approval actions
- Data amendments
- Mapping-related management actions
- Ingestion-related controls if exposed in admin pages

---

## D. Approval flow and controlled actions

15. Implement **approval layers** for sensitive operations

- Certain actions should be requested first
- They should not execute immediately

16. Implement proper workflow for sensitive actions

- request
- notify
- approve / reject
- execute final action
- record in audit trail

17. Prevent direct execution for high-risk actions such as:

- deletion
- sensitive amendments
- important decision changes
- any action that should be checked by another person

18. Make sure approval outcomes are recorded and visible where needed

---

## E. Audit trail and decision logging

19. Implement a complete **audit trail** for critical operations

20. Audit trail should record at minimum:

- who performed the action
- what action was performed
- affected entity / record
- old value and new value where relevant
- timestamp
- date and time
- status / decision result where relevant

21. Cover important actions in audit trail, including:

- add
- edit
- delete
- approval
- rejection
- decision changes
- management actions
- other critical CRUD actions

22. Ensure audit trail is not only stored, but also reviewable in management/admin flow where appropriate

23. Make sure decision-related events and approval actions are also reflected in logs

---

## F. Notification flow

24. Send **email notifications** whenever a decision is made

- approval
- rejection
- other workflow decision points where required

25. Ensure decision notification is tied to the workflow and not handled as an afterthought

26. Implement **Firebase-based price alert notification**

- Trigger when alert condition is met
- Ensure end-to-end notification flow works for app users

27. Log relevant notification-triggering actions where necessary for traceability

---

## G. Admin / management pages

28. If admin/management pages exist, all major management actions must actually be present and visible there

29. Show clearly on management pages:

- add
- edit / amend
- delete
- approval / review actions
- audit trail access
- authorization-controlled access

30. Do not leave management actions implied only in backend or presentation slides

- They must be visible in actual interface if claimed as supported features

31. Make sure management pages reflect access control correctly

- Different users should not see the same controls if they are not authorized

---

## H. Cart data model and cart behavior

32. ✅ Modify the database so a user can only have **one cart**

33. ✅ Update schema and logic accordingly

- backend logic
- cart retrieval logic
- cart update logic
- frontend assumptions

34. ✅ Perform schema change properly through:

- Drizzle generate
- Drizzle migrate

35. ✅ Verify that existing cart flow still works correctly after one-cart change

---

## I. Cart availability checking before comparison

36. ✅ Add a **pre-comparison availability check** at cart stage

37. ✅ Before user proceeds to comparison:

- check all stores within the user's selected radius
- check which cart items are available
- detect which items are unavailable in all nearby stores

38. ✅ If an item is unavailable in all stores within radius:

- inform user clearly
- do not silently ignore it
- do not proceed as if everything is normal

39. ✅ Show message telling user the item is not available within current radius

40. ✅ Suggest user to increase the radius

41. ✅ Show dialog prompting whether user wants to go to the **preference page**

- Cart page shows current radius with a "Change Radius" chip that navigates to preferences

42. ✅ Allow user to choose an action directly from the flow:

- go to preference page
- stay and edit cart
- remove unavailable item

43. ✅ Allow user to **remove unavailable items from cart**

- Individual delete per unavailable item
- "Remove All" button to bulk-remove all unavailable items

44. ✅ Only proceed to comparison after availability issue has been handled properly

- Compare button is disabled while any unavailable items remain

---

## J. Supermarket comparison logic redesign

45. ✅ Remove the current **partial / full** comparison concept completely

46. ✅ Redesign comparison logic based on **actual item availability within radius**

47. ✅ Comparison must only consider stores that actually have the relevant cart items

48. ✅ Build comparison options dynamically from available data, not from fixed modes

49. ✅ If one store contains all required cart items, show that as one valid option

50. ✅ If no single store contains all required items, generate valid multi-store options from stores that together cover the needed items

51. ✅ For each valid multi-store option:

- only use stores that actually have the required items
- assign each item to the cheapest available store within that chosen combination

52. ✅ Comparison should therefore produce realistic options such as:

- Store A only
- Store A + Store B
- Store B + Store C
- other valid combinations that cover the cart

53. ✅ Do not compare unavailable items

- only compare based on actual available products

54. ✅ Make sure comparison output still guarantees that the user can buy all required included items in that option

55. ✅ Avoid misleading comparison results that look cheap only because some items are missing

56. ⬜ At the comparison page, when user taps on a cart item, show an **overlay** displaying that item's price across all supermarkets

57. ⬜ In that overlay, show only relevant store-level information for the selected item, such as:

- supermarket/store name
- item price
- availability
- distance if needed

58. ⬜ Make sure this overlay helps user understand why a certain item was assigned to a certain store in the comparison result

---

## K. Distance calculation and ranking

59. ✅ Implement proper **distance calculation** between:

- user's current location
- store coordinates

60. ✅ Use distance calculation in filtering stores within radius

61. ✅ Use distance calculation in comparison ranking

62. ✅ Allow sorting comparison results by:

- cheapest total price
- distance

63. ✅ Define clearly how distance is presented in UI

- per store
- total travel implication if relevant
- nearest option ranking

64. ✅ Decide and implement the actual distance formula consistently in system logic

---

## L. Spending recording flow

65. After comparison is completed, **record spending directly**

66. Remove the current bottom-sheet edit step after comparison

67. Make sure the updated spending flow is simple and aligned with the intended UX

68. Verify that automatic spending recording does not break downstream analytics/history

---

## M. Spending insights naming and UX wording

69. Rename **Spending Tips** to a better term

70. Review the naming of the related section so it does not sound like a promotion feature

71. Improve the wording of â€œrecommendationâ€-style content so it feels like useful spending insight, not marketing or promo content

72. Update both backend naming if needed and frontend display naming consistently

---

## N. UI/UX redesign

73. Redesign the **web UI** so it no longer looks like an internal dashboard

74. Shift the web UI towards a more **consumer shopping style** interface

75. Review page layout, hierarchy, spacing, cards, navigation, and visual tone so it feels like an e-commerce / shopping product rather than admin analytics software

76. Keep management/admin pages separate in experience from consumer-facing pages

---

## O. Product mapping and data quality review

77. Manually review **product mappings**

78. Manually review **discovered_products**

79. Check related matching outputs and mapping correctness

80. Verify that mappings are usable for downstream comparison, cart, alerts, and spending logic

81. Clean up incorrect or low-confidence mappings where necessary

82. Review whether discovered products need manual approval / conversion / linking improvements

---

## P. Ingestion pipeline

83. Implement **automated ingestion**

- system should not depend only on manual import flow

84. Ensure ingestion can run operationally on schedule / recurring basis

85. Verify automated ingestion updates the required downstream tables correctly

86. Check that ingestion output, matching, and product discovery flows remain stable when automation is enabled

---

## Q. Deployment and production readiness

87. Deploy the **web application**

88. Deploy the **mobile application**

89. Ensure the deployed system includes the latest implemented flows, not outdated demo-only behavior

90. Verify critical end-to-end flows after deployment:

- sign up
- login
- password recovery
- preference update
- cart
- comparison
- alerts
- notifications
- admin/management flows if applicable

---

## R. Feedback closure and project review

91. Re-read all lecturer and examiner comments carefully

92. Make sure each comment is addressed in actual implementation, not only in explanation

93. Cross-check the system against the feedback items one by one

94. Prepare a feedback closure checklist showing:

- feedback item
- what was changed
- where it was implemented
- whether it is completed / pending

95. Review whether any currently claimed feature is still only conceptual and not yet actually implemented
