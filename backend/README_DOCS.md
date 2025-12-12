# Backend System Documentation

## Database Schema

### Table: products
| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PRIMARY KEY |
| name | varchar | NOT NULL, UNIQUE |
| type | varchar | NOT NULL |
| price | decimal | NOT NULL |

### Table: customers
| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PRIMARY KEY |
| email | varchar | NOT NULL, UNIQUE |
| name | varchar | NOT NULL |
| phone | varchar | |
| company | varchar | |

### Table: payments
| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PRIMARY KEY |
| customer_id | uuid | FOREIGN KEY → customers.id |
| product_id | uuid | FOREIGN KEY → products.id |
| amount | decimal | NOT NULL |
| status | varchar | NOT NULL |

### Table: downloads
| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PRIMARY KEY |
| payment_id | uuid | FOREIGN KEY → payments.id, UNIQUE |
| url | varchar | NOT NULL |

### Table: requests
| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PRIMARY KEY |
| customer_id | uuid | FOREIGN KEY → customers.id |
| product_id | uuid | FOREIGN KEY → products.id |
| payment_id | uuid | FOREIGN KEY → payments.id, UNIQUE |
| status | varchar | NOT NULL |
| marketing_approve | boolean | DEFAULT false |
| admin_approve | boolean | DEFAULT false |
| technical_done | boolean | DEFAULT false |

### Table: staff
| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PRIMARY KEY |
| email | varchar | NOT NULL, UNIQUE |
| password | varchar | NOT NULL |
| name | varchar | NOT NULL |
| role | varchar | NOT NULL |

## Foreign Key Relationships

| From Table | From Column | To Table | To Column | Relationship |
|------------|-------------|-----------|-----------|-------------|
| payments | customer_id | customers | id | Many-to-One |
| payments | product_id | products | id | Many-to-One |
| downloads | payment_id | payments | id | One-to-One |
| requests | payment_id | payments | id | One-to-One |
| requests | customer_id | customers | id | Many-to-One |
| requests | product_id | products | id | Many-to-One |

## System Components

### Controllers
| Controller | Purpose | Main Functions |
|------------|---------|----------------|
| authController | Authentication | login, register, logout |
| customerController | Customer operations | submitRequest, getRequestStatus |
| paymentController | Payment processing | createPayment, getPaymentStatus |
| downloadController | Download management | getDownloadUrl |
| workflowController | Workflow management | getRequests, claimRequest, marketingDecision, adminDecision, technicalDecision |

### Services
| Service | Purpose | Main Functions |
|---------|---------|----------------|
| workflowService | Workflow logic | notifyAllStaff, claimRequest, sendWorkflowEmail |
| notificationService | Notifications | createAndSendNotification, notifyAllStaffNewRequest, WebSocket management |

### Middleware
| Middleware | Purpose |
|------------|---------|
| auth | JWT token verification |
| auditLog | Action logging |
| upload | File upload handling |

## Workflow Stages

| Stage | Approval Field | Staff Role | Status After Approval |
|-------|---------------|------------|----------------------|
| Marketing | marketing_approve | marketing_staff | marketing_approved |
| Admin | admin_approve | admin_staff | admin_approved |
| Technical | technical_done | technical_staff | completed |

## Request Lifecycle

| Phase | Status | marketing_approve | admin_approve | technical_done |
|-------|--------|------------------|--------------|----------------|
| Initial | pending | false | false | false |
| After Marketing | marketing_approved | true | false | false |
| After Admin | admin_approved | true | true | false |
| After Technical | completed | true | true | true |
| Rejected | rejected | false/false/false | - | - |

## Payment Status Values

| Status | Description |
|--------|-------------|
| pending | Payment initiated, not completed |
| completed | Payment successfully processed |
| failed | Payment processing failed |
| refunded | Payment refunded |

## Request Status Values

| Status | Description |
|--------|-------------|
| pending | Request created, awaiting marketing approval |
| marketing_approved | Approved by marketing, awaiting admin approval |
| marketing_rejected | Rejected by marketing department |
| admin_approved | Approved by admin, awaiting technical completion |
| admin_rejected | Rejected by admin department |
| completed | Completed by technical department |
| rejected | Rejected at any stage |

## Staff Roles

| Role | Permissions |
|------|-------------|
| super_admin | Full system access, all operations |
| marketing_staff | View and approve marketing requests |
| admin_staff | View and approve admin requests |
| technical_staff | View and complete technical requests |

## API Response Formats

### Success Response
| Field | Type | Description |
|-------|------|-------------|
| success | boolean | true |
| data | object | Response data |
| message | string | Success message (optional) |

### Error Response
| Field | Type | Description |
|-------|------|-------------|
| success | boolean | false |
| message | string | Error message |
| error | string | Error code (optional) |

## Technology Stack

| Layer | Technology |
|-------|------------|
| Runtime | Node.js |
| Framework | Express.js |
| Database | PostgreSQL / MySQL |
| ORM | Sequelize / TypeORM / Prisma |
| Real-time | Socket.IO |
| Authentication | JWT |
| Email | Nodemailer |
| Validation | express-validator |
| Documentation | Swagger |

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| PORT | Server port | Yes |
| DB_HOST | Database host | Yes |
| DB_NAME | Database name | Yes |
| DB_USER | Database user | Yes |
| DB_PASSWORD | Database password | Yes |
| JWT_SECRET | JWT secret key | Yes |
| FRONTEND_URL | Frontend URL | Yes |
| EMAIL_HOST | Email server host | Yes |
| EMAIL_USER | Email username | Yes |
| EMAIL_PASS | Email password | Yes |

## File Structure

| Directory | Purpose |
|-----------|---------|
| /config | Configuration files (database, email, socket) |
| /controllers | Request handlers |
| /middleware | Express middleware |
| /models | Database models |
| /routes | API route definitions |
| /services | Business logic services |
| /public/uploads | Uploaded files |
