const express = require('express');
const session = require('express-session');
const flash = require('connect-flash');
const multer = require('multer');
const db = require('./db');
const middleware = require('./middleware');
const UserController = require('./controllers/UserController');
const FinesController = require('./controllers/FinesController');
const CartItemsController = require('./controllers/CartItemsController');
const SettingsController = require('./controllers/SettingsController');
const bcrypt = require('bcrypt');
const emailService = require('./utils/emailService');
const app = express();

// Set up multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'public/images'); // Directory to save uploaded files
    },
    filename: (req, file, cb) => {
        cb(null, file.originalname); 
    }
});

const upload = multer({ storage: storage });

// use shared db pool (db is a pool object)
const connection = db;

// Set up view engine
app.set('view engine', 'ejs');
//  enable static files
app.use(express.static('public'));
// enable form processing
app.use(express.urlencoded({
    extended: false
}));
// enable JSON body parsing for AJAX requests
app.use(express.json());

//TO DO: Insert code for Session Middleware below 
app.use(session({
    secret: 'secret',
    resave: false,
    saveUninitialized: true,
    // Session expires after 1 week of inactivity
    cookie: { maxAge: 1000 * 60 * 60 * 24 * 7 } 
}));

app.use(flash());

// re-use middleware from merged app
const checkAuthenticated = middleware.checkAuthenticated;
const checkAuthorised = middleware.checkAuthorised;
const checkAdmin = checkAuthorised(['admin']);

// expose user to views
app.use((req, res, next) => { res.locals.user = req.session.user; next(); });

// Middleware for form validation
const validateRegistration = (req, res, next) => {
    const { username, email, password, address, contact } = req.body;

    if (!username || !email || !password || !address || !contact) {
        return res.status(400).send('All fields are required.');
    }
    
    if (password.length < 6) {
        req.flash('error', 'Password should be at least 6 or more characters long');
        req.flash('formData', req.body);
        return res.redirect('/register');
    }
    next();
};

// Define routes
app.get('/',  (req, res) => {
    res.render('index', {user: req.session.user} );
});

app.get('/inventory', checkAuthenticated, checkAdmin, (req, res) => {
    const search = req.query.search ? req.query.search.trim() : '';
    const category = req.query.category ? req.query.category.trim() : '';
    const sort = req.query.sort ? req.query.sort.trim() : '';
    
    // Build dynamic SQL query
    let sql = 'SELECT * FROM products WHERE 1=1';
    const params = [];
    
    if (search) {
        sql += ' AND productName LIKE ?';
        params.push(`%${search}%`);
    }
    
    if (category) {
        sql += ' AND category = ?';
        params.push(category);
    }
    
    // Add ORDER BY clause based on sort parameter
    if (sort === 'name_asc') {
        sql += ' ORDER BY productName ASC';
    } else if (sort === 'name_desc') {
        sql += ' ORDER BY productName DESC';
    } else if (sort === 'stock_high') {
        sql += ' ORDER BY quantity DESC';
    } else if (sort === 'stock_low') {
        sql += ' ORDER BY quantity ASC';
    } else {
        sql += ' ORDER BY id DESC'; // default: newest first
    }
    
    // First get distinct categories for filter dropdown
    connection.query('SELECT DISTINCT category FROM products WHERE category IS NOT NULL AND category != ""', (catErr, categories) => {
        if (catErr) {
            console.error('Error fetching categories:', catErr);
            categories = [];
        }
        
        // Then get filtered products
        connection.query(sql, params, (error, results) => {
            if (error) throw error;
            res.render('admin/inventory', { 
                products: results,
                categories: categories || [],
                search: search,
                selectedCategory: category,
                selectedSort: sort,
                user: req.session.user,
                messages: { error: req.flash('error'), success: req.flash('success') }
            });
        });
    });
});

app.get('/register', (req, res) => {
    res.render('auth/register', { messages: req.flash('error'), formData: req.flash('formData')[0] });
});

