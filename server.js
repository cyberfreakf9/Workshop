const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const JWT_SECRET = 'mehran_autos_secret_key_2026_change_this';

// ============ MIDDLEWARE ============
app.use(express.json({ limit: '50mb' }));
app.use(express.static('public'));

const dataDir = path.join(__dirname, 'data');
const backupDir = path.join(__dirname, 'backups');

if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });

// ============ DATA HELPERS ============
function readData(filename) {
    const filepath = path.join(dataDir, filename);
    if (!fs.existsSync(filepath)) return [];
    try {
        return JSON.parse(fs.readFileSync(filepath, 'utf8'));
    } catch (err) {
        console.error(`Error reading ${filename}:`, err);
        return [];
    }
}

function writeData(filename, data) {
    const filepath = path.join(dataDir, filename);
    try {
        // ✅ Direct write to avoid Windows file locking issues
        fs.writeFileSync(filepath, JSON.stringify(data, null, 2), 'utf8');
        console.log(`✅ Successfully saved ${filename}`);
        return true;
    } catch (err) {
        console.error(`❌ CRITICAL ERROR writing ${filename}:`, err.message);
        return false;
    }
}

// ============ SEED DATA ============
function seedData() {
    if (!fs.existsSync(path.join(dataDir, 'users.json'))) {
        const users = [
            { id: 'u1', username: 'admin', password: bcrypt.hashSync('admin', 10), role: 'admin', name: 'Administrator' },
            { id: 'u2', username: 'user', password: bcrypt.hashSync('user', 10), role: 'customer', name: 'John Smith', customerId: 'c1' },
            { id: 'u3', username: 'tech1', password: bcrypt.hashSync('tech1', 10), role: 'technician', name: 'Ahmed Khan', technicianId: 't1' },
            { id: 'u4', username: 'tech2', password: bcrypt.hashSync('tech2', 10), role: 'technician', name: 'Sara Riaz', technicianId: 't2' },
            { id: 'u5', username: 'tech3', password: bcrypt.hashSync('tech3', 10), role: 'technician', name: 'Bilal Ahmed', technicianId: 't3' },
            { id: 'u6', username: 'tech4', password: bcrypt.hashSync('tech4', 10), role: 'technician', name: 'Hamza Ali', technicianId: 't4' }
        ];
        writeData('users.json', users);
    }

    if (!fs.existsSync(path.join(dataDir, 'technicians.json'))) {
        const technicians = [
            { id: 't1', name: 'Ahmed Khan', role: 'Senior Mechanic', specialty: 'Engine & Mechanical', phone: '+923001234567', email: 'ahmed@autocare.com', username: 'tech1' },
            { id: 't2', name: 'Sara Riaz', role: 'Lead Technician', specialty: 'AC & Radiator', phone: '+923009876543', email: 'sara@autocare.com', username: 'tech2' },
            { id: 't3', name: 'Bilal Ahmed', role: 'Master Technician', specialty: 'Engine & Mechanical', phone: '+923001112233', email: 'bilal@autocare.com', username: 'tech3' },
            { id: 't4', name: 'Hamza Ali', role: 'Lead Electrician', specialty: 'Auto Electrician', phone: '+923004445566', email: 'hamza@autocare.com', username: 'tech4' }
        ];
        writeData('technicians.json', technicians);
    }

    if (!fs.existsSync(path.join(dataDir, 'customers.json'))) {
        const customers = [
            {
                id: 'c1', name: 'John Smith', phone: '+923001234567', email: 'john@email.com',
                cars: [
                    { id: 'car1', plate: 'ABC-1234', make: 'Toyota', model: 'Corolla', year: 2022, color: 'White', engine: 'Petrol', km: 45230, services: [
                        { id: 's1', type: 'Engine Oil Change', date: '2026-11-15', km: 45230, cost: 85, tech: 'Ahmed Khan', parts: 'Mobil 1 5W-30', warranty: 6, next: 55230, notes: '' }
                    ]},
                    { id: 'car2', plate: 'XYZ-5678', make: 'Honda', model: 'Civic', year: 2020, color: 'Black', engine: 'Petrol', km: 62500, services: [] }
                ]
            }
        ];
        writeData('customers.json', customers);
    }

    ['appointments.json', 'jobs.json', 'inventory.json'].forEach(file => {
        if (!fs.existsSync(path.join(dataDir, file))) {
            writeData(file, file === 'inventory.json' ? [
                { id: 'i1', name: 'Mobil 1 5W-30 (1L)', category: 'Engine Oil', stock: 45, price: 18, alert: 10 },
                { id: 'i2', name: 'Bosch Brake Pads', category: 'Brake Parts', stock: 12, price: 85, alert: 5 }
            ] : []);
        }
    });
}

