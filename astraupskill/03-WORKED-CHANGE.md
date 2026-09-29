# Worked change

Before the change, the relevant loop calculated `cumulativeQuantity` from `previouslyReceivedByLineItem` and the current entry, then immediately continued. That map contained persisted receipt totals only. For ordered quantity 10 and payload entries `[7, 4]`, both checks saw zero as the old total: 7 passed and 4 passed. The later `resultingReceivedQuantities` map saw 11, but by then validation was over and the service could enter its transaction.

The corrected production code keeps the same error and write boundary, then adds:

```ts
previouslyReceivedByLineItem.set(
  incomingLineItem.purchaseOrderLineItemId,
  cumulativeQuantity,
);
```

The next duplicate therefore sees 7 and rejects 7 + 4. This is deliberately small: it preserves the repository contract and derives status from the accumulator without adding incoming quantities again. The first runtime case supplies nonempty line data and asserts receipt, status, and audit arrays stay empty after the rejection. The second supplies quantity 10 once and checks that one receipt and `RECEIVED` status are written. The third uses a different tenant and proves the lookup fails before any write.

Review question: should the service accept a negative quantity? No assumption was added here. That belongs to the input validation contract and should be separately tested against the actual schema and handler.

The same accumulator feeds status derivation. Adding input a second time would label5 of10 as RECEIVED, so the old second addition loop is removed. A subsequent valid partial receipt may leave status unchanged; receiving skips the transition helper only for that equal-state case after checking the order is APPROVED or PARTIALLY_RECEIVED.