app.post('/register', validateRegistration, (req, res) => {

    const { username, email, password, address, contact } = req.body;
    const role = 'user'; // Default all new registrations to user role

    // Check if email already exists
    connection.query('SELECT id FROM users WHERE email = ?', [email], (checkErr, existingUsers) => {
        if (checkErr) {
            console.error('Error checking email:', checkErr);
            req.flash('error', 'Server error');
            req.flash('formData', req.body);
            return res.redirect('/register');
        }

        if (existingUsers.length > 0) {
            req.flash('error', 'Email already registered. Please use a different email or login.');
            req.flash('formData', req.body);
            return res.redirect('/register');
        }

        // Hash password with bcrypt before storing
        bcrypt.hash(password, 10, (hashErr, hash) => {
            if (hashErr) {
                console.error('Error hashing password:', hashErr);
                req.flash('error', 'Server error');
                req.flash('formData', req.body);
                return res.redirect('/register');
            }
            const sql = 'INSERT INTO users (username, email, password, address, contact, role) VALUES (?, ?, ?, ?, ?, ?)';
            connection.query(sql, [username, email, hash, address, contact, role], (err, result) => {
                if (err) {
                    console.error(err);
                    req.flash('error', 'Could not register user');
                    req.flash('formData', req.body);
                    return res.redirect('/register');
                }
                req.flash('success', 'Registration successful! Please log in.');
                res.redirect('/login');
            });
        });
    });
});

// Authentication routes (use merged UserController)
app.get('/login', UserController.loginForm);
app.post('/login', UserController.login);
app.get('/logout', UserController.logout);

// Settings routes
app.get('/settings', checkAuthenticated, SettingsController.index);
app.post('/settings/profile', checkAuthenticated, SettingsController.updateProfile);
app.post('/settings/password', checkAuthenticated, SettingsController.changePassword);
app.post('/settings/notifications', checkAuthenticated, SettingsController.updateNotifications);
app.post('/settings/delete-account', checkAuthenticated, SettingsController.deleteAccount);

app.get('/shop', checkAuthenticated, (req, res) => {
    const search = req.query.search ? req.query.search.trim() : '';
    const category = req.query.category ? req.query.category.trim() : '';
    const sort = req.query.sort ? req.query.sort.trim() : '';
    
    // Build dynamic SQL query
    let sql = 'SELECT * FROM products WHERE 1=1';
    const params = [];
    
    if (search) {
        sql += ' AND productName LIKE ?';
        params.push(`%${search}%`);
    }
    
    if (category) {
        sql += ' AND category = ?';
        params.push(category);
    }
    
    // Add ORDER BY clause based on sort parameter
    if (sort === 'name_asc') {
        sql += ' ORDER BY productName ASC';
    } else if (sort === 'name_desc') {
        sql += ' ORDER BY productName DESC';
    } else if (sort === 'stock_high') {
        sql += ' ORDER BY quantity DESC';
    } else if (sort === 'stock_low') {
        sql += ' ORDER BY quantity ASC';
    } else {
        sql += ' ORDER BY id DESC'; // default: newest first
    }
    
    // First get distinct categories for filter dropdown
    connection.query('SELECT DISTINCT category FROM products WHERE category IS NOT NULL AND category != ""', (catErr, categories) => {
        if (catErr) {
            console.error('Error fetching categories:', catErr);
            categories = [];
        }
        
        // Then get filtered products
        connection.query(sql, params, (error, results) => {
            if (error) throw error;
            res.render('products/list', { 
                user: req.session.user, 
                products: results,
                categories: categories || [],
                search: search,
                selectedCategory: category,
                selectedSort: sort
            });
        });
    });
});

// Keep `/shopping` for backward-compatibility but redirect to canonical `/shop`
app.get('/shopping', checkAuthenticated, (req, res) => {
    return res.redirect('/shop');
});

