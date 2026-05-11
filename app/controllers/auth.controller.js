import db from "../models/index.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import crypto from "crypto";

dotenv.config();

const User = db.user;
const Role = db.role;
const RefreshToken = db.refreshToken;

const errorResponse = (res, status, message, details = null) => {
    return res.status(status).json({
        success: false,
        message,
        ...(details && { details })
    });
};

const isValidEmail = (email) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

const createRefreshToken = async (user) => {
    const token = crypto.randomBytes(64).toString("hex");
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + 7);

    const refreshToken = await RefreshToken.create({
        token,
        userId: user.id,
        expiryDate
    });

    return refreshToken.token;
};

export const signup = async (req, res) => {
    const t = await db.sequelize.transaction();
    try {
        const { username, email, password, roles } = req.body || {};

        if (!username || !email || !password) {
            await t.rollback();
            return errorResponse(res, 400, "Faltan campos requeridos: username, email, password");
        }

        if (username.length < 3) {
            await t.rollback();
            return errorResponse(res, 400, "El username debe tener al menos 3 caracteres");
        }

        if (!isValidEmail(email)) {
            await t.rollback();
            return errorResponse(res, 400, "Email inválido");
        }

        if (password.length < 6) {
            await t.rollback();
            return errorResponse(res, 400, "El password debe tener al menos 6 caracteres");
        }

        const exists = await User.findOne({
            where: {
                [db.Sequelize.Op.or]: [{ username }, { email }]
            },
            transaction: t
        });

        if (exists) {
            await t.rollback();
            return errorResponse(res, 400, "Username o email ya están en uso");
        }

        const rolesCount = await Role.count({ transaction: t });
        if (rolesCount === 0) {
            await t.rollback();
            return errorResponse(res, 500, "No existen roles en la base de datos.");
        }

        const user = await User.create(
            {
                username,
                email,
                password: bcrypt.hashSync(password, 10)
            },
            { transaction: t }
        );

        let rolesToAssign = [];

        if (Array.isArray(roles) && roles.length > 0) {
            const foundRoles = await Role.findAll({
                where: { name: roles },
                transaction: t
            });

            if (foundRoles.length !== roles.length) {
                await t.rollback();
                return errorResponse(res, 400, "Uno o más roles no existen");
            }

            rolesToAssign = foundRoles;
        } else {
            const defaultRole = await Role.findOne({
                where: { name: "user" },
                transaction: t
            });

            if (!defaultRole) {
                await t.rollback();
                return errorResponse(res, 500, "No existe el rol por defecto 'user'");
            }

            rolesToAssign = [defaultRole];
        }

        await user.setRoles(rolesToAssign, { transaction: t });
        await t.commit();

        return res.status(201).json({
            success: true,
            message: "Usuario registrado correctamente",
            data: {
                id: user.id,
                username: user.username,
                email: user.email,
                roles: rolesToAssign.map(r => r.name)
            }
        });

    } catch (error) {
        await t.rollback();
        if (error.name === "SequelizeUniqueConstraintError") {
            return errorResponse(res, 400, "Username o email ya están en uso");
        }
        return errorResponse(res, 500, "Error al registrar usuario", error.message);
    }
};

export const signin = async (req, res) => {
    try {
        const { email, password } = req.body || {};

        if (!email || !password) {
            return errorResponse(res, 400, "Email y password son requeridos");
        }

        const user = await User.findOne({
            where: { email },
            include: {
                model: Role,
                through: { attributes: [] }
            }
        });

        if (!user) {
            return errorResponse(res, 404, "Usuario no encontrado");
        }

        const validPassword = bcrypt.compareSync(password, user.password);
        if (!validPassword) {
            return errorResponse(res, 401, "Password incorrecto");
        }

        const accessToken = jwt.sign(
            { id: user.id },
            process.env.JWT_SECRET,
            { expiresIn: "10s" } // cambiar a "1h" después de las pruebas
        );

        const refreshToken = await createRefreshToken(user);
        const authorities = user.roles?.map(r => r.name) || [];

        return res.status(200).json({
            success: true,
            message: "Login exitoso",
            data: {
                id: user.id,
                username: user.username,
                email: user.email,
                roles: authorities,
                accessToken,
                refreshToken
            }
        });

    } catch (error) {
        return errorResponse(res, 500, "Error en login", error.message);
    }
};

export const refreshToken = async (req, res) => {
    try {
        const { refreshToken } = req.body;

        if (!refreshToken) {
            return errorResponse(res, 400, "Refresh token requerido");
        }

        const stored = await RefreshToken.findOne({
            where: { token: refreshToken }
        });

        if (!stored) {
            return errorResponse(res, 403, "Refresh token no válido");
        }

        if (new Date() > stored.expiryDate) {
            await stored.destroy();
            return errorResponse(res, 403, "Refresh token expirado, inicia sesión nuevamente");
        }

        const newAccessToken = jwt.sign(
            { id: stored.userId },
            process.env.JWT_SECRET,
            { expiresIn: "10s" } // cambiar a "1h" después de las pruebas
        );

        return res.status(200).json({
            success: true,
            message: "Token renovado correctamente",
            data: {
                accessToken: newAccessToken
            }
        });

    } catch (error) {
        return errorResponse(res, 500, "Error al renovar token", error.message);
    }
};

// ✅ LOGOUT
export const logout = async (req, res) => {
    try {
        const { refreshToken } = req.body;

        if (!refreshToken) {
            return errorResponse(res, 400, "Refresh token requerido");
        }

        const deleted = await RefreshToken.destroy({
            where: { token: refreshToken }
        });

        if (deleted === 0) {
            return errorResponse(res, 404, "Token no encontrado");
        }

        return res.status(200).json({
            success: true,
            message: "Sesión cerrada correctamente"
        });

    } catch (error) {
        return errorResponse(res, 500, "Error al cerrar sesión", error.message);
    }
};