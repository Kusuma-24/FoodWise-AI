
import db from "../config/db.mjs";
import { predictSurplus } from "./prediction.service.mjs";

export async function predictInventorySurplus(inventoryId, user) {
  const id = Number(inventoryId);

  if (!Number.isInteger(id) || id <= 0) {
    throw new Error("A valid inventory ID is required.");
  }

  const connection = await db.getConnection();
  let transactionStarted = false;

  try {
    await connection.beginTransaction();
    transactionStarted = true;

    // 1. Retrieve the current inventory record.
    const [inventoryRows] = await connection.query(
      `SELECT inventory_id, organization_id, item_name,
              produced_qty, expected_demand, unit
       FROM inventory
       WHERE inventory_id = ?
        AND (? = 'ADMIN' OR organization_id = ?)
       FOR UPDATE`,
       [id, user.role, user.organization_id]
    );

    if (inventoryRows.length === 0) {
      throw new Error("Inventory record not found.");
    }

    const inventory = inventoryRows[0];

    // 2. Retrieve up to 10 previous demand estimates
    // for the same organization, food item and unit.
    const [historyRows] = await connection.query(
      `SELECT expected_demand
       FROM inventory
       WHERE organization_id = ?
         AND item_name = ?
         AND unit = ?
         AND inventory_id != ?
         AND expected_demand IS NOT NULL
       ORDER BY created_at DESC
       LIMIT 10`,
      [
        inventory.organization_id,
        inventory.item_name,
        inventory.unit,
        id
      ]
    );

    const historicalDemand = historyRows.map(
      row => Number(row.expected_demand)
    );

    // 3. Identify the source of demand data.
    const hasHistoricalData = historicalDemand.length > 0;

    const historicalDataSource = hasHistoricalData
      ? "previous_inventory_expected_demand"
      : "current_inventory_expected_demand";

    // 4. Calculate the surplus prediction.
    const result = predictSurplus({
      item_name: inventory.item_name,
      produced_qty: Number(inventory.produced_qty),
      expected_demand:
        inventory.expected_demand == null
          ? undefined
          : Number(inventory.expected_demand),
      historical_demand: historicalDemand,
      unit: inventory.unit
    });

    // 5. Update the inventory record.
    await connection.query(
      `UPDATE inventory
       SET predicted_surplus = ?
       WHERE inventory_id = ?`,
      [result.predicted_surplus, id]
    );

    // 6. Save the prediction in prediction_records.
    const modelName =
      result.method === "historical_average"
        ? "historical_average_baseline_v1"
        : "expected_demand_fallback_v1";

    const [savedPrediction] = await connection.query(
      `INSERT INTO prediction_records
       (organization_id, inventory_id, predicted_demand,
        predicted_surplus, model_name)
       VALUES (?, ?, ?, ?, ?)`,
      [
        inventory.organization_id,
        id,
        result.estimated_demand,
        result.predicted_surplus,
        modelName
      ]
    );

    await connection.commit();
    transactionStarted = false;

    // 7. Return prediction details.
    return {
      ...result,
      inventory_id: id,
      historical_records_used: historicalDemand.length,
      historical_data_source: historicalDataSource,
      prediction_note: hasHistoricalData
        ? "Demand was estimated using previous inventory expected-demand values. These are estimates, not actual consumption records."
        : "No previous matching inventory records were available. The current inventory expected-demand value was used as a fallback. This is an estimate, not actual consumption.",
      prediction_id: savedPrediction.insertId,
      model_name: modelName
    };

  } catch (error) {
    if (transactionStarted) {
      await connection.rollback();
    }

    throw error;

  } finally {
    connection.release();
  }
}