app.post('/add-to-cart/:id', checkAuthenticated, (req, res) => {
    const productId = parseInt(req.params.id);
    const quantity = parseInt(req.body.quantity) || 1;
    const isAjax = req.xhr || (req.headers.accept && req.headers.accept.indexOf('json') > -1);

    connection.query('SELECT * FROM products WHERE id = ?', [productId], (error, results) => {
        if (error) {
            if (isAjax) {
                return res.status(500).json({ success: false, message: 'Database error' });
            }
            throw error;
        }

        if (results.length > 0) {
            const product = results[0];

            // Initialize cart in session if not exists (product cart)
            if (!req.session.cart) {
                req.session.cart = [];
            }

            // Check if product already in cart (use `id` as the key)
            const existingItem = req.session.cart.find(item => item.id === productId);
            if (existingItem) {
                existingItem.quantity += quantity;
            } else {
                req.session.cart.push({
                    id: product.id,
                    productName: product.productName,
                    price: product.price,
                    quantity: quantity,
                    image: product.image
                });
            }

            // Check if this is an AJAX request
            if (isAjax) {
                return res.json({ success: true, message: 'Product added to cart' });
            }

            // Redirect back to the previous page or shop
            const referer = req.get('Referer') || '/shop';
            res.redirect(referer);
        } else {
            if (isAjax) {
                return res.status(404).json({ success: false, message: 'Product not found' });
            }
            res.status(404).send("Product not found");
        }
    });
});

app.get('/cart', checkAuthenticated, (req, res) => {
    const cart = req.session.cart || [];
    res.render('cart', { 
        cart, 
        user: req.session.user,
        messages: { error: req.flash('error'), success: req.flash('success') }
    });
});

// Update cart item quantity
app.post('/cart/update', checkAuthenticated, (req, res) => {
    const { id, quantity } = req.body;
    const qty = parseInt(quantity, 10);
    if (!req.session.cart) return res.redirect('/cart');

    const idx = req.session.cart.findIndex(item => String(item.id) === String(id));
    if (idx === -1) return res.redirect('/cart');

    if (isNaN(qty) || qty < 1) {
        // if user set 0 or invalid, remove item
        req.session.cart.splice(idx, 1);
    } else {
        req.session.cart[idx].quantity = qty;
    }

    // If AJAX request, respond with JSON containing updated totals and item info
    const isAjax = req.xhr || req.get('X-Requested-With') === 'XMLHttpRequest' || (req.get('Accept') && req.get('Accept').includes('application/json'));
    function computeTotals(cart) {
        let subtotal = 0;
        for (let it of (cart || [])) subtotal += it.price * it.quantity;
        const tax = subtotal * 0.1;
        const total = subtotal + tax;
        return { subtotal, tax, total };
    }

    if (isAjax) {
        const totals = computeTotals(req.session.cart);
        return res.json({ success: true, id, quantity: qty, totals, cartCount: req.session.cart.length });
    }

    res.redirect('/cart');
});

// Remove cart item
app.post('/cart/remove', checkAuthenticated, (req, res) => {
    const { id } = req.body;
    if (!req.session.cart) return res.redirect('/cart');

    req.session.cart = req.session.cart.filter(item => String(item.id) !== String(id));

    // respond with JSON for AJAX
    const isAjax = req.xhr || req.get('X-Requested-With') === 'XMLHttpRequest' || (req.get('Accept') && req.get('Accept').includes('application/json'));
    function computeTotals(cart) {
        let subtotal = 0;
        for (let it of (cart || [])) subtotal += it.price * it.quantity;
        const tax = subtotal * 0.1;
        const total = subtotal + tax;
        return { subtotal, tax, total };
    }

    if (isAjax) {
        const totals = computeTotals(req.session.cart);
        return res.json({ success: true, id, totals, cartCount: req.session.cart.length });
    }

    res.redirect('/cart');
});

// Optional: remove via GET link
app.get('/cart/remove/:id', checkAuthenticated, (req, res) => {
    const id = req.params.id;
    if (!req.session.cart) return res.redirect('/cart');
    req.session.cart = req.session.cart.filter(item => String(item.id) !== String(id));
    res.redirect('/cart');
});

