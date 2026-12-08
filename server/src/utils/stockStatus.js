/**
 * Derive normalized stock availability status from quantity and reorderLevel.
 */
function computeStockStatus(quantity, reorderLevel) {
  const qty = Number(quantity) || 0;
  const reorder = Number(reorderLevel) || 0;

  if (qty <= 0) {
    return 'out-of-stock';
  }
  if (qty <= reorder) {
    return 'low-stock';
  }
  return 'in-stock';
}

function getStockStatusLabel(status) {
  switch (status) {
    case 'out-of-stock':
      return 'Out of Stock';
    case 'low-stock':
      return 'Low Stock';
    default:
      return 'In Stock';
  }
}

module.exports = {
  computeStockStatus,
  getStockStatusLabel,
};
