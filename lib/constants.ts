export const hexColorRegex = /^#?([0-9a-fA-F]{3}){1,2}$/;

export const notFoundDetailMessage = "The result contains 0 rows";

// Tipo de movimiento sembrado en la migración restrict_movement_types_writes; es contrato con create_transfer.
export const transferMovementTypeId = "e7f1b48a-be01-48a5-9982-5a4d4025493c";

// Tipo sembrado en la migración add_investments; es contrato con create_cda_interest_payment y register_fund_valuation.
export const investmentReturnMovementTypeId = "b3c1d2e4-5f60-4a71-8b92-c3d4e5f60718";

/** Tipos fijos de la app: se muestran, pero no se editan ni se borran. */
export const protectedMovementTypeIds = [transferMovementTypeId, investmentReturnMovementTypeId];