// Clear entire cart
app.post('/cart/clear', checkAuthenticated, (req, res) => {
    req.session.cart = [];
    req.flash('success', 'Cart cleared successfully');
    res.redirect('/cart');
});

// ======= Routes for fines feature (from StudentFinesApp) =======
app.get('/fines', checkAuthenticated, checkAdmin, FinesController.list);
app.post('/fines/pay', checkAuthenticated, FinesController.pay);
app.get('/admin/fine-user', checkAuthenticated, checkAdmin, FinesController.showFineUserForm);
app.post('/admin/fine-user', checkAuthenticated, checkAdmin, FinesController.fineUser);
app.get('/admin/dashboard', checkAuthenticated, checkAdmin, FinesController.adminDashboard);

// Admin user management routes
app.post('/admin/toggle-role', checkAuthenticated, checkAdmin, (req, res) => {
    const { userId, currentRole } = req.body;
    
    // Prevent admin from removing their own admin role
    if (parseInt(userId) === req.session.user.userId) {
        req.flash('error', 'You cannot change your own role');
        return res.redirect('/admin/dashboard');
    }
    
    // Toggle between admin and user roles
    const newRole = currentRole === 'admin' ? 'user' : 'admin';
    
    connection.query('UPDATE users SET role = ? WHERE id = ?', [newRole, userId], (error, results) => {
        if (error) {
            console.error('Error updating user role:', error);
            req.flash('error', 'Failed to update user role');
        } else {
            req.flash('success', `User role updated to ${newRole} successfully`);
        }
        res.redirect('/admin/dashboard');
    });
});

app.post('/admin/delete-user', checkAuthenticated, checkAdmin, (req, res) => {
    const { userId } = req.body;
    
    // Prevent admin from deleting themselves
    if (parseInt(userId) === req.session.user.userId) {
        req.flash('error', 'You cannot delete your own account');
        return res.redirect('/admin/dashboard');
    }
    
    // First get user info for confirmation message
    connection.query('SELECT username FROM users WHERE id = ?', [userId], (error, results) => {
        if (error || results.length === 0) {
            console.error('Error fetching user:', error);
            req.flash('error', 'User not found');
            return res.redirect('/admin/dashboard');
        }
        
        const username = results[0].username;
        
        // Delete the user
        connection.query('DELETE FROM users WHERE id = ?', [userId], (deleteError, deleteResults) => {
            if (deleteError) {
                console.error('Error deleting user:', deleteError);
                req.flash('error', 'Failed to delete user');
            } else {
                req.flash('success', `User "${username}" has been deleted successfully`);
            }
            res.redirect('/admin/dashboard');
        });
    });
});

// fines cart API endpoints (namespaced to avoid colliding with product cart)
app.post('/fines/cart/add', checkAuthenticated, CartItemsController.add);
app.post('/fines/cart/remove', checkAuthenticated, CartItemsController.remove);
app.post('/fines/cart/clear', checkAuthenticated, CartItemsController.clear);
app.get('/fines/cart', checkAuthenticated, CartItemsController.list);

// ======= Support/Feedback System Routes =======
// Delete support ticket (user or admin)
app.post('/support/delete', checkAuthenticated, (req, res) => {
    const ticketId = req.body.ticketId;
    const userId = req.session.user.userId;
    const isAdmin = req.session.user.role === 'admin';

    // Only allow delete if admin or ticket owner
    connection.query('SELECT userId FROM support_tickets WHERE id = ?', [ticketId], (err, results) => {
        if (err || results.length === 0) {
            req.flash('error', 'Ticket not found');
            return isAdmin ? res.redirect('/admin/support') : res.redirect('/support');
        }
        const ownerId = results[0].userId;
        if (isAdmin || ownerId === userId) {
            connection.query('DELETE FROM support_tickets WHERE id = ?', [ticketId], (delErr) => {
                if (delErr) {
                    req.flash('error', 'Failed to delete ticket');
                } else {
                    req.flash('success', 'Support ticket deleted successfully');
                }
                return isAdmin ? res.redirect('/admin/support') : res.redirect('/support');
            });
        } else {
            req.flash('error', 'You do not have permission to delete this ticket');
            return res.redirect('/support');
        }
    });
});
// User support page
app.get('/support', checkAuthenticated, (req, res) => {
    const userId = req.session.user.userId;
    
    // Get user's support tickets
    connection.query(
        'SELECT * FROM support_tickets WHERE userId = ? ORDER BY created_at DESC',
        [userId],
        (error, tickets) => {
            if (error) {
                console.error('Error fetching support tickets:', error);
                tickets = [];
            }
            res.render('support/user', {
                user: req.session.user,
                tickets: tickets || [],
                messages: { error: req.flash('error'), success: req.flash('success') }
            });
        }
    );
});

