# Backend Workflow Documentation

## Workflow Process Flow

### Stage 1: Payment & Request Submission

| Step | Action | Table | Field Update |
|------|--------|-------|--------------|
| 1 | Customer makes payment | payments | Create record (status: pending) |
| 2 | Payment processed | payments | Update status: completed |
| 3 | Customer submits request | requests | Create record (payment_id linked) |
| 4 | Request created | requests | status: pending, marketing_approve: false |

### Stage 2: Marketing Approval

| Step | Action | Table | Field Update |
|------|--------|-------|--------------|
| 1 | Marketing staff claims request | requests | assigned_marketing_staff: staff_id |
| 2 | Marketing reviews request | requests | (no change) |
| 3a | Marketing approves | requests | marketing_approve: true, status: marketing_approved |
| 3b | Marketing rejects | requests | marketing_approve: false, status: rejected |

### Stage 3: Admin Approval

| Step | Action | Table | Field Update |
|------|--------|-------|--------------|
| 1 | Admin staff claims request | requests | assigned_admin_staff: staff_id |
| 2 | Admin reviews request | requests | (no change) |
| 3a | Admin approves | requests | admin_approve: true, status: admin_approved |
| 3b | Admin rejects | requests | admin_approve: false, status: rejected |

### Stage 4: Technical Completion

| Step | Action | Table | Field Update |
|------|--------|-------|--------------|
| 1 | Technical staff claims request | requests | assigned_technical_staff: staff_id |
| 2 | Technical work completed | requests | (no change) |
| 3a | Technical completes | requests | technical_done: true, status: completed |
| 3b | Technical rejects | requests | technical_done: false, status: rejected |
| 4 | Create download link | downloads | Create record (payment_id, url) |

## Request Status Values

| Status | Description | Conditions |
|--------|-------------|------------|
| pending | Initial request | marketing_approve: false, admin_approve: false, technical_done: false |
| marketing_approved | Marketing approved | marketing_approve: true, admin_approve: false |
| marketing_rejected | Marketing rejected | marketing_approve: false, status: rejected |
| admin_approved | Admin approved | admin_approve: true, technical_done: false |
| admin_rejected | Admin rejected | admin_approve: false, status: rejected |
| completed | Technical completed | technical_done: true, status: completed |
| rejected | Rejected at any stage | status: rejected |

## Approval Flags

| Flag | Stage | Values | Description |
|------|-------|--------|-------------|
| marketing_approve | Marketing | true / false | Marketing department approval |
| admin_approve | Admin | true / false | Admin department approval |
| technical_done | Technical | true / false | Technical department completion |

## API Endpoints

### Customer Endpoints

| Endpoint | Method | Request Body | Response |
|----------|--------|--------------|----------|
| /api/customer/submit | POST | {customer_id, product_id, payment_id} | {request_id, message} |
| /api/customer/request/:id | GET | - | {request details, status, approvals} |

### Payment Endpoints

| Endpoint | Method | Request Body | Response |
|----------|--------|--------------|----------|
| /api/payments | POST | {customer_id, product_id, amount} | {payment_id, status} |
| /api/payments/:id | GET | - | {payment details, status} |

### Download Endpoints

| Endpoint | Method | Request Body | Response |
|----------|--------|--------------|----------|
| /api/downloads/:payment_id | GET | - | {download_url} |

### Workflow Endpoints (Protected)

| Endpoint | Method | Request Body | Response |
|----------|--------|--------------|----------|
| /api/workflow/requests | GET | ?status=, ?stage= | {requests[]} |
| /api/workflow/requests/:id | GET | - | {request details} |
| /api/workflow/claim/:id | POST | - | {success, request} |
| /api/workflow/marketing/:id | PUT | {approve: true/false} | {success, request} |
| /api/workflow/admin/:id | PUT | {approve: true/false} | {success, request} |
| /api/workflow/technical/:id | PUT | {done: true, url?} | {success, request} |

## Workflow State Transitions

| From State | Action | To State | Updates |
|------------|--------|----------|---------|
| pending | Marketing approves | marketing_approved | marketing_approve: true |
| pending | Marketing rejects | rejected | marketing_approve: false, status: rejected |
| marketing_approved | Admin approves | admin_approved | admin_approve: true |
| marketing_approved | Admin rejects | rejected | admin_approve: false, status: rejected |
| admin_approved | Technical completes | completed | technical_done: true, status: completed |
| admin_approved | Technical rejects | rejected | technical_done: false, status: rejected |

## Notification Flow

| Event | Recipients | Notification Type |
|-------|------------|-------------------|
| Payment created | Customer | Email |
| Request submitted | Customer | Email |
| Request available | Marketing Staff | WebSocket + Email |
| Request claimed | Claiming Staff | WebSocket |
| Marketing approved | Customer, Admin Staff | Email |
| Marketing rejected | Customer | Email |
| Admin approved | Customer, Technical Staff | Email |
| Admin rejected | Customer | Email |
| Technical completed | Customer, Marketing Staff, Admin Staff | Email (with download link) |
| Technical rejected | Customer | Email |

## Data Flow Summary

| Sequence | Process | Tables Involved |
|----------|---------|-----------------|
| 1 | Payment → Create payment record | payments |
| 2 | Request → Create request with payment_id | requests |
| 3 | Marketing → Update marketing_approve | requests |
| 4 | Admin → Update admin_approve | requests |
| 5 | Technical → Update technical_done | requests |
| 6 | Download → Create download record | downloads |

## First Come First Served (FCFS) Logic

| Stage | Process |
|-------|---------|
| Marketing | All marketing staff notified → First to claim gets assigned |
| Admin | All admin staff notified → First to claim gets assigned |
| Technical | All technical staff notified → First to claim gets assigned |

## Error Handling

| Error | HTTP Status | Response |
|-------|-------------|----------|
| Request not found | 404 | {success: false, message: "Request not found"} |
| Request already claimed | 400 | {success: false, message: "Request already claimed"} |
| Invalid approval status | 400 | {success: false, message: "Invalid approval value"} |
| Unauthorized access | 403 | {success: false, message: "Unauthorized"} |
| Payment not found | 404 | {success: false, message: "Payment not found"} |
| Download not available | 404 | {success: false, message: "Download not available"} |
