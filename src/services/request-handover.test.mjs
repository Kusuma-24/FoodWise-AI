import assert from "node:assert/strict";
import test from "node:test";
import { canConfirmReceipt, mapRequest } from "./mappers.ts";

const inventoryIndex = new Map([
  ["6", { orgId: "8", unit: "kg" }],
]);

function mapRequestStatus(status, confirmedByUnit, confirmedByCharity, pickupCode = "482915") {
  return mapRequest({
    request_id: 51,
    listing_id: 6,
    charity_org_id: 19,
    quantity_requested: 10,
    pickup_time: null,
    status,
    pickup_code: pickupCode,
    confirmed_by_unit: confirmedByUnit,
    confirmed_by_charity: confirmedByCharity,
    created_at: "2026-12-05 10:00:00",
    inventory_id: 6,
    item_name: "Prepared meals",
    ngo_name: "Community NGO",
    kitchen_name: "Central Kitchen",
  }, inventoryIndex);
}

test("NGO receipt action is available only after kitchen dispatch", () => {
  const approved = mapRequestStatus("APPROVED", 0, 0);
  const dispatched = mapRequestStatus("APPROVED", 1, 0);
  const dispatchedWithoutCode = mapRequestStatus("APPROVED", 1, 0, null);
  const completed = mapRequestStatus("COLLECTED", 1, 1);

  assert.equal(approved.status, "Approved");
  assert.equal(canConfirmReceipt(approved), false);
  assert.equal(dispatched.status, "Handed Over");
  assert.equal(canConfirmReceipt(dispatched), true);
  assert.equal(dispatched.pickupCode, "482915");
  assert.equal(canConfirmReceipt(dispatchedWithoutCode), true);
  assert.equal(dispatchedWithoutCode.pickupCode, null);
  assert.equal(completed.status, "Collected");
  assert.equal(canConfirmReceipt(completed), false);
});

test("both dashboards receive the completed request status from the API mapper", () => {
  const completed = mapRequestStatus("COLLECTED", 1, 1);
  assert.equal(completed.status, "Collected");
  assert.equal(completed.confirmedByUnit, true);
  assert.equal(completed.confirmedByCharity, true);
});