// Submit support ticket
app.post('/support/submit', checkAuthenticated, (req, res) => {
    const { subject, message, priority } = req.body;
    const userId = req.session.user.userId;
    const username = req.session.user.name;
    const email = req.session.user.email;
    
    if (!subject || !message || !priority) {
        req.flash('error', 'All fields are required');
        return res.redirect('/support');
    }
    
    const sql = 'INSERT INTO support_tickets (userId, username, email, subject, message, priority) VALUES (?, ?, ?, ?, ?, ?)';
    connection.query(sql, [userId, username, email, subject, message, priority], (error, results) => {
        if (error) {
            console.error('Error submitting support ticket:', error);
            req.flash('error', 'Failed to submit support ticket');
        } else {
            req.flash('success', 'Support ticket submitted successfully! We will respond soon.');
        }
        res.redirect('/support');
    });
});

// Admin view all support tickets
app.get('/admin/support', checkAuthenticated, checkAdmin, (req, res) => {
    // Get all support tickets
    connection.query(
        'SELECT * FROM support_tickets ORDER BY created_at DESC',
        (error, tickets) => {
            if (error) {
                console.error('Error fetching support tickets:', error);
                return res.status(500).send('Error fetching support tickets');
            }
            
            // Calculate statistics
            const stats = {
                total: tickets.length,
                open: tickets.filter(t => t.status === 'open').length,
                inProgress: tickets.filter(t => t.status === 'in-progress').length,
                resolved: tickets.filter(t => t.status === 'resolved').length
            };
            
            res.render('support/admin', {
                user: req.session.user,
                tickets: tickets || [],
                stats: stats,
                messages: { error: req.flash('error'), success: req.flash('success') }
            });
        }
    );
});

// Admin respond to support ticket
app.post('/admin/support/respond', checkAuthenticated, checkAdmin, (req, res) => {
    const { ticketId, response, status } = req.body;
    
    let sql, params;
    if (response && response.trim()) {
        // Update both response and status
        sql = 'UPDATE support_tickets SET admin_response = ?, status = ?, updated_at = NOW() WHERE id = ?';
        params = [response.trim(), status, ticketId];
    } else {
        // Update only status
        sql = 'UPDATE support_tickets SET status = ?, updated_at = NOW() WHERE id = ?';
        params = [status, ticketId];
    }
    
    connection.query(sql, params, (error, results) => {
        if (error) {
            console.error('Error updating support ticket:', error);
            req.flash('error', 'Failed to update support ticket');
        } else {
            req.flash('success', 'Support ticket updated successfully');
        }
        res.redirect('/admin/support');
    });
});

app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/');
});

app.get('/product/:id', checkAuthenticated, (req, res) => {
  // Extract the product ID from the request parameters
  const productId = req.params.id;

  // Fetch data from MySQL based on the product ID
  connection.query('SELECT * FROM products WHERE id = ?', [productId], (error, results) => {
      if (error) throw error;

      // Check if any product with the given ID was found
      if (results.length > 0) {
          // Render HTML page with the product data
          res.render('products/show', { product: results[0], user: req.session.user  });
      } else {
          // If no product with the given ID was found, render a 404 page or handle it accordingly
          res.status(404).send('Product not found');
      }
  });
});

app.get('/addProduct', checkAuthenticated, checkAdmin, (req, res) => {
    res.render('products/add', {user: req.session.user } ); 
});