// ============ AUTH MIDDLEWARE ============
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Access token required' });
    
    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ error: 'Invalid token' });
        req.user = user;
        next();
    });
}

function requireRole(...roles) {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({ error: 'Insufficient permissions' });
        }
        next();
    };
}

// ============ AUTH ROUTES ============
app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password required' });
    }

    const users = readData('users.json');
    const user = users.find(u => u.username.toLowerCase() === username.toLowerCase());

    if (!user || !bcrypt.compareSync(password, user.password)) {
        return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
        { 
            id: user.id, 
            username: user.username, 
            role: user.role, 
            name: user.name,
            customerId: user.customerId || null,
            technicianId: user.technicianId || null
        },
        JWT_SECRET, { expiresIn: '24h' }
    );

    res.json({
        token,
        user: {
            id: user.id,
            username: user.username,
            role: user.role,
            name: user.name,
            customerId: user.customerId,
            technicianId: user.technicianId
        }
    });
});

app.post('/api/auth/register', (req, res) => {
    console.log('📥 Registration attempt:', req.body.username);
    
    const { username, password, name, phone, whatsapp, email, address, cars } = req.body;

    // 1. Validation
    if (!username || !password || !name || !phone) {
        return res.status(400).json({ error: 'Name, Phone, Username, and Password are required' });
    }
    if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }

    const users = readData('users.json');
    
    // 2. Check if username exists
    if (users.some(u => u.username.toLowerCase() === username.toLowerCase().trim())) {
        return res.status(400).json({ error: 'Username already taken. Please choose another.' });
    }

    // 3. Create IDs
    const newUserId = 'u' + Date.now();
    const newCustId = 'c' + Date.now();

    // 4. Create User Account
    const newUser = {
        id: newUserId,
        username: username.toLowerCase().trim(),
        password: bcrypt.hashSync(password, 10),
        role: 'customer',
        name: name,
        customerId: newCustId
    };
    users.push(newUser);
    
    // ✅ Check if save was successful
    const usersSaved = writeData('users.json', users);
    if (!usersSaved) {
        return res.status(500).json({ error: 'Server failed to save user data. Check terminal for errors.' });
    }

    // 5. Create Customer Profile with Cars
    const customers = readData('customers.json');
    const newCustomer = {
        id: newCustId,
        name: name,
        phone: phone,
        whatsapp: whatsapp || phone,
        email: email || '',
        address: address || '',
        registeredAt: new Date().toISOString(),
        cars: (cars || []).map((plate, index) => ({
            id: 'car' + Date.now() + index,
            plate: plate.toUpperCase().trim(),
            make: 'Unknown',
            model: 'Unknown',
            year: new Date().getFullYear(),
            color: 'N/A',
            engine: 'Petrol',
            km: 0,
            services: []
        }))
    };
    customers.push(newCustomer);

    // ✅ Check if save was successful
    const customersSaved = writeData('customers.json', customers);
    if (!customersSaved) {
        return res.status(500).json({ error: 'Server failed to save customer data. Check terminal for errors.' });
    }

    console.log('✅ Registration successful for:', username);
    res.json({ success: true, message: 'Registration successful! Please login.' });
});

app.put('/api/auth/change-password', authenticateToken, (req, res) => {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
        return res.status(400).json({ error: 'Both passwords required' });
    }
    if (newPassword.length < 4) {
        return res.status(400).json({ error: 'Password must be at least 4 characters' });
    }
    
    const users = readData('users.json');
    const userIndex = users.findIndex(u => u.id === req.user.id);
    if (userIndex === -1) return res.status(404).json({ error: 'User not found' });
    
    if (!bcrypt.compareSync(currentPassword, users[userIndex].password)) {
        return res.status(401).json({ error: 'Current password is incorrect' });
    }
    
    users[userIndex].password = bcrypt.hashSync(newPassword, 10);
    writeData('users.json', users);
    res.json({ success: true, message: 'Password changed successfully' });
});

