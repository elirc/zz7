# Trace lab

Trace this request against the actual service with an order quantity of 10 and no persisted receipts:

| step | line id | old map | incoming | result | writes |
|---|---|---:|---:|---|---|
| lookup | ? | ? | ? | tenant-scoped PO found | none |
| entry 1 | line-1 | 0 | 7 | cumulative 7, store 7 | none |
| entry 2 | line-1 | 7 | 4 | cumulative 11, throw conflict | none |

The important observation is that the final-status map is never reached in the refusal path. Therefore the transaction callback is not invoked, and receipt, lifecycle, and audit adapters remain untouched. For the success trace, replace the payload with one entry of 10: cumulative 10 passes, the service computes `RECEIVED`, and the transaction records one receipt followed by status and audit work according to the existing repository contract.

Lab tasks: first write the expected `writes` object before running the test; then add a console trace inside the service locally and remove it after inspection. Next change the session tenant and predict which row in the table disappears. Finally, add a second line item and explain why duplicate accumulation is keyed by line id rather than by array position. The runtime evidence is [`crud-b08-astra-runtime.log`](evidence/crud-b08-astra-runtime.log); compare your prediction with its 6 subtests.