app.post('/addProduct', upload.single('image'),  (req, res) => {
    // Extract product data from the request body
    const { name, quantity, price, category} = req.body;
    let image;
    if (req.file) {
        image = req.file.filename; // Save only the filename
    } else {
        image = null;
    }

    const sql = 'INSERT INTO products (productName, quantity, price, image, category) VALUES (?, ?, ?, ?, ?)';
    // Insert the new product into the database
    connection.query(sql , [name, quantity, price, image, category || null], (error, results) => {
        if (error) {
            // Handle any error that occurs during the database operation
            console.error("Error adding product:", error);
            res.status(500).send('Error adding product');
        } else {
            // Send a success response
            res.redirect('/inventory');
        }
    });
});

app.get('/updateProduct/:id',checkAuthenticated, checkAdmin, (req,res) => {
    const productId = req.params.id;
    const sql = 'SELECT * FROM products WHERE id = ?';

    // Fetch data from MySQL based on the product ID
    connection.query(sql , [productId], (error, results) => {
        if (error) throw error;

        // Check if any product with the given ID was found
        if (results.length > 0) {
            // Render HTML page with the product data
            res.render('products/edit', { product: results[0] });
        } else {
            // If no product with the given ID was found, render a 404 page or handle it accordingly
            res.status(404).send('Product not found');
        }
    });
});

app.post('/updateProduct/:id', upload.single('image'), (req, res) => {
    const productId = req.params.id;
    // Extract product data from the request body
    const { name, quantity, price, category } = req.body;
    let image  = req.body.currentImage; //retrieve current image filename
    if (req.file) { //if new image is uploaded
        image = req.file.filename; // set image to be new image filename
    } 

    const sql = 'UPDATE products SET productName = ? , quantity = ?, price = ?, image =?, category = ? WHERE id = ?';
    // Insert the new product into the database
    connection.query(sql, [name, quantity, price, image, category || null, productId], (error, results) => {
        if (error) {
            // Handle any error that occurs during the database operation
            console.error("Error updating product:", error);
            res.status(500).send('Error updating product');
        } else {
            // Send a success response
            res.redirect('/inventory');
        }
    });
});

app.get('/deleteProduct/:id', checkAuthenticated, checkAdmin, (req, res) => {
    const productId = req.params.id;

    connection.query('DELETE FROM products WHERE id = ?', [productId], (error, results) => {
        if (error) {
            // Handle any error that occurs during the database operation
            console.error("Error deleting product:", error);
            res.status(500).send('Error deleting product');
        } else {
            // Send a success response
            req.flash('success', 'Product deleted successfully');
            res.redirect('/inventory');
        }
    });
});