// ============ APPOINTMENTS ============
app.get('/api/appointments', authenticateToken, requireRole('admin', 'technician'), (req, res) => {
    res.json(readData('appointments.json'));
});

app.post('/api/appointments', (req, res) => {
    const appointments = readData('appointments.json');
    const newAppt = {
        id: 'b' + Date.now(),
        ...req.body,
        status: 'pending',
        createdAt: new Date().toISOString()
    };
    appointments.push(newAppt);
    writeData('appointments.json', appointments);
    res.status(201).json(newAppt);
});

// ✅ Allow Admin AND Technician to update appointment status
// ✅ Allow Admin AND Technician to update appointment
// ✅ Allow Admin AND Technician to update appointment
// ✅ Allow Admin AND Technician to update appointment
app.put('/api/appointments/:id', authenticateToken, requireRole('admin', 'technician'), (req, res) => {
    const appointments = readData('appointments.json');
    const index = appointments.findIndex(a => a.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: 'Not found' });
    
    const oldStatus = appointments[index].status;
    const appt = appointments[index];

    // ✅ Allow updating Cost, Service, and Description
    if (req.body.cost !== undefined) appointments[index].cost = parseFloat(req.body.cost) || 0;
    if (req.body.service) appointments[index].service = req.body.service;
    if (req.body.description) appointments[index].description = req.body.description;
    if (req.body.status) appointments[index].status = req.body.status;

    // ✅ IF MARKED COMPLETED DIRECTLY
    if (req.body.status === 'completed' && oldStatus !== 'completed') {
        const jobs = readData('jobs.json');
        const technicians = readData('technicians.json');
        const existingJob = jobs.find(j => j.appointmentId === req.params.id);
        
        if (!existingJob) {
            let techName = 'Admin';
            let techId = null;
            if (req.user.role === 'technician') {
                const tech = technicians.find(t => t.id === req.user.technicianId);
                if (tech) { techName = tech.name; techId = tech.id; }
            }

            jobs.push({
                id: 'j' + Date.now(),
                appointmentId: req.params.id,
                customer: appt.name,
                plate: appt.plate,
                phone: appt.phone,
                service: appt.service,
                techId: techId,
                tech: techName,
                status: 'completed',
                cost: appt.cost || 0, // ✅ USE APPOINTMENT COST
                notes: appt.description,
                completedAt: new Date().toISOString(),
                createdAt: new Date().toISOString()
            });
            writeData('jobs.json', jobs);
        }
        appointments.splice(index, 1);
        writeData('appointments.json', appointments);
        return res.json({ success: true, message: 'Moved to Job History' });
    }

    // ✅ IF CONFIRMED: Create a Job entry
    if (req.body.status === 'confirmed' && oldStatus !== 'confirmed') {
        const jobs = readData('jobs.json');
        const exists = jobs.find(j => j.appointmentId === req.params.id);
        
        if (!exists) {
            const technicians = readData('technicians.json');
            const tech = technicians.find(t => t.id === req.user.technicianId);
            
            jobs.push({
                id: 'j' + Date.now(),
                appointmentId: req.params.id,
                customer: appt.name,
                plate: appt.plate,
                phone: appt.phone,
                service: appt.service,
                techId: req.user.technicianId,
                tech: tech ? tech.name : 'Unknown',
                status: 'pending',
                cost: appt.cost || 0, // ✅ USE APPOINTMENT COST
                notes: appt.description,
                createdAt: new Date().toISOString()
            });
            writeData('jobs.json', jobs);
        }
    }
    
    writeData('appointments.json', appointments);
    res.json(appointments[index]);
});
app.delete('/api/appointments/:id', authenticateToken, requireRole('admin'), (req, res) => {
    let appointments = readData('appointments.json');
    appointments = appointments.filter(a => a.id !== req.params.id);
    writeData('appointments.json', appointments);
    res.json({ success: true });
});

