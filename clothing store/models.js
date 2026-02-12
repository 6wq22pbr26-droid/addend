const mongoose = require('mongoose');

/**
 * PRODUCT MODEL
 * Features: Embedded Reviews (Requirement: Embedded Documents)
 * Optimization: Compound Index (Requirement: Indexes and Optimization)
 */
const productSchema = new mongoose.Schema({
    name: { type: String, required: true },
    category: { type: String, required: true }, 
    price: { type: Number, required: true, min: 0 },
    img: { type: String, default: '/images/default.jpg' },
    desc: String,
    // Embedded reviews for fast read access (Requirement: Data Modeling)
    reviews: [{
        username: String,
        rating: { type: Number, min: 1, max: 5 },
        comment: String,
        createdAt: { type: Date, default: Date.now }
    }]
});

/**
 * INDEXES & OPTIMIZATION (Requirement: 6 Points)
 * Justification: This Compound Index optimizes queries that filter by category 
 * and then sort or search by name, significantly reducing collection scans.
 */
productSchema.index({ category: 1, name: 1 });

/**
 * USER MODEL
 * Features: Referenced Orders (Requirement: Data Modeling)
 */
const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    // Reference to the Cart collection (Requirement: Referenced Documents)
    orders: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Cart' }]
});

/**
 * CART / ORDER MODEL
 * Features: Referenced Product IDs
 */
const cartSchema = new mongoose.Schema({
    userId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'User', 
        required: true 
    },
    items: [{
        // Reference to Product model
        productId: { 
            type: mongoose.Schema.Types.ObjectId, 
            ref: 'Product', 
            required: true 
        },
        quantity: { type: Number, default: 1, min: 1 }
    }],
    updatedAt: { type: Date, default: Date.now }
});

// Export Models
const Product = mongoose.model('Product', productSchema);
const User = mongoose.model('User', userSchema);
const Cart = mongoose.model('Cart', cartSchema);

module.exports = { Product, User, Cart };