// ======= Checkout route =======
app.post('/checkout', checkAuthenticated, (req, res) => {
    const cart = req.session.cart || [];

    if (cart.length === 0) {
        req.flash('error', 'Your cart is empty');
        return res.redirect('/cart');
    }

    // Calculate totals
    let subtotal = 0;
    for (let item of cart) {
        subtotal += item.price * item.quantity;
    }
    const tax = subtotal * 0.1;
    const total = subtotal + tax;

    // Whether customer requested an e-receipt
    const wantsReceipt = !!(req.body && (req.body.sendReceipt === '1' || req.body.sendReceipt === 'on' || req.body.sendReceipt === 'true'));

    // Use a pooled connection and run a transaction on that connection
    connection.getConnection((getErr, conn) => {
        if (getErr) {
            console.error('Could not get DB connection from pool:', getErr);
            req.flash('error', 'Server error');
            return res.redirect('/cart');
        }

        conn.beginTransaction((txErr) => {
            if (txErr) {
                console.error('Could not start transaction:', txErr);
                conn.release();
                req.flash('error', 'Server error');
                return res.redirect('/cart');
            }

            // Process items sequentially to avoid race conditions
            let idx = 0;
            const failures = [];

            function processNext() {
                if (idx >= cart.length) {
                    // All updates attempted
                    if (failures.length > 0) {
                        // rollback
                        return conn.rollback(() => {
                            conn.release();
                            req.flash('error', failures.join('; '));
                            return res.redirect('/cart');
                        });
                    }

                    // commit
                    return conn.commit((commitErr) => {
                        if (commitErr) {
                            console.error('Commit error:', commitErr);
                            return conn.rollback(() => {
                                conn.release();
                                req.flash('error', 'Server error during order processing');
                                return res.redirect('/cart');
                            });
                        }

                        // Store order details and clear cart
                        const orderId = 'ORD-' + Date.now();
                        req.session.lastOrder = {
                            items: cart,
                            subtotal: subtotal,
                            tax: tax,
                            total: total,
                            orderDate: new Date(),
                            orderId: orderId
                        };
                        
                        // Save order to database
                        const orderSql = 'INSERT INTO orders (orderId, userId, subtotal, tax, total, orderDate) VALUES (?, ?, ?, ?, ?, ?)';
                        conn.query(orderSql, [orderId, req.session.user.userId, subtotal, tax, total, new Date()], (orderErr) => {
                            if (orderErr) {
                                console.error('Error saving order:', orderErr);
                            } else {
                                // Save order items
                                const itemsSql = 'INSERT INTO order_items (orderId, productId, productName, quantity, price) VALUES ?';
                                const itemsValues = cart.map(item => [orderId, item.id, item.productName, item.quantity, item.price]);
                                conn.query(itemsSql, [itemsValues], (itemsErr) => {
                                    if (itemsErr) {
                                        console.error('Error saving order items:', itemsErr);
                                    }
                                });
                            }
                        });
                        
                        // keep a per-session history of orders
                        if (!req.session.orders) req.session.orders = [];
                        req.session.orders.push(req.session.lastOrder);
                        req.session.cart = [];
                        conn.release();
                        
                        // Send e-receipt to customer email only if they requested it
                        if (wantsReceipt && req.session.user && req.session.user.email) {
                            emailService.sendEReceipt(
                                req.session.user.email,
                                req.session.lastOrder.orderId,
                                cart,
                                subtotal,
                                tax,
                                total
                            ).then(result => {
                                if (result.success) {
                                    console.log('E-receipt sent successfully');
                                } else {
                                    console.warn('E-receipt sending failed:', result.message);
                                }
                            }).catch(err => console.warn('E-receipt error:', err));
                        }
                        
                        return res.redirect('/order-confirmation');
                    });
                }

                const item = cart[idx];
                // safe update: only decrement if enough stock remains
                const sql = 'UPDATE products SET quantity = quantity - ? WHERE id = ? AND quantity >= ?';
                conn.query(sql, [item.quantity, item.id, item.quantity], (err, result) => {
                    if (err) {
                        console.error('Error updating product stock:', err);
                        failures.push('Server error updating stock');
                        idx++;
                        return processNext();
                    }

                    if (result.affectedRows === 0) {
                        // fetch current quantity and product name to provide helpful message
                        conn.query('SELECT productName, quantity FROM products WHERE id = ?', [item.id], (qErr, rows) => {
                            if (qErr) {
                                console.error('Error fetching product info:', qErr);
                                failures.push(`Insufficient stock for an item (could not read availability)`);
                            } else if (rows.length > 0) {
                                const row = rows[0];
                                failures.push(`${row.productName} has only ${row.quantity} available`);
                            } else {
                                failures.push('An item in your cart is no longer available');
                            }
                            idx++;
                            processNext();
                        });
                    } else {
                        idx++;
                        processNext();
                    }
                });
            }

            processNext();
        });
    });
});

app.get('/order-confirmation', checkAuthenticated, (req, res) => {
    const order = req.session.lastOrder;
    
    if (!order) {
        req.flash('error', 'No order found');
        return res.redirect('/shop');
    }

    res.render('orders/confirmation', { order, user: req.session.user });
});

