// swagger.js
const swaggerJsdoc = require("swagger-jsdoc");
const swaggerUi = require("swagger-ui-express");

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Rainbow Hospitals API",
      version: "1.0.0",
      description: "API documentation for Rainbow Hospitals services",
    },
    servers: [
      {
        url: "http://localhost:3000/api", // change in production
      },
    ],
  },
  apis: ["./routes/*.js"], // files containing annotations
};

const swaggerSpec = swaggerJsdoc(options);

function swaggerDocs(app) {
  app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  app.get("/docs.json", (req, res) => res.json(swaggerSpec));
}

module.exports = swaggerDocs;
