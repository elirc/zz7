import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTypeScript } from './helpers/load-typescript.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Schema builders are inert: the test calls the real transition function, not schema.parse.
const schema = new Proxy(function(){}, {get:(_t,key)=>key==='then'?undefined:schema,apply:()=>schema});
const rules=await loadTypeScript('src/lib/validation/purchaseOrderSchemas.ts',{root,stubs:{zod:{z:schema}}});
function harness() {
  const writes = { receipt: [], status: [], audit: [] };
  const purchaseOrder = {
    id: 'po-1', tenantId: 'tenant-a', status: 'APPROVED', vendor:{name:'Vendor'}, totalAmount:'20',
    lineItems: [{ id: 'line-1', quantity: 10, description: 'bolts', unitPrice: '2.00' }],
    receipts: [],
  };
  const purchaseOrderRepository = {
    findById: async (tenantId, id) => tenantId === 'tenant-a' && id === 'po-1' ? purchaseOrder : null,
    createReceipt: async (data) => { writes.receipt.push(data); return { id: 'receipt-1', ...data }; },
    updateStatus: async (_tenant, _id, status, _client) => { writes.status.push(status); return { ...purchaseOrder, status }; },
  };
  const stubs = {
    '@prisma/client': { PurchaseOrderStatus: { APPROVED: 'APPROVED', PARTIALLY_RECEIVED: 'PARTIALLY_RECEIVED', RECEIVED: 'RECEIVED' }, ReceiptStatus: { RECORDED: 'RECORDED', DISCREPANCY_RECORDED:'DISCREPANCY_RECORDED' } },
    '@/lib/prisma/client': { prisma: { $transaction: async (fn) => fn({}) } },
    '@/lib/validation': { assertPurchaseOrderStatusTransition: rules.assertPurchaseOrderStatusTransition },
    '@/repositories/auditLogRepository': { auditLogRepository: { create: async (x) => writes.audit.push(x) } },
    '@/repositories/purchaseOrderRepository': { purchaseOrderRepository },
    '@/repositories/sourcingRepository': { sourcingRepository: {} },
    '@/repositories/vendorRepository': { vendorRepository: {} },
  };
  return { writes, purchaseOrder, stubs };
}

test('duplicate line items are accumulated before receipt writes', async () => {
  const h = harness();
  const { purchaseOrderService } = await loadTypeScript('src/services/purchaseOrderService.ts', { root, stubs: h.stubs });
  await assert.rejects(
    purchaseOrderService.receivePurchaseOrder({ tenantId: 'tenant-a', userId: 'u-1' }, 'po-1', {
      receivedAt: new Date('2026-01-01T00:00:00Z'),
      lineItems: [
        { purchaseOrderLineItemId: 'line-1', quantityReceived: 7 },
        { purchaseOrderLineItemId: 'line-1', quantityReceived: 4 },
      ], discrepancies: [],
    }),
    /exceed the ordered quantity/,
  );
  assert.deepEqual(h.writes, { receipt: [], status: [], audit: [] });
});

test('full receipt invokes one receipt and status write', async () => {
  const h = harness();
  const { purchaseOrderService } = await loadTypeScript('src/services/purchaseOrderService.ts', { root, stubs: h.stubs });
  await purchaseOrderService.receivePurchaseOrder({ tenantId: 'tenant-a', userId: 'u-1' }, 'po-1', {
    receivedAt: new Date('2026-01-01T00:00:00Z'),
    lineItems: [{ purchaseOrderLineItemId: 'line-1', quantityReceived: 10 }], discrepancies: [],
  });
  assert.equal(h.writes.receipt.length, 1);
  assert.deepEqual(h.writes.status, ['RECEIVED']);
});

test('tenant mismatch is rejected before any receipt write', async () => {
  const h = harness();
  const { purchaseOrderService } = await loadTypeScript('src/services/purchaseOrderService.ts', { root, stubs: h.stubs });
  await assert.rejects(purchaseOrderService.receivePurchaseOrder({ tenantId: 'tenant-b', userId: 'u-1' }, 'po-1', {
    receivedAt: new Date(), lineItems: [{ purchaseOrderLineItemId: 'line-1', quantityReceived: 1 }], discrepancies: [],
  }), /was not found/);
  assert.deepEqual(h.writes, { receipt: [], status: [], audit: [] });
});

test('partial quantities are counted once, including duplicate entries within bounds',async()=>{
 for(const quantities of [[5],[2,3]]){const h=harness();const {purchaseOrderService}=await loadTypeScript('src/services/purchaseOrderService.ts',{root,stubs:h.stubs});
 await purchaseOrderService.receivePurchaseOrder({tenantId:'tenant-a',userId:'u-1'},'po-1',{receivedAt:new Date(),lineItems:quantities.map(quantityReceived=>({purchaseOrderLineItemId:'line-1',quantityReceived})),discrepancies:[]});
 assert.deepEqual(h.writes.status,['PARTIALLY_RECEIVED']);assert.equal(h.writes.receipt[0].status,'RECORDED');}
});
test('prior receipts plus incoming quantities allow another partial or exact completion, and refuse overage',async()=>{
 for(const [quantity,expected] of [[2,'PARTIALLY_RECEIVED'],[6,'RECEIVED'],[7,null]]){
 const h=harness();h.purchaseOrder.status='PARTIALLY_RECEIVED';h.purchaseOrder.receipts=[{id:'old',status:'RECORDED',receivedAt:new Date(),discrepancies:[],lineItems:[{purchaseOrderLineItemId:'line-1',quantityReceived:4}]}];
 const {purchaseOrderService}=await loadTypeScript('src/services/purchaseOrderService.ts',{root,stubs:h.stubs});
 const run=()=>purchaseOrderService.receivePurchaseOrder({tenantId:'tenant-a',userId:'u-1'},'po-1',{receivedAt:new Date(),lineItems:[{purchaseOrderLineItemId:'line-1',quantityReceived:quantity}],discrepancies:[]});
 if(expected){await run();assert.deepEqual(h.writes.status,[expected]);}else{await assert.rejects(run,/exceed/);assert.deepEqual(h.writes,{receipt:[],status:[],audit:[]});}
 }
});
test('foreign line and nonreceivable state refuse before transaction writes',async()=>{
 for(const [status,line] of [['APPROVED','foreign'],['RECEIVED','line-1']]){const h=harness();h.purchaseOrder.status=status;const {purchaseOrderService}=await loadTypeScript('src/services/purchaseOrderService.ts',{root,stubs:h.stubs});await assert.rejects(purchaseOrderService.receivePurchaseOrder({tenantId:'tenant-a',userId:'u-1'},'po-1',{receivedAt:new Date(),lineItems:[{purchaseOrderLineItemId:line,quantityReceived:1}],discrepancies:[]}));assert.deepEqual(h.writes,{receipt:[],status:[],audit:[]});}
});
