# Verification

The staged regression was executed from the project root with:

```text
node --experimental-vm-modules --test tests/runtime-purchase-receiving.test.mjs
```

The command passed 6 tests: duplicate entries exceeding the ordered quantity are rejected with zero receipt/status/audit writes; one valid full receipt invokes the write adapters and reaches `RECEIVED`; and a tenant mismatch is rejected before any write. The full TAP output is [`astraupskill/evidence/crud-b08-astra-runtime.log`](evidence/crud-b08-astra-runtime.log). The test imports [`src/services/purchaseOrderService.ts`](../src/services/purchaseOrderService.ts) through the project-local helper, so the branch is production-source coverage rather than a copied model.

Limits are material: the harness uses explicit repository and transaction doubles, does not run Prisma against a database, does not mount an HTTP route, and does not test concurrent requests or schema-level numeric validation. The source snapshot before the change is [`astraupskill/snapshots/src-services-purchaseOrderService.ts.before`](snapshots/src-services-purchaseOrderService.ts.before). The staged specification records the changed source, runtime test, helper, snapshot, and evidence; the nine teaching chapters are appended by delivery tooling and are intentionally omitted from that changed-file list.

Reviewers should rerun the command from the staged project directory so the relative helper import and source root resolve exactly as delivered.

The additional cases cover one partial receipt, duplicate entries within bounds, prior4 plus incoming2/6/7, foreign line IDs and a nonreceivable state. These expose double-counting and repeated-partial refusal. The real transition function loads through inert schema builders; no Zod parse claim is made. Prior totals are read before the transaction, so concurrent receipt safety remains unproved.

## Astra execution evidence

The captured focused production-source suite executed 6 tests: all passed, zero failed and zero skipped. Read the [captured output](evidence/crud-b08-astra-runtime.log) and [exact command and limits](evidence/results.json). Earlier check records remain preserved in the workspace.