// Test email route - sends a test e-receipt to provided 'to' query or to logged-in user's email
app.get('/test-email', checkAuthenticated, async (req, res) => {
    const to = req.query.to || (req.session.user && req.session.user.email);
    if (!to) return res.status(400).json({ success: false, message: 'No recipient specified' });

    // Use lastOrder if available, otherwise construct a sample order
    const order = req.session.lastOrder || {
        orderId: 'TEST-' + Date.now(),
        items: [{ productName: 'Sample Product', quantity: 1, price: 9.99 }],
        subtotal: 9.99,
        tax: 0.999,
        total: 10.989
    };

    try {
        const result = await emailService.sendEReceipt(to, order.orderId, order.items, order.subtotal, order.tax, order.total);
        return res.json(result);
    } catch (err) {
        console.error('Test email error:', err);
        return res.status(500).json({ success: false, message: 'Failed to send test email' });
    }
});

// Resend receipt for the last order (used by order confirmation page)
app.post('/resend-receipt', checkAuthenticated, async (req, res) => {
    // Support resending by orderId (from session orders) or fallback to lastOrder
    const orderId = req.body && req.body.orderId;
    let order = null;
    if (orderId && req.session.orders) {
        order = req.session.orders.find(o => String(o.orderId) === String(orderId));
    }
    if (!order) order = req.session.lastOrder;
    const to = (req.session.user && req.session.user.email) || req.body.to;

    if (!order) return res.status(400).json({ success: false, message: 'No order to resend' });
    if (!to) return res.status(400).json({ success: false, message: 'No recipient email' });

    try {
        const result = await emailService.sendEReceipt(to, order.orderId, order.items, order.subtotal, order.tax, order.total);
        return res.json(result);
    } catch (err) {
        console.error('Resend receipt error:', err);
        return res.status(500).json({ success: false, message: 'Failed to resend receipt' });
    }
});

// View user's orders stored in database
app.get('/orders', checkAuthenticated, (req, res) => {
    const sql = `
        SELECT o.orderId, o.subtotal, o.tax, o.total, o.orderDate,
               oi.productId, oi.productName, oi.quantity, oi.price
        FROM orders o
        LEFT JOIN order_items oi ON o.orderId = oi.orderId
        WHERE o.userId = ?
        ORDER BY o.orderDate DESC
    `;
    
    db.query(sql, [req.session.user.userId], (err, results) => {
        if (err) {
            console.error('Error fetching orders:', err);
            req.flash('error', 'Error loading orders');
            return res.redirect('/');
        }
        
        // Group items by orderId
        const ordersMap = {};
        results.forEach(row => {
            if (!ordersMap[row.orderId]) {
                ordersMap[row.orderId] = {
                    orderId: row.orderId,
                    subtotal: row.subtotal,
                    tax: row.tax,
                    total: row.total,
                    orderDate: row.orderDate,
                    items: []
                };
            }
            if (row.productId) {
                ordersMap[row.orderId].items.push({
                    id: row.productId,
                    productName: row.productName,
                    quantity: row.quantity,
                    price: row.price
                });
            }
        });
        
        const orders = Object.values(ordersMap);
        res.render('orders/history', { orders, user: req.session.user });
    });
});

// Verify SMTP connection (dev endpoint)
app.get('/verify-email', async (req, res) => {
    try {
        await emailService.verifyTransporter();
        return res.json({ success: true, message: 'SMTP connection OK' });
    } catch (err) {
        console.error('SMTP verify error:', err);
        return res.status(500).json({ success: false, message: err.message || 'SMTP verify failed' });
    }
});

// 404 Error Handler - must be after all other routes
app.use((req, res, next) => {
    res.status(404).render('error', { 
        statusCode: 404, 
        message: 'Page Not Found',
        description: 'The page you are looking for does not exist.',
        user: req.session.user 
    });
});

// 500 Error Handler
app.use((err, req, res, next) => {
    console.error('Server error:', err);
    res.status(500).render('error', { 
        statusCode: 500, 
        message: 'Internal Server Error',
        description: 'Something went wrong on our end. Please try again later.',
        user: req.session.user 
    });
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}/`));
