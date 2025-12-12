const AuditLog = require('../models/AuditLog');

// Create audit log entry
exports.createAuditLog = async (action, entityType, entityId, performedBy, details = {}, req = null) => {
  try {
    const auditData = {
      action,
      entityType,
      entityId,
      performedBy: performedBy?._id || performedBy,
      performedByRole: performedBy?.role,
      details,
    };

    if (req) {
      auditData.ipAddress = req.ip || req.connection.remoteAddress;
      auditData.userAgent = req.get('user-agent');
    }

    await AuditLog.create(auditData);
  } catch (error) {
    console.error('Error creating audit log:', error);
  }
};

// Middleware to automatically log requests
exports.logRequest = (action, entityType) => {
  return async (req, res, next) => {
    // Log after response is sent
    const originalSend = res.send;
    res.send = function(data) {
      if (res.statusCode < 400 && req.user) {
        // Only log successful requests
        const entityId = req.params.id || req.body.id || req.body.product || req.body.request;
        if (entityId) {
          exports.createAuditLog(action, entityType, entityId, req.user, req.body, req);
        }
      }
      originalSend.call(this, data);
    };
    next();
  };
};


