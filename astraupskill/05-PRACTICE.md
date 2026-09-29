# Practice

Use the source links in [`src/services/purchaseOrderService.ts`](../src/services/purchaseOrderService.ts) and the fixture in [`tests/runtime-purchase-receiving.test.mjs`](../tests/runtime-purchase-receiving.test.mjs).

1. **Prediction, 2 points.** Ordered quantity is 12, persisted receipt total is 5, and one payload contains entries 4 and 3 for the same line. Does the corrected service write? Explain the accumulator values.
2. **Boundary, 2 points.** Set the ordered quantity to12 and change the duplicate fixture to entries5 and5 with no persisted receipts. Predict status and write counts.
3. **Child scope, 2 points.** Add an entry for `line-unknown`. Identify the error branch and the writes that must remain zero.
4. **Tenant scope, 2 points.** Change only `tenantId` in the session. Why should the service produce not-found rather than a line-item conflict?
5. **Design review, 2 points.** Name one concurrent scenario this patch does not prove safe and propose a database-level follow-up without moving validation into a copied test model.

For each answer, cite the service line or repository contract that supports it. A complete response distinguishes request-batch correctness from transaction isolation, and it distinguishes aggregate lookup authorization from child line membership. Run the existing Node command after modifying the fixture; do not assert success from a manually reconstructed accumulator.
