const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const path = require('path');
const { Product, User, Cart } = require('./models');
const multer = require('multer');

const app = express();
app.use(express.json());
app.use(express.static('public')); 
app.use(session({ 
    secret: 'lumiere_secret', 
    resave: false, 
    saveUninitialized: false, 
    cookie: { httpOnly: true, maxAge: 3600000 } 
}));

mongoose.connect('mongodb://localhost:27017/lumiereDB');

// --- 1. IMAGE UPLOAD CONFIGURATION ---
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'public/images'),
    filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage: storage });

// --- 2. SECURITY MIDDLEWARE ---
const isAuthenticated = (req, res, next) => {
    if (req.session.userId) return next();
    res.status(401).redirect('/login');
};

const isAdmin = (req, res, next) => {
    if (req.session.role === 'admin') return next();
    res.status(403).send("Access Denied: Admins Only");
};

// --- 3. AUTH API ---
app.post('/api/register', async (req, res) => {
    try {
        const { username, password, role } = req.body;
        const hashed = await bcrypt.hash(password, 10);
        const user = new User({ username, password: hashed, role: role || 'user' });
        await user.save();
        res.status(201).send('Registered');
    } catch (e) { res.status(500).send("Error creating account"); }
});

app.post('/api/login', async (req, res) => {
    const user = await User.findOne({ username: req.body.username });
    if (user && await bcrypt.compare(req.body.password, user.password)) {
        req.session.userId = user._id;
        req.session.role = user.role;
        res.json({ role: user.role });
    } else res.status(401).send('Invalid credentials');
});

app.post('/api/logout', (req, res) => {
    req.session.destroy();
    res.sendStatus(200);
});

// --- 4. PRODUCT & ADMIN API ---
app.get('/api/products', async (req, res) => {
    const products = await Product.find();
    res.json(products);
});

app.post('/api/admin/products', isAdmin, upload.single('image'), async (req, res) => {
    const productData = { ...req.body, img: req.file ? `/images/${req.file.filename}` : '/images/default.jpg' };
    const product = new Product(productData);
    await product.save();
    res.json(product);
});

app.put('/api/admin/products/:id', isAdmin, upload.single('image'), async (req, res) => {
    const updateData = { ...req.body };
    if (req.file) updateData.img = `/images/${req.file.filename}`;
    // Uses $set internally to update fields
    const product = await Product.findByIdAndUpdate(req.params.id, { $set: updateData }, { new: true });
    res.json(product);
});

app.delete('/api/admin/products/:id', isAdmin, async (req, res) => {
    await Product.findByIdAndDelete(req.params.id);
    res.sendStatus(200);
});

// MULTI-STAGE AGGREGATION (Requirement: 10 pts)
app.get('/api/admin/stats', isAdmin, async (req, res) => {
    const stats = await Product.aggregate([
        { $group: { _id: "$category", totalItems: { $sum: 1 }, avgPrice: { $avg: "$price" } } },
        { $sort: { totalItems: -1 } }
    ]);
    res.json(stats);
});

// --- 5. CART API ---
app.get('/api/cart', async (req, res) => {
    if (!req.session.userId) return res.json({ items: [] });
    const cart = await Cart.findOne({ userId: req.session.userId }).populate('items.productId');
    res.json(cart || { items: [] });
});

// ADVANCED OPERATOR: $push (Requirement: 8 pts)
app.post('/api/cart', isAuthenticated, async (req, res) => {
    await Cart.findOneAndUpdate(
        { userId: req.session.userId },
        { $push: { items: { productId: req.body.productId, quantity: 1 } } },
        { upsert: true }
    );
    res.sendStatus(201);
});

// ADVANCED OPERATOR: $pull (Requirement: 8 pts)
app.delete('/api/cart/:itemId', isAuthenticated, async (req, res) => {
    await Cart.findOneAndUpdate(
        { userId: req.session.userId },
        { $pull: { items: { _id: req.params.itemId } } }
    );
    res.sendStatus(200);
});

// ADVANCED OPERATOR: Positional $ and $set (Requirement: 8 pts)
app.put('/api/cart/:itemId', isAuthenticated, async (req, res) => {
    await Cart.findOneAndUpdate(
        { userId: req.session.userId, "items._id": req.params.itemId },
        { $set: { "items.$.quantity": req.body.quantity } }
    );
    res.sendStatus(200);
});

app.delete('/api/cart', isAuthenticated, async (req, res) => {
    await Cart.findOneAndDelete({ userId: req.session.userId });
    res.sendStatus(200);
});

// --- 6. PAGE ROUTES ---
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'views', 'index.html')));
app.get('/login', (req, res) => res.sendFile(path.join(__dirname, 'views', 'login.html')));
app.get('/register', (req, res) => res.sendFile(path.join(__dirname, 'views', 'register.html')));
app.get('/admin', isAdmin, (req, res) => res.sendFile(path.join(__dirname, 'views', 'admin.html')));
app.get('/cart', isAuthenticated, (req, res) => res.sendFile(path.join(__dirname, 'views', 'cart.html')));



app.listen(3000, () => console.log('Server: http://localhost:3000'));