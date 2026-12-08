const mongoose = require('mongoose');

const inventoryTransactionSchema = new mongoose.Schema(
  {
    reference: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product reference is required'],
    },
    type: {
      type: String,
      enum: {
        values: ['STOCK_IN', 'STOCK_OUT'],
        message: 'Transaction type must be STOCK_IN or STOCK_OUT',
      },
      required: [true, 'Transaction type is required'],
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [1, 'Quantity must be at least 1'],
      validate: {
        validator: Number.isInteger,
        message: 'Quantity must be a positive integer',
      },
    },
    previousStock: {
      type: Number,
      required: true,
      min: [0, 'Previous stock cannot be negative'],
    },
    updatedStock: {
      type: Number,
      required: true,
      min: [0, 'Updated stock cannot be negative'],
    },
    unitCost: {
      type: Number,
      min: [0, 'Unit cost cannot be negative'],
      default: null,
    },
    reason: {
      type: String,
      required: [true, 'Transaction reason is required'],
      trim: true,
      minlength: [2, 'Reason must be at least 2 characters'],
      maxlength: [160, 'Reason cannot exceed 160 characters'],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      default: '',
    },
    idempotencyKey: {
      type: String,
      trim: true,
      default: null,
    },
    transactionDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    timestamps: false,
    versionKey: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

inventoryTransactionSchema.index({ product: 1, transactionDate: -1 });
inventoryTransactionSchema.index({ transactionDate: -1 });
inventoryTransactionSchema.index({ type: 1, transactionDate: -1 });
inventoryTransactionSchema.index(
  { idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

// Enforce append-only audit history at the Mongoose middleware level
function preventMutation(next) {
  next(new Error('Inventory transactions are append-only and cannot be modified'));
}

inventoryTransactionSchema.pre('updateOne', preventMutation);
inventoryTransactionSchema.pre('updateMany', preventMutation);
inventoryTransactionSchema.pre('findOneAndUpdate', preventMutation);
inventoryTransactionSchema.pre('replaceOne', preventMutation);

module.exports = mongoose.model('InventoryTransaction', inventoryTransactionSchema);
