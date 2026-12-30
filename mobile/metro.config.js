const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

config.projectRoot = path.resolve(__dirname);

module.exports = config;
