const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Workflow System API',
      version: '1.0.0',
      description: 'API documentation for the Workflow System - Customer service/product request workflow management',
      contact: {
        name: 'API Support',
        email: 'support@workflowsystem.com',
      },
    },
    servers: [
      {
        url: 'http://localhost:3000/api',
        description: 'Development server',
      },
      {
        url: 'https://api.workflowsystem.com/api',
        description: 'Production server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        User: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            name: { type: 'string' },
            email: { type: 'string' },
            role: {
              type: 'string',
              enum: ['super_admin', 'marketing_admin', 'marketing_staff', 'contract_admin', 'contract_staff', 'technical_admin', 'technical_staff'],
            },
            department: {
              type: 'string',
              enum: ['marketing', 'contract', 'technical'],
            },
            isActive: { type: 'boolean' },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        Product: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            name: { type: 'string' },
            description: { type: 'string' },
            formFields: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  label: { type: 'string' },
                  type: {
                    type: 'string',
                    enum: ['text', 'number', 'dropdown', 'checkbox', 'multiselect', 'textarea'],
                  },
                  options: { type: 'array', items: { type: 'string' } },
                  required: { type: 'boolean' },
                  placeholder: { type: 'string' },
                  order: { type: 'number' },
                },
              },
            },
            isActive: { type: 'boolean' },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        Request: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            requestId: { type: 'string' },
            product: { $ref: '#/components/schemas/Product' },
            customerName: { type: 'string' },
            customerEmail: { type: 'string' },
            formData: { type: 'object' },
            status: {
              type: 'string',
              enum: ['submitted', 'marketing_approved', 'marketing_rejected', 'contract_approved', 'contract_rejected', 'technical_completed', 'technical_rejected'],
            },
            currentStage: {
              type: 'string',
              enum: ['marketing', 'contract', 'technical', 'completed'],
            },
            assignedMarketingStaff: { $ref: '#/components/schemas/User' },
            assignedContractStaff: { $ref: '#/components/schemas/User' },
            assignedTechnicalStaff: { $ref: '#/components/schemas/User' },
            submittedAt: { type: 'string', format: 'date-time' },
          },
        },
        Notification: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            user: { $ref: '#/components/schemas/User' },
            request: { $ref: '#/components/schemas/Request' },
            type: {
              type: 'string',
              enum: ['new_request', 'request_approved', 'request_rejected', 'request_completed', 'request_assigned'],
            },
            title: { type: 'string' },
            message: { type: 'string' },
            isRead: { type: 'boolean' },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        Error: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            message: { type: 'string' },
          },
        },
        Success: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            message: { type: 'string' },
            data: { type: 'object' },
          },
        },
      },
    },
    security: [
      {
        bearerAuth: [],
      },
    ],
  },
  apis: ['./routes/*.js', './controllers/*.js'],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;

















