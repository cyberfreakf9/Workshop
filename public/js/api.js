const API_BASE = '/api';

class AutoCareAPI {
    constructor() {
        this.token = localStorage.getItem('authToken');
        this.user = JSON.parse(localStorage.getItem('authUser') || 'null');
    }

    setAuth(token, user) {
        this.token = token;
        this.user = user;
        localStorage.setItem('authToken', token);
        localStorage.setItem('authUser', JSON.stringify(user));
    }

    clearAuth() {
        this.token = null;
        this.user = null;
        localStorage.removeItem('authToken');
        localStorage.removeItem('authUser');
    }

    isLoggedIn() { return !!this.token; }
    getCurrentUser() { return this.user; }

    async request(endpoint, options = {}) {
        const url = API_BASE + endpoint;
        const config = {
            headers: {
                'Content-Type': 'application/json',
                ...(this.token && { 'Authorization': `Bearer ${this.token}` })
            },
            ...options
        };
        if (config.body && typeof config.body === 'object') {
            config.body = JSON.stringify(config.body);
        }
        try {
            const response = await fetch(url, config);
            const data = await response.json();
            if (!response.ok) {
    // ✅ Only logout on 401 (invalid/expired token)
    // 403 = logged in but wrong role → just throw error, DON'T logout
    if (response.status === 401) {
    this.clearAuth();
    window.location.href = '/index.html';  // ✅ Redirect to home page
}
    // if (response.status === 401) {
    //     this.clearAuth();
    //     window.location.href = '/login.html';
    // }
    throw new Error(data.error || `Request failed (${response.status})`);
}
            // if (!response.ok) {
            //     if (response.status === 401 || response.status === 403) {
            //         this.clearAuth();
            //         window.location.href = '/login.html';
            //     }
            //     throw new Error(data.error || 'Request failed');
            // }
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    }

    // AUTH
    async login(username, password) {
        const data = await this.request('/auth/login', { method: 'POST', body: { username, password } });
        this.setAuth(data.token, data.user);
        return data;
    }
    logout() { this.clearAuth(); }
    
    // ✅ NEW: Change Password
    async changePassword(currentPassword, newPassword) {
        return await this.request('/auth/change-password', {
            method: 'PUT',
            body: { currentPassword, newPassword }
        });
    }

    // APPOINTMENTS
    async getAppointments() { return await this.request('/appointments'); }
    async createAppointment(data) { return await this.request('/appointments', { method: 'POST', body: data }); }
    async updateAppointment(id, data) { return await this.request(`/appointments/${id}`, { method: 'PUT', body: data }); }
    async deleteAppointment(id) { return await this.request(`/appointments/${id}`, { method: 'DELETE' }); }

    // CUSTOMERS
    async getCustomers() { return await this.request('/customers'); }
    async getCustomerByPlate(plate) { return await this.request(`/customers/plate/${plate}`); }
    async getMyCustomerData() { return await this.request('/customers/me'); }
    async createCustomer(data) { return await this.request('/customers', { method: 'POST', body: data }); }
    async updateCustomer(id, data) { return await this.request(`/customers/${id}`, { method: 'PUT', body: data }); }
    // ✅ NEW: Delete Customer
    async deleteCustomer(id) { return await this.request(`/customers/${id}`, { method: 'DELETE' }); }

    // CARS
    async addCar(customerId, data) { return await this.request(`/customers/${customerId}/cars`, { method: 'POST', body: data }); }
    // ✅ NEW: Edit Car
    async updateCar(customerId, carId, data) { return await this.request(`/customers/${customerId}/cars/${carId}`, { method: 'PUT', body: data }); }
    async deleteCar(customerId, carId) { return await this.request(`/customers/${customerId}/cars/${carId}`, { method: 'DELETE' }); }

    // SERVICES
    async addService(customerId, carId, data) { return await this.request(`/customers/${customerId}/cars/${carId}/services`, { method: 'POST', body: data }); }
    // ✅ NEW: Edit Service
    async updateService(customerId, carId, serviceId, data) { return await this.request(`/customers/${customerId}/cars/${carId}/services/${serviceId}`, { method: 'PUT', body: data }); }
    async deleteService(customerId, carId, serviceId) { return await this.request(`/customers/${customerId}/cars/${carId}/services/${serviceId}`, { method: 'DELETE' }); }

    // JOBS
    async getJobs() { return await this.request('/jobs'); }
    async getMyJobs() { return await this.request('/jobs/my'); }
    async createJob(data) { return await this.request('/jobs', { method: 'POST', body: data }); }
    async updateJob(id, data) { return await this.request(`/jobs/${id}`, { method: 'PUT', body: data }); }
    async deleteJob(id) { return await this.request(`/jobs/${id}`, { method: 'DELETE' }); }

    // TECHNICIANS
    async getTechnicians() { return await this.request('/technicians'); }
    async getMyTechnicianData() { return await this.request('/technicians/me'); }
    async createTechnician(data) { return await this.request('/technicians', { method: 'POST', body: data }); }
    // ✅ NEW: Edit Technician
    async updateTechnician(id, data) { return await this.request(`/technicians/${id}`, { method: 'PUT', body: data }); }
    async deleteTechnician(id) { return await this.request(`/technicians/${id}`, { method: 'DELETE' }); }

    // INVENTORY
    async getInventory() { return await this.request('/inventory'); }
    async createInventoryItem(data) { return await this.request('/inventory', { method: 'POST', body: data }); }
    // ✅ NEW: Edit Inventory
    async updateInventoryItem(id, data) { return await this.request(`/inventory/${id}`, { method: 'PUT', body: data }); }
    async deleteInventoryItem(id) { return await this.request(`/inventory/${id}`, { method: 'DELETE' }); }

    // ✅ NEW: BACKUP & RESTORE
    async getBackup() { return await this.request('/backup'); }
    async restoreBackup(data) { return await this.request('/restore', { method: 'POST', body: data }); }
    async getBackupsList() { return await this.request('/backups'); }
}

const api = new AutoCareAPI();