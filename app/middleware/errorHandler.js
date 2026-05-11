export const errorHandler = (err, req, res, next) => {
    console.error(`[ERROR] ${err.message}`);

    if (err.name === "SequelizeUniqueConstraintError") {
        return res.status(400).json({
            success: false,
            message: "Ya existe un registro con ese valor único"
        });
    }

    if (err.name === "SequelizeValidationError") {
        return res.status(400).json({
            success: false,
            message: "Error de validación",
            details: err.errors.map(e => e.message)
        });
    }

    if (err.name === "JsonWebTokenError") {
        return res.status(401).json({
            success: false,
            message: "Token inválido"
        });
    }

    if (err.name === "TokenExpiredError") {
        return res.status(401).json({
            success: false,
            message: "Token expirado"
        });
    }

    return res.status(err.status || 500).json({
        success: false,
        message: err.message || "Error interno del servidor"
    });
};