// ============ CUSTOMERS ============
app.get('/api/customers', authenticateToken, requireRole('admin'), (req, res) => {
    res.json(readData('customers.json'));
});

app.get('/api/customers/plate/:plate', authenticateToken, requireRole('admin'), (req, res) => {
    const customers = readData('customers.json');
    const plate = req.params.plate.toUpperCase();
    for (const customer of customers) {
        for (const car of customer.cars) {
            if (car.plate.toUpperCase() === plate) {
                return res.json({ customer, car });
            }
        }
    }
    res.status(404).json({ error: 'Not found' });
});

app.get('/api/customers/me', authenticateToken, requireRole('customer'), (req, res) => {
    const customers = readData('customers.json');
    const customer = customers.find(c => c.id === req.user.customerId);
    if (!customer) return res.status(404).json({ error: 'Not found' });
    res.json(customer);
});

app.post('/api/customers', authenticateToken, requireRole('admin'), (req, res) => {
    const customers = readData('customers.json');
    const newCustomer = { id: 'c' + Date.now(), ...req.body, cars: req.body.cars || [] };
    customers.push(newCustomer);
    writeData('customers.json', customers);
    res.status(201).json(newCustomer);
});

app.put('/api/customers/:id', authenticateToken, requireRole('admin'), (req, res) => {
    const customers = readData('customers.json');
    const index = customers.findIndex(c => c.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: 'Not found' });
    customers[index] = { ...customers[index], ...req.body };
    writeData('customers.json', customers);
    res.json(customers[index]);
});

app.delete('/api/customers/:id', authenticateToken, requireRole('admin'), (req, res) => {
    let customers = readData('customers.json');
    const customer = customers.find(c => c.id === req.params.id);
    if (!customer) return res.status(404).json({ error: 'Not found' });
    
    customers = customers.filter(c => c.id !== req.params.id);
    writeData('customers.json', customers);
    
    let users = readData('users.json');
    users = users.filter(u => u.customerId !== req.params.id);
    writeData('users.json', users);
    
    res.json({ success: true });
});

// ============ CARS ============
app.post('/api/customers/:customerId/cars', authenticateToken, (req, res) => {
    const customers = readData('customers.json');
    const customer = customers.find(c => c.id === req.params.customerId);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });
    
    const newCar = { id: 'car' + Date.now(), ...req.body, services: [] };
    customer.cars.push(newCar);
    writeData('customers.json', customers);
    res.status(201).json(newCar);
});

app.put('/api/customers/:customerId/cars/:carId', authenticateToken, (req, res) => {
    const customers = readData('customers.json');
    const customer = customers.find(c => c.id === req.params.customerId);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });
    
    const carIndex = customer.cars.findIndex(c => c.id === req.params.carId);
    if (carIndex === -1) return res.status(404).json({ error: 'Car not found' });
    
    const services = customer.cars[carIndex].services;
    customer.cars[carIndex] = { ...customer.cars[carIndex], ...req.body, services };
    writeData('customers.json', customers);
    res.json(customer.cars[carIndex]);
});

app.delete('/api/customers/:customerId/cars/:carId', authenticateToken, (req, res) => {
    const customers = readData('customers.json');
    const customer = customers.find(c => c.id === req.params.customerId);
    if (!customer) return res.status(404).json({ error: 'Not found' });
    customer.cars = customer.cars.filter(c => c.id !== req.params.carId);
    writeData('customers.json', customers);
    res.json({ success: true });
});

// ============ SERVICES ============
app.post('/api/customers/:customerId/cars/:carId/services', authenticateToken, (req, res) => {
    const customers = readData('customers.json');
    const customer = customers.find(c => c.id === req.params.customerId);
    if (!customer) return res.status(404).json({ error: 'Not found' });
    const car = customer.cars.find(c => c.id === req.params.carId);
    if (!car) return res.status(404).json({ error: 'Car not found' });
    
    const newService = { id: 's' + Date.now(), ...req.body };
    car.services.push(newService);
    car.km = req.body.km || car.km;
    writeData('customers.json', customers);
    res.status(201).json(newService);
});

