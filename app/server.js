import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import helmet from "helmet";
import db from "./models/index.js";
import { errorHandler } from "./middleware/errorHandler.js";

dotenv.config();

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

await db.sequelize.sync({
    alter: true
});

const count = await db.role.count();

if (count === 0) {
    await db.role.bulkCreate([
        { id: 1, name: "user" },
        { id: 2, name: "moderator" },
        { id: 3, name: "admin" }
    ]);
    console.log("Roles creados");
}

import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";

authRoutes(app);
userRoutes(app);

app.use(errorHandler);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Servidor corriendo en puerto ${PORT}`);
    console.log(`Modo: ${process.env.NODE_ENV}`);
});