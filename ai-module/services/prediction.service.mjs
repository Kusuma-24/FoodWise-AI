
export function predictSurplus({
  item_name,
  produced_qty,
  expected_demand,
  historical_demand = [],
  unit = "kg"
}) {
  // 1. Validate food item name.
  if (
    typeof item_name !== "string" ||
    !item_name.trim()
  ) {
    throw new Error("A valid item name is required.");
  }

  // 2. Validate production quantity.
  if (
    typeof produced_qty !== "number" ||
    !Number.isFinite(produced_qty) ||
    produced_qty < 0
  ) {
    throw new Error(
      "Produced quantity must be a non-negative number."
    );
  }

  // 3. Validate unit.
  if (
    typeof unit !== "string" ||
    !unit.trim()
  ) {
    throw new Error("A valid measurement unit is required.");
  }

  // 4. Validate historical demand.
  if (!Array.isArray(historical_demand)) {
    throw new Error(
      "Historical demand must be provided as an array."
    );
  }

  if (
    !historical_demand.every(
      value =>
        typeof value === "number" &&
        Number.isFinite(value) &&
        value >= 0
    )
  ) {
    throw new Error(
      "Historical demand must contain valid non-negative numbers."
    );
  }

  // 5. Estimate demand.
  let estimatedDemand;
  let method;

  if (historical_demand.length > 0) {
    // Calculate average historical demand.
    estimatedDemand =
      historical_demand.reduce(
        (total, value) => total + value,
        0
      ) / historical_demand.length;

    method = "historical_average";

  } else {
    // Use expected demand when history is unavailable.
    if (
      typeof expected_demand !== "number" ||
      !Number.isFinite(expected_demand) ||
      expected_demand < 0
    ) {
      throw new Error(
        "A valid expected demand is required when history is unavailable."
      );
    }

    estimatedDemand = expected_demand;
    method = "provided_expected_demand";
  }

  if (!Number.isFinite(estimatedDemand)) {
    throw new Error("Unable to calculate a valid demand estimate.");
  }

  estimatedDemand = Number(estimatedDemand.toFixed(2));

  // 6. Calculate predicted surplus.
  const predictedSurplus = Number(
    Math.max(0, produced_qty - estimatedDemand).toFixed(2)
  );

  // 7. Calculate predicted shortage.
  const predictedShortage = Number(
    Math.max(0, estimatedDemand - produced_qty).toFixed(2)
  );

  // 8. Identify demand and production status.
  let demandStatus;

  if (predictedSurplus > 0) {
    demandStatus = "surplus_expected";
  } else if (predictedShortage > 0) {
    demandStatus = "demand_exceeds_production";
  } else {
    demandStatus = "production_matches_demand";
  }

  // 9. Generate prediction explanation.
  let explanation =
    `For ${item_name.trim()}, planned production is ` +
    `${produced_qty} ${unit.trim()}. ` +
    `Estimated demand is ${estimatedDemand} ${unit.trim()}, calculated using `;

  explanation +=
    method === "historical_average"
      ? `the average of ${historical_demand.length} previous demand estimates. `
      : "the expected demand provided by the inventory system. ";

  if (predictedSurplus > 0) {
    explanation +=
      `The predicted surplus is ${predictedSurplus} ${unit.trim()}.`;
  } else if (predictedShortage > 0) {
    explanation +=
      `Production may fall short of demand by ${predictedShortage} ${unit.trim()}.`;
  } else {
    explanation +=
      "Production is expected to match demand.";
  }

  // 10. Return prediction results.
  return {
    item_name: item_name.trim(),
    produced_qty,
    estimated_demand: estimatedDemand,
    predicted_surplus: predictedSurplus,
    predicted_shortage: predictedShortage,
    demand_status: demandStatus,
    unit: unit.trim(),
    method,
    explanation,
    limitations: [
      "This is a statistical baseline, not a trained machine learning model.",
      "Expected demand and historical inventory estimates may differ from actual consumption.",
      "Prediction quality depends on the accuracy and availability of demand data."
    ]
  };
}