app.put('/api/customers/:customerId/cars/:carId/services/:serviceId', authenticateToken, (req, res) => {
    const customers = readData('customers.json');
    const customer = customers.find(c => c.id === req.params.customerId);
    if (!customer) return res.status(404).json({ error: 'Not found' });
    const car = customer.cars.find(c => c.id === req.params.carId);
    if (!car) return res.status(404).json({ error: 'Car not found' });
    
    const serviceIndex = car.services.findIndex(s => s.id === req.params.serviceId);
    if (serviceIndex === -1) return res.status(404).json({ error: 'Service not found' });
    
    car.services[serviceIndex] = { ...car.services[serviceIndex], ...req.body };
    writeData('customers.json', customers);
    res.json(car.services[serviceIndex]);
});

app.delete('/api/customers/:customerId/cars/:carId/services/:serviceId', authenticateToken, (req, res) => {
    const customers = readData('customers.json');
    const customer = customers.find(c => c.id === req.params.customerId);
    if (!customer) return res.status(404).json({ error: 'Not found' });
    const car = customer.cars.find(c => c.id === req.params.carId);
    if (!car) return res.status(404).json({ error: 'Car not found' });
    car.services = car.services.filter(s => s.id !== req.params.serviceId);
    writeData('customers.json', customers);
    res.json({ success: true });
});

// ============ JOBS ============
app.get('/api/jobs', authenticateToken, requireRole('admin'), (req, res) => {
    res.json(readData('jobs.json'));
});

app.get('/api/jobs/my', authenticateToken, requireRole('technician'), (req, res) => {
    const jobs = readData('jobs.json');
    res.json(jobs.filter(j => j.techId === req.user.technicianId));
});

app.post('/api/jobs', authenticateToken, requireRole('admin'), (req, res) => {
    const jobs = readData('jobs.json');
    const technicians = readData('technicians.json');
    const tech = technicians.find(t => t.id === req.body.techId);
    const newJob = {
        id: 'j' + Date.now(),
        ...req.body,
        tech: tech ? tech.name : 'Unassigned',
        status: 'pending',
        createdAt: new Date().toISOString()
    };
    jobs.push(newJob);
    writeData('jobs.json', jobs);
    res.status(201).json(newJob);
});

// ✅ Allow Technician to update their own jobs
// ✅ Allow Technician to update their own jobs
// ✅ Allow Technician to update their own jobs
app.put('/api/jobs/:id', authenticateToken, (req, res) => {
    const jobs = readData('jobs.json');
    const index = jobs.findIndex(j => j.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: 'Not found' });
    
    // Security: Only admin or the assigned tech can edit
    if (req.user.role === 'technician' && jobs[index].techId !== req.user.technicianId) {
        return res.status(403).json({ error: 'Not authorized' });
    }

    const oldStatus = jobs[index].status;
    jobs[index] = { ...jobs[index], ...req.body, updatedAt: new Date().toISOString() };
    
    // ✅ IF COMPLETED: Update linked Appointment AND add to Customer History
    if (req.body.status === 'completed' && oldStatus !== 'completed') {
        jobs[index].completedAt = new Date().toISOString();
        jobs[index].actualCost = req.body.actualCost || jobs[index].cost;
        
        // 1. Delete the appointment
        if (jobs[index].appointmentId) {
            let appointments = readData('appointments.json');
            appointments = appointments.filter(a => a.id !== jobs[index].appointmentId);
            writeData('appointments.json', appointments);
        }

        // 2. ✅ ADD TO CUSTOMER SERVICE HISTORY
        const job = jobs[index];
        const customers = readData('customers.json');
        
        // Find customer by name (case-insensitive)
        let customer = customers.find(c => c.name.toLowerCase() === job.customer.toLowerCase());
        
        // If customer doesn't exist in database yet, create them automatically
        if (!customer) {
            customer = { 
                id: 'c' + Date.now(), 
                name: job.customer, 
                phone: job.phone || '', 
                email: '',
                cars: [] 
            };
            customers.push(customer);
        }

        // Find car by plate number
        let car = customer.cars.find(c => c.plate.toUpperCase() === job.plate.toUpperCase());
        
        // If car isn't in their profile yet, add it automatically
        if (!car) {
            car = { 
                id: 'car' + Date.now(), 
                plate: job.plate.toUpperCase(), 
                make: 'Unknown', 
                model: 'Unknown', 
                year: new Date().getFullYear(), 
                km: 0, 
                services: [] 
            };
            customer.cars.push(car);
        }

        // Create the service record
        const newService = {
            id: 's' + Date.now(),
            type: job.service,
            date: jobs[index].completedAt ? jobs[index].completedAt.split('T')[0] : new Date().toISOString().split('T')[0],
            km: job.km || car.km || 0,
            cost: jobs[index].actualCost || job.cost || 0,
            tech: job.tech,
            parts: job.partsUsed || '',
            warranty: 0,
            next: 0,
            notes: job.notes || 'Completed via appointment booking'
        };

        // Add to car's history
        car.services.push(newService);
        writeData('customers.json', customers);
    }
    
    writeData('jobs.json', jobs);
    res.json(jobs[index]);
});
// ✅ Allow Technician to delete their own jobs
app.delete('/api/jobs/:id', authenticateToken, (req, res) => {
    const jobs = readData('jobs.json');
    const jobIndex = jobs.findIndex(j => j.id === req.params.id);
    if (jobIndex === -1) return res.status(404).json({ error: 'Not found' });
    
    const job = jobs[jobIndex];
    // Security check
    if (req.user.role !== 'admin' && job.techId !== req.user.technicianId) {
        return res.status(403).json({ error: 'Not authorized' });
    }

    // ✅ Delete the linked Appointment as well
    if (job.appointmentId) {
        let appointments = readData('appointments.json');
        appointments = appointments.filter(a => a.id !== job.appointmentId);
        writeData('appointments.json', appointments);
    }

    jobs.splice(jobIndex, 1);
    writeData('jobs.json', jobs);
    res.json({ success: true });
});

