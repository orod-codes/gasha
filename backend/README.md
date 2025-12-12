# Workflow System Backend

Backend API for the workflow system that handles customer service/product requests through Marketing → Contract → Technical departments.

## Features

- Customer request submission (no login required)
- Dynamic product-based forms
- Multi-stage workflow (Marketing → Contract → Technical)
- Role-based access control (Super Admin, Department Admins, Staff)
- Email notifications at every stage
- Audit logging
- Reports and statistics

## Tech Stack

- Node.js
- Express.js
- MongoDB (Mongoose)
- Nodemailer (Gmail App Password)
- JWT Authentication
- bcryptjs (Password hashing)

## Installation

1. Install dependencies:
```bash
npm install
```

2. Create `.env` file from `.env.example`:
```bash
cp .env.example .env
```

3. Update `.env` with your configuration:
   - MongoDB connection string
   - JWT secret
   - Gmail credentials (email and app password)

## Environment Variables

```env
PORT=3000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/workflow_system
JWT_SECRET=your-secret-key
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-google-app-password
EMAIL_FROM=noreply@workflowsystem.com
FRONTEND_URL=http://localhost:3001
```

## Getting Google App Password

1. Go to your Google Account settings
2. Enable 2-Step Verification
3. Go to App Passwords
4. Generate a new app password for "Mail"
5. Use this password in `EMAIL_PASSWORD`

## Running the Server

Development mode (with nodemon):
```bash
npm run dev
```

Production mode:
```bash
npm start
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user (Admin only)
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user

### Customer (Public)
- `POST /api/customer/submit` - Submit request
- `GET /api/customer/request/:requestId` - Get request status

### Products
- `GET /api/products` - Get all products (Public)
- `GET /api/products/:id` - Get single product (Public)
- `POST /api/products` - Create product (Super Admin)
- `PUT /api/products/:id` - Update product (Super Admin)
- `DELETE /api/products/:id` - Delete product (Super Admin)
- `PUT /api/products/:id/assign-staff` - Assign staff to product (Admin)

### Workflow (Protected)
- `GET /api/workflow/requests` - Get requests for user's department
- `GET /api/workflow/requests/:id` - Get single request
- `PUT /api/workflow/marketing/:id` - Marketing decision
- `PUT /api/workflow/contract/:id` - Contract decision
- `PUT /api/workflow/technical/:id` - Technical decision

### Admin (Protected)
- `GET /api/admin/users` - Get all users (Admin)
- `GET /api/admin/users/:id` - Get single user (Admin)
- `PUT /api/admin/users/:id` - Update user (Admin)
- `DELETE /api/admin/users/:id` - Delete user (Admin)
- `GET /api/admin/audit-logs` - Get audit logs (Super Admin)
- `GET /api/admin/reports` - Get reports (Super Admin)

## User Roles

- `super_admin` - Full system access
- `marketing_admin` - Manage marketing department
- `marketing_staff` - Handle marketing requests
- `contract_admin` - Manage contract department
- `contract_staff` - Handle contract requests
- `technical_admin` - Manage technical department
- `technical_staff` - Handle technical requests

## Workflow Stages

1. **Submitted** - Customer submits request
2. **Marketing** - Marketing staff reviews and approves/rejects
3. **Contract** - Contract staff reviews (after marketing approval)
4. **Technical** - Technical staff implements (after contract approval)
5. **Completed** - Request completed

## Database Models

- **User** - System users (admins and staff)
- **Product** - Products with dynamic form fields
- **Request** - Customer requests with workflow state
- **AuditLog** - System audit trail

## Notes

- Customer requests don't require authentication
- Staff are auto-assigned based on product configuration
- Email notifications sent at every stage transition
- All actions are logged in audit logs
- Super Admin has access to all system data


