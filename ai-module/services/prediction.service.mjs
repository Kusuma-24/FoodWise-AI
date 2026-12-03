
export function predictSurplus({
  item_name,
  produced_qty,
  expected_demand,
  historical_demand = [],
  unit = "kg"
}) {
  // Validate the food item name
  if (!item_name || typeof item_name !== "string" || !item_name.trim()) {
    throw new Error("A valid item name is required.");
  }

  // Validate production quantity
  if (
    typeof produced_qty !== "number" ||
    !Number.isFinite(produced_qty) ||
    produced_qty < 0
  ) {
    throw new Error("Produced quantity must be a non-negative number.");
  }

  // Validate historical demand format
  if (!Array.isArray(historical_demand)) {
    throw new Error("Historical demand must be provided as an array.");
  }

  // Use historical demand when available.
  // Otherwise, use expected demand from the inventory system.
  let estimatedDemand;
  let method;

  if (historical_demand.length > 0) {
    // Validate every historical demand value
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

    // Calculate average historical demand
    estimatedDemand =
      historical_demand.reduce((total, value) => total + value, 0) /
      historical_demand.length;

    method = "historical_average";
  } else {
    // Validate expected demand if history is unavailable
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

  // Round estimated demand to two decimal places
  estimatedDemand = Number(estimatedDemand.toFixed(2));

  // Calculate predicted surplus
  const predictedSurplus = Number(
    Math.max(0, produced_qty - estimatedDemand).toFixed(2)
  );

  // Generate an explanation for the prediction
  const explanation =
    `For ${item_name}, the planned production is ${produced_qty} ${unit}. ` +
    `The estimated demand is ${estimatedDemand} ${unit}, calculated using ` +
    `${
      method === "historical_average"
        ? `the average of ${historical_demand.length} historical demand records`
        : "the expected demand provided by the inventory system"
    }. ` +
    `Therefore, the predicted surplus is ${predictedSurplus} ${unit}.`;

  // Return prediction results
  return {
    item_name,
    produced_qty,
    estimated_demand: estimatedDemand,
    predicted_surplus: predictedSurplus,
    unit,
    method,
    explanation,
    limitations: [
      "This is a statistical baseline, not a trained machine learning model.",
      "Prediction quality depends on the accuracy and availability of demand data."
    ]
  };
}