// ============ TECHNICIANS ============
app.get('/api/technicians', authenticateToken, requireRole('admin'), (req, res) => {
    res.json(readData('technicians.json'));
});

app.get('/api/technicians/public', (req, res) => {
    const technicians = readData('technicians.json');
    const publicTechs = technicians.map(t => ({
        id: t.id,
        name: t.name,
        role: t.role,
        specialty: t.specialty,
        phone: t.phone
    }));
    res.json(publicTechs);
});

app.get('/api/technicians/me', authenticateToken, requireRole('technician'), (req, res) => {
    const technicians = readData('technicians.json');
    const tech = technicians.find(t => t.id === req.user.technicianId);
    if (!tech) return res.status(404).json({ error: 'Not found' });
    res.json(tech);
});

app.post('/api/technicians', authenticateToken, requireRole('admin'), (req, res) => {
    const technicians = readData('technicians.json');
    const users = readData('users.json');
    if (users.some(u => u.username === req.body.username)) {
        return res.status(400).json({ error: 'Username already exists' });
    }
    const newTech = { id: 't' + Date.now(), ...req.body };
    technicians.push(newTech);
    writeData('technicians.json', technicians);
    
    const newUser = {
        id: 'u' + Date.now(),
        username: req.body.username,
        password: bcrypt.hashSync(req.body.password, 10),
        role: 'technician',
        name: req.body.name,
        technicianId: newTech.id
    };
    users.push(newUser);
    writeData('users.json', users);
    res.status(201).json(newTech);
});

app.put('/api/technicians/:id', authenticateToken, requireRole('admin'), (req, res) => {
    const technicians = readData('technicians.json');
    const index = technicians.findIndex(t => t.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: 'Not found' });
    
    const { username, password, ...updates } = req.body;
    technicians[index] = { ...technicians[index], ...updates };
    writeData('technicians.json', technicians);
    
    if (updates.name) {
        const users = readData('users.json');
        const userIndex = users.findIndex(u => u.technicianId === req.params.id);
        if (userIndex !== -1) {
            users[userIndex].name = updates.name;
            writeData('users.json', users);
        }
    }
    
    res.json(technicians[index]);
});

app.delete('/api/technicians/:id', authenticateToken, requireRole('admin'), (req, res) => {
    let technicians = readData('technicians.json');
    technicians = technicians.filter(t => t.id !== req.params.id);
    writeData('technicians.json', technicians);
    
    let users = readData('users.json');
    users = users.filter(u => u.technicianId !== req.params.id);
    writeData('users.json', users);
    res.json({ success: true });
});

