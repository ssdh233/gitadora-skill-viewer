require("dotenv").config();
const path = require("path");
const webpack = require("webpack");
const getAppVersion = require("./appVersion");
const CompressionPlugin = require("compression-webpack-plugin");
const ManifestPlugin = require("webpack-manifest-plugin");

const PUBLIC_JS_DIR = path.resolve(__dirname, "src/public/js");
const SRC_DIR = path.resolve(__dirname, "src");

const isDevelopment = process.env.NODE_ENV === "development";

const clientConfig = {
  mode: isDevelopment ? "development" : "production",
  devServer: {
    contentBase: "./src/public",
    // the SSR page loads http://localhost:8000/js/bundle.js (src/server.js)
    publicPath: "/js/",
    port: 8000,
    // the page is served by the app on another port
    headers: { "Access-Control-Allow-Origin": "*" },
    disableHostCheck: true
  },
  entry: {
    bundle: ["@babel/polyfill", `${SRC_DIR}/client.js`]
  },
  output: {
    path: PUBLIC_JS_DIR,
    filename: isDevelopment ? "[name].js" : "[name].[contenthash].js"
  },
  module: {
    rules: [
      {
        test: /\.jsx?$/,
        use: [
          {
            loader: "babel-loader"
          }
        ],
        include: SRC_DIR
      },
      {
        test: /\.scss$/,
        use: [
          {
            loader: "style-loader"
          },
          {
            loader: "css-loader?modules&importLoaders=1&localIdentName=[name]__[local]___[hash:base64:5]"
          },
          {
            loader: "sass-loader"
          }
        ]
      }
    ]
  },
  node: {
    fs: "empty"
  },
  plugins: [
    new webpack.DefinePlugin({ __APP_VERSION__: JSON.stringify(getAppVersion()) }),
    !isDevelopment &&
      new CompressionPlugin({
        asset: "[path].gz[query]",
        algorithm: "gzip",
        test: /\.js$|\.css$|\.html$/,
        threshold: 10240
      }),
    !isDevelopment && new ManifestPlugin()
  ].filter(Boolean)
};

module.exports = clientConfig;
