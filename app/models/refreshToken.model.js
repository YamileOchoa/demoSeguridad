export default (sequelize, Sequelize) => {
    return sequelize.define("refresh_tokens", {
        token: {
            type: Sequelize.STRING(500),
            allowNull: false
        },
        userId: {
            type: Sequelize.INTEGER,
            allowNull: false
        },
        expiryDate: {
            type: Sequelize.DATE,
            allowNull: false
        }
    });
};