// ============ INVENTORY ============
app.get('/api/inventory', authenticateToken, requireRole('admin'), (req, res) => {
    res.json(readData('inventory.json'));
});

app.post('/api/inventory', authenticateToken, requireRole('admin'), (req, res) => {
    const inventory = readData('inventory.json');
    const newItem = { id: 'i' + Date.now(), ...req.body };
    inventory.push(newItem);
    writeData('inventory.json', inventory);
    res.status(201).json(newItem);
});

app.put('/api/inventory/:id', authenticateToken, requireRole('admin'), (req, res) => {
    const inventory = readData('inventory.json');
    const index = inventory.findIndex(i => i.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: 'Not found' });
    inventory[index] = { ...inventory[index], ...req.body };
    writeData('inventory.json', inventory);
    res.json(inventory[index]);
});

app.delete('/api/inventory/:id', authenticateToken, requireRole('admin'), (req, res) => {
    let inventory = readData('inventory.json');
    inventory = inventory.filter(i => i.id !== req.params.id);
    writeData('inventory.json', inventory);
    res.json({ success: true });
});

// ============ BACKUP & RESTORE ============
app.get('/api/backup', authenticateToken, requireRole('admin'), (req, res) => {
    const allData = {
        users: readData('users.json'),
        customers: readData('customers.json'),
        appointments: readData('appointments.json'),
        jobs: readData('jobs.json'),
        technicians: readData('technicians.json'),
        inventory: readData('inventory.json'),
        backupDate: new Date().toISOString(),
        version: '1.0'
    };
    
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFile = path.join(backupDir, `manual-backup-${timestamp}.json`);
    fs.writeFileSync(backupFile, JSON.stringify(allData, null, 2));
    
    res.json(allData);
});

app.post('/api/restore', authenticateToken, requireRole('admin'), (req, res) => {
    const backupData = req.body;
    
    if (!backupData.customers || !backupData.technicians) {
        return res.status(400).json({ error: 'Invalid backup file format' });
    }
    
    const safetyTimestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const safetyBackup = path.join(backupDir, `pre-restore-${safetyTimestamp}.json`);
    const currentData = {
        users: readData('users.json'),
        customers: readData('customers.json'),
        appointments: readData('appointments.json'),
        jobs: readData('jobs.json'),
        technicians: readData('technicians.json'),
        inventory: readData('inventory.json'),
        backupDate: new Date().toISOString(),
        note: 'Auto-safety backup before restore'
    };
    fs.writeFileSync(safetyBackup, JSON.stringify(currentData, null, 2));
    
    if (backupData.users) writeData('users.json', backupData.users);
    if (backupData.customers) writeData('customers.json', backupData.customers);
    if (backupData.appointments) writeData('appointments.json', backupData.appointments);
    if (backupData.jobs) writeData('jobs.json', backupData.jobs);
    if (backupData.technicians) writeData('technicians.json', backupData.technicians);
    if (backupData.inventory) writeData('inventory.json', backupData.inventory);
    
    res.json({ 
        success: true, 
        message: 'Data restored successfully',
        safetyBackup: safetyBackup
    });
});

app.get('/api/backups', authenticateToken, requireRole('admin'), (req, res) => {
    const backups = fs.readdirSync(backupDir)
        .filter(f => f.endsWith('.json'))
        .map(f => {
            const stats = fs.statSync(path.join(backupDir, f));
            return {
                filename: f,
                size: stats.size,
                date: stats.mtime
            };
        })
        .sort((a, b) => new Date(b.date) - new Date(a.date));
    res.json(backups);
});

// ============ FALLBACK ============
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ============ START ============
seedData();

app.listen(PORT, () => {
    console.log('');
    console.log('╔════════════════════════════════════════════════════╗');
    console.log('║   🚗 AutoCare Pro - Mehran Autos Server           ║');
    console.log('║   ✅ Server: http://localhost:' + PORT + '                  ║');
    console.log('║   📁 Data: ./data/                                ║');
    console.log('║   💾 Backups: ./backups/                          ║');
    console.log('║   🔑 Logins: admin/admin, user/user, tech1/tech1  ║');
    console.log('╚════════════════════════════════════════════════════╝');
    console.log('');
});