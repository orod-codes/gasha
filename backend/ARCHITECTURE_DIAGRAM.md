# Backend Architecture Documentation

## Database Schema

### Table: products
| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| name | varchar | Product name |
| type | varchar | Product type/category |
| price | decimal | Product price |

### Table: customers
| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| email | varchar | Customer email address |
| name | varchar | Customer full name |
| phone | varchar | Customer phone number |
| company | varchar | Customer company name |

### Table: payments
| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| customer_id | uuid | Foreign key → customers.id |
| product_id | uuid | Foreign key → products.id |
| amount | decimal | Payment amount |
| status | varchar | Payment status (pending, completed, failed, refunded) |

### Table: downloads
| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| payment_id | uuid | Foreign key → payments.id |
| url | varchar | Download URL/link |

### Table: requests
| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| customer_id | uuid | Foreign key → customers.id |
| product_id | uuid | Foreign key → products.id |
| payment_id | uuid | Foreign key → payments.id |
| status | varchar | Request status (pending, approved, rejected, completed) |
| marketing_approve | boolean | Marketing department approval status |
| admin_approve | boolean | Admin department approval status |
| technical_done | boolean | Technical department completion status |

### Table: staff
| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| email | varchar | Staff email address |
| password | varchar | Hashed password |
| name | varchar | Staff full name |
| role | varchar | Staff role (marketing_staff, admin_staff, technical_staff, super_admin) |

## Database Relationships

| Relationship | Description |
|--------------|-------------|
| customers.id → payments.customer_id | One customer can have many payments |
| products.id → payments.product_id | One product can have many payments |
| payments.id → downloads.payment_id | One payment can have one download |
| payments.id → requests.payment_id | One payment can have one request |
| customers.id → requests.customer_id | One customer can have many requests |
| products.id → requests.product_id | One product can have many requests |

## System Architecture

### API Routes Structure

| Route | Method | Controller | Description |
|-------|--------|------------|-------------|
| /api/auth/login | POST | authController | Staff login |
| /api/auth/register | POST | authController | Staff registration |
| /api/customer/submit | POST | customerController | Submit new request |
| /api/customer/request/:id | GET | customerController | Get request status |
| /api/payments | POST | paymentController | Create payment |
| /api/payments/:id | GET | paymentController | Get payment status |
| /api/downloads/:payment_id | GET | downloadController | Get download URL |
| /api/workflow/requests | GET | workflowController | Get requests for staff |
| /api/workflow/requests/:id | GET | workflowController | Get single request |
| /api/workflow/claim/:id | POST | workflowController | Claim a request |
| /api/workflow/marketing/:id | PUT | workflowController | Marketing approval |
| /api/workflow/admin/:id | PUT | workflowController | Admin approval |
| /api/workflow/technical/:id | PUT | workflowController | Technical completion |

### Workflow Stages

| Stage | Approval Field | Status Values |
|-------|---------------|---------------|
| Marketing | marketing_approve | pending → approved/rejected |
| Admin | admin_approve | pending → approved/rejected |
| Technical | technical_done | pending → completed/rejected |

### Request Status Flow

| Status | Description | Next Stage |
|--------|-------------|------------|
| pending | Initial request created | marketing |
| marketing_approved | Approved by marketing | admin |
| marketing_rejected | Rejected by marketing | end |
| admin_approved | Approved by admin | technical |
| admin_rejected | Rejected by admin | end |
| completed | Completed by technical | end |
| rejected | Rejected at any stage | end |

## Services Layer

### Workflow Service
| Function | Description |
|----------|-------------|
| notifyAllStaff | Notify all staff in a department about new request |
| claimRequest | Claim a request (first come first served) |
| sendWorkflowEmail | Send email notifications based on workflow stage |

### Notification Service
| Function | Description |
|----------|-------------|
| createAndSendNotification | Create notification and send via WebSocket |
| notifyAllStaffNewRequest | Notify all staff about new available request |
| notifyRequestStatusChange | Notify about request status change |
| registerConnection | Register WebSocket connection |
| removeConnection | Remove WebSocket connection |

## Technology Stack

| Component | Technology |
|-----------|------------|
| Backend Framework | Express.js |
| Database | PostgreSQL / MySQL |
| ORM | Sequelize / TypeORM / Prisma |
| Real-time | Socket.IO |
| Authentication | JWT (JSON Web Tokens) |
| Email | Nodemailer |
| File Upload | Multer |
| API Documentation | Swagger |

## Authentication & Authorization

| Role | Permissions |
|------|-------------|
| super_admin | Full system access |
| marketing_staff | View and approve marketing requests |
| admin_staff | View and approve admin requests |
| technical_staff | View and complete technical requests |

## Workflow Process

| Step | Action | Actor |
|------|--------|-------|
| 1 | Customer makes payment | Customer |
| 2 | Create payment record | System |
| 3 | Customer submits request | Customer |
| 4 | Create request with payment_id | System |
| 5 | Notify marketing staff | System |
| 6 | Marketing staff claims request | Marketing Staff |
| 7 | Marketing staff approves/rejects | Marketing Staff |
| 8 | If approved, notify admin staff | System |
| 9 | Admin staff claims request | Admin Staff |
| 10 | Admin staff approves/rejects | Admin Staff |
| 11 | If approved, notify technical staff | System |
| 12 | Technical staff claims request | Technical Staff |
| 13 | Technical staff completes | Technical Staff |
| 14 | Create download record | System |
| 15 | Send completion email with download link | System |

