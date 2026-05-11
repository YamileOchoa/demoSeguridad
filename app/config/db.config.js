import dotenv from "dotenv";
dotenv.config();


export default {
    HOST: process.env.DB_HOST,
    USER: process.env.DB_USER,
    PASSWORD: process.env.DB_PASSWORD,
    DB: process.env.DB_NAME,
    port: process.env.DB_PORT || 3306,
    dialect: "mysql"